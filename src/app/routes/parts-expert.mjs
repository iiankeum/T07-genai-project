// 부품 전문가 길(/api/assistant/parts/…) — 허용 목록(PARTS_EXPERT_ACCOUNTS)에 있는 로그인 계정에만 있는 길이다.
// 다른 계정 · 데모 접속에는 없는 주소(404)로 답한다. 연결은 lib/parts-expert.mjs(껍데기)가 맡고, 여기는 받아서 넘기기만 한다.
// 차대번호 · 질문 · 답 · 도면 그림은 DB 와 로그에 남기지 않는다. 방 번호만 누가 열었는지 메모리에 잠깐 둔다.
import { cleanText, HttpError, readJson } from '../lib/http.mjs';
import { partsExpertAllowed, partsFigure, partsFigureImage, partsProgress, partsSend, partsStart } from '../lib/parts-expert.mjs';
import { cardView, getCallRow, getCardRow } from '../lib/repo.mjs';
import { limit } from '../lib/security.mjs';

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const SID_RE = /^[A-Za-z0-9_-]{8,80}$/;
const PART_NO_RE = /^[0-9A-Za-z][0-9A-Za-z-]{3,23}$/;
const ROOM_TTL_MS = 3 * 3600_000;
const MAX_ROOMS = 200;
const rooms = new Map(); // 방 번호 → { user, at, call } — 서버를 다시 켜면 차대번호부터 다시 넣는다

function guard(access) {
  if (!partsExpertAllowed(access)) throw new HttpError(404, 'not_found', '없는 주소입니다.');
}

function remember(sid, access) {
  const now = Date.now();
  for (const [key, value] of rooms) if (now - value.at > ROOM_TTL_MS) rooms.delete(key);
  while (rooms.size >= MAX_ROOMS) rooms.delete(rooms.keys().next().value);
  rooms.set(sid, { user: access.user.id, at: now, call: null });
}

/** 이 계정이 연 방만 쓴다(방 번호를 아는 것만으로는 안 된다). */
function ownRoom(access, sid) {
  const key = typeof sid === 'string' && SID_RE.test(sid) ? sid : '';
  const room = key ? rooms.get(key) : null;
  if (!room || room.user !== access.user.id || Date.now() - room.at > ROOM_TTL_MS) {
    throw new HttpError(410, 'parts_room_gone', '상담이 닫혔습니다. 차대번호를 다시 넣어 주세요.');
  }
  room.at = Date.now();
  return { key, room };
}

function partNo(value) {
  const no = typeof value === 'string' ? value.trim() : '';
  if (!PART_NO_RE.test(no)) throw new HttpError(400, 'bad_part_no', '품번을 확인해 주세요.');
  return no;
}

/** 통화 화면에서 물으면 그 통화의 주문카드에서 차종 · 품목만 질문 앞에 붙인다(거래처 · 전화번호는 보내지 않는다). */
function orderContext(callId) {
  if (!callId || !getCallRow(callId)) return '';
  const card = cardView(getCardRow(callId));
  const items = (card?.items || []).map((i) => [i.side, i.part].filter(Boolean).join(' ')).filter(Boolean).join(', ');
  const meta = [card?.carModel && `차종: ${card.carModel}`, items && `품목: ${items}`].filter(Boolean).join(' / ');
  return meta ? `[통화 주문 참고 — ${meta.slice(0, 220)}]\n` : '';
}

export function register(router) {
  router.get('/api/assistant/parts/status', ({ access }) => ({ enabled: partsExpertAllowed(access) }));

  // 차대번호로 상담 열기. { state:'wait' } 면 화면이 잠시 뒤 같은 요청을 다시 보낸다.
  router.post('/api/assistant/parts/start', async ({ req, ip, access }) => {
    guard(access);
    limit('write', ip);
    const body = await readJson(req, 2048);
    const vin = typeof body.vin === 'string' ? body.vin.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    if (!VIN_RE.test(vin)) throw new HttpError(400, 'bad_vin', '차대번호 17자리를 확인해 주세요.');
    const started = await partsStart(vin);
    if (started.state !== 'ready') return { state: 'wait' };
    remember(started.sid, access);
    return { state: 'ready', sid: started.sid, car: started.car };
  });

  router.post('/api/assistant/parts/send', async ({ req, ip, access }) => {
    guard(access);
    limit('write', ip);
    const body = await readJson(req, 8192);
    const { key, room } = ownRoom(access, body.sid);
    try {
      if (body.auto === true) return await partsSend({ sid: key, auto: true });
      const question = cleanText(typeof body.message === 'string' ? body.message : '', 300);
      if (!question) throw new HttpError(400, 'bad_message', '찾을 부품을 적어 주세요.');
      const callId = typeof body.callId === 'string' && body.callId ? body.callId : null;
      const context = callId && room.call !== callId ? orderContext(callId) : '';
      const answer = await partsSend({ sid: key, message: context + question });
      if (context) room.call = callId;
      return answer;
    } catch (error) {
      if (error instanceof HttpError && error.code === 'parts_room_gone') rooms.delete(key);
      throw error;
    }
  });

  router.get('/api/assistant/parts/progress', async ({ query, access }) => {
    guard(access);
    const { key } = ownRoom(access, query.sid);
    return partsProgress(key);
  });

  router.get('/api/assistant/parts/figure', async ({ query, access }) => {
    guard(access);
    const { key } = ownRoom(access, query.sid);
    return partsFigure(key, partNo(query.no));
  });

  // 도면 그림 — 저쪽에서 받은 바이트를 그대로 흘려보낸다(이 서버 · 브라우저에 저장하지 않는다).
  router.get('/api/assistant/parts/figure.png', async ({ req, res, query, access }) => {
    guard(access);
    const { key } = ownRoom(access, query.sid);
    const image = await partsFigureImage(key, partNo(query.no));
    res.writeHead(200, {
      'Content-Type': image.type,
      'Content-Length': image.buffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : image.buffer);
  });
}
