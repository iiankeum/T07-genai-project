// 부품 전문가 길(/api/assistant/parts/…) — 허용 목록(PARTS_EXPERT_ACCOUNTS)에 있는 로그인 계정에만 있는 길이다.
// 다른 계정 · 데모 접속에는 없는 주소(404)로 답한다. 연결은 lib/parts-expert.mjs(껍데기)가 맡고, 여기는 받아서 넘기기만 한다.
// 차대번호 · 차량번호 · 소유자 성함 · 질문 · 답 · 도면 그림은 DB 와 로그에 남기지 않는다. 방 번호만 누가 열었는지 메모리에 잠깐 둔다.
import { cleanText, HttpError, readJson } from '../lib/http.mjs';
import { PLATE_TOKEN_RE, partsExpertAllowed, partsFigure, partsFigureImage, partsPlate, partsProgress, partsSend, partsStart } from '../lib/parts-expert.mjs';
import { cardView, getCallRow, getCardRow } from '../lib/repo.mjs';
import { limit } from '../lib/security.mjs';

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const PLATE_RE = /^(?:[가-힣]{2})?\d{2,3}[가-힣]\d{4}$/;
const OWNER_RE = /^[\p{L} ]{1,20}$/u;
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

function plateBody(body) {
  const plate = typeof body.plate === 'string' ? body.plate.replace(/[\s-]/g, '') : '';
  if (!PLATE_RE.test(plate)) throw new HttpError(400, 'bad_plate', '차량번호를 확인해 주세요. 예: 12가3456');

  const hasOwner = 'owner' in body || 'agree' in body;
  const hasPick = 'ref' in body || 'pick' in body;
  const hasToken = 'token' in body;
  if (Number(hasOwner) + Number(hasPick) + Number(hasToken) > 1) {
    throw new HttpError(400, 'bad_plate_lookup', '한 번에 한 가지 방법으로 차량을 확인해 주세요.');
  }
  if (hasOwner) {
    const owner = typeof body.owner === 'string' ? body.owner.trim() : '';
    if (!OWNER_RE.test(owner)) throw new HttpError(400, 'bad_owner', '소유자 성함을 글자와 빈칸으로 1~20자 넣어 주세요.');
    if (body.agree !== true) throw new HttpError(400, 'bad_agree', '차량 확인을 위한 정보 사용에 동의해 주세요.');
    return { plate, owner, agree: true };
  }
  if (hasPick) {
    const { ref, pick } = body;
    if (typeof ref !== 'string' || ref.length > 80 || !ref.trim() || !Number.isInteger(pick) || pick < 0 || pick > 20) {
      throw new HttpError(400, 'bad_pick', '차량 후보를 다시 골라 주세요.');
    }
    return { plate, ref, pick };
  }
  if (hasToken) return { plate, token: checkedToken(body.token) };
  return { plate };
}

function checkedToken(token) {
  if (typeof token !== 'string' || !PLATE_TOKEN_RE.test(token)) {
    throw new HttpError(400, 'bad_token', '차량 확인 정보가 올바르지 않습니다. 차량번호를 다시 넣어 주세요.');
  }
  return token;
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

  router.post('/api/assistant/parts/plate', async ({ req, ip, access }) => {
    guard(access);
    limit('write', ip);
    return partsPlate(plateBody(await readJson(req, 1024)));
  });

  // 차대번호 또는 봉인 번호로 상담 열기. { state:'wait' } 면 화면이 잠시 뒤 같은 요청을 다시 보낸다.
  router.post('/api/assistant/parts/start', async ({ req, ip, access }) => {
    guard(access);
    limit('write', ip);
    const body = await readJson(req, 2048);
    let input;
    if ('token' in body) {
      if ('vin' in body) throw new HttpError(400, 'bad_vehicle_id', '차대번호와 차량 확인 정보 중 하나만 보내 주세요.');
      input = { token: checkedToken(body.token) };
    } else {
      const vin = typeof body.vin === 'string' ? body.vin.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
      if (!VIN_RE.test(vin)) throw new HttpError(400, 'bad_vin', '차대번호 17자리를 확인해 주세요.');
      input = { vin };
    }
    const started = await partsStart(input);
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
