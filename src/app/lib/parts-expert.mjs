// 부품 전문가 연결(껍데기): 차대번호로 순정 품번과 도면 위치를 찾아 주는 바깥 상담 서비스에 「대화」만 넘기고 받는다.
// 찾는 방법(품번 장부 · 도면 조회 · AI 지시문)은 이 저장소에 없다. 여기 있는 것은 서버끼리 부르는 코드뿐이다.
// · PARTS_EXPERT_URL(https) · PARTS_EXPERT_KEY(32자 이상) · PARTS_EXPERT_ACCOUNTS(쓸 수 있는 로그인 계정) 셋이 다 있어야 켜진다.
// · 주소와 열쇠는 서버 환경변수에서만 읽는다. 브라우저 응답 · 로그 · 저장소에 넣지 않는다.
// · 차량번호 · 소유자 성함 · 차대번호 · 답은 DB · 로그에 남기지 않는다(요청 하나가 지나가는 동안 메모리에만 있다).
import { config, secret } from './config.mjs';
import { HttpError } from './http.mjs';

const START_TIMEOUT_MS = 40_000;   // 방 열기(차대번호 확인) — 저쪽이 줄 서는 중이면 「기다림」으로 답한다
const PLATE_TIMEOUT_MS = 40_000;
const SEND_TIMEOUT_MS = 170_000;   // 한 차례 답 — 도면을 여러 장 볼 때는 1분 넘게 걸린다
const SHORT_TIMEOUT_MS = 20_000;   // 진행 표시 · 도면
export const PLATE_TOKEN_RE = /^v\.[A-Za-z0-9_-]{40,80}$/;

const PLATE_ERRORS = {
  plate: '차량번호를 확인해 주세요. 예: 12가3456',
  owner: '소유자 성함과 동의를 확인해 주세요.',
  pick: '차량 후보를 다시 골라 주세요.',
  token: '차량 확인 정보가 만료되었습니다. 차량번호를 다시 넣어 주세요.',
};

let testFetch = null;
export function setPartsExpertFetchForTest(fn) {
  testFetch = fn || null;
}

function serviceKey() {
  const key = (process.env.PARTS_EXPERT_KEY ?? secret('PARTS_EXPERT_KEY') ?? '').trim();
  return key.length >= 32 ? key : '';
}

function serviceUrl() {
  const raw = (process.env.PARTS_EXPERT_URL ?? config.partsExpertUrl ?? '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    const local = u.hostname === '127.0.0.1' || u.hostname === 'localhost';
    if (u.protocol !== 'https:' && !(local && u.protocol === 'http:')) return '';
    return u.origin;
  } catch {
    return '';
  }
}

/** 쓸 수 있는 계정 목록: 이메일(@ 포함) 또는 사용자 id, 쉼표로 나눈다. */
function allowedAccounts() {
  const raw = process.env.PARTS_EXPERT_ACCOUNTS ?? config.partsExpertAccounts ?? '';
  return String(raw).split(',').map((v) => v.trim().toLowerCase()).filter(Boolean);
}

export function partsExpertConfigured() {
  return Boolean(serviceUrl() && serviceKey() && allowedAccounts().length);
}

/** 이 로그인 계정이 부품 전문가를 쓸 수 있는가. 데모 접속(로그인 없음)은 늘 아니다. */
export function partsExpertAllowed(access) {
  if (!access || access.demo || !access.user?.id || !partsExpertConfigured()) return false;
  const list = allowedAccounts();
  const email = String(access.user.email || '').toLowerCase();
  return list.includes(String(access.user.id).toLowerCase()) || Boolean(email && list.includes(email));
}

const unavailable = () => new HttpError(503, 'parts_expert_unavailable', '부품 전문가가 아직 연결되지 않았습니다.');
const network = () => new HttpError(502, 'parts_expert_network', '부품 전문가에 연결하지 못했습니다. 잠시 뒤 다시 해 주세요.');
const busy = () => new HttpError(502, 'parts_expert_busy', '부품 전문가가 지금 답하지 못합니다. 잠시 뒤 다시 해 주세요.');
const limited = () => new HttpError(429, 'parts_expert_limit', '부품 전문가를 쓸 수 있는 양을 다 썼습니다. 잠시 뒤 다시 해 주세요.');
const roomGone = () => new HttpError(410, 'parts_room_gone', '상담이 닫혔습니다. 차대번호를 다시 넣어 주세요.');

async function call(method, pathAndQuery, body, timeoutMs) {
  if (!partsExpertConfigured()) throw unavailable();
  const init = {
    method,
    headers: { Authorization: 'Bearer ' + serviceKey(), Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  };
  if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  try {
    return await (testFetch || fetch)(serviceUrl() + pathAndQuery, init);
  } catch {
    throw network();
  }
}

async function json(res) {
  try {
    const v = await res.json();
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '');
const texts = (v, max, each) => (Array.isArray(v) ? v.map((x) => text(x, each)).filter(Boolean).slice(0, max) : []);
const percent = (v) => (Number.isFinite(Number(v)) ? Math.min(100, Math.max(0, Number(v))) : 0);

/** 상태 페이지용: 바깥 서비스가 대답하는지만 본다(열쇠 · 상담 없이). */
export async function partsExpertPing(timeoutMs) {
  const res = await (testFetch || fetch)(serviceUrl() + '/robots.txt', { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
  await res.body?.cancel();
  return res.status < 500;
}

/** 차량번호로 확인한 차의 정보와 봉인 번호 또는 다음 확인 단계만 돌려준다. */
export async function partsPlate(body) {
  const res = await call('POST', '/api/partner/plate', body, PLATE_TIMEOUT_MS);
  if (res.status === 429) throw limited();
  if ([401, 403, 404].includes(res.status)) throw unavailable();
  if (![200, 202, 400].includes(res.status)) throw busy();
  const data = await json(res);
  const token = typeof data.token === 'string' && PLATE_TOKEN_RE.test(data.token) ? data.token : '';
  if (res.status === 202) return token ? { state: 'wait', token } : { state: 'wait' };
  if (res.status === 400 && typeof data.error === 'string' && Object.hasOwn(PLATE_ERRORS, data.error)) {
    throw new HttpError(400, 'bad_' + data.error, PLATE_ERRORS[data.error]);
  }
  if (res.status !== 200) throw busy();

  const name = text(data.vehicle?.name, 80);
  if (token && name) return { token, vehicle: { name, built: text(data.vehicle.built, 40) } };
  if (typeof data.ref === 'string' && data.ref.length <= 80 && data.ref.trim() && Array.isArray(data.cars) && data.cars.length) {
    const cars = data.cars.slice(0, 21).map((car) => ({
      name: text(car?.name, 80), built: text(car?.built, 40), kind: text(car?.kind, 40),
    }));
    // 후보 순번을 그대로 돌려보내므로 일부 후보를 걸러내면 안 된다.
    if (cars.every((car) => car.name)) return { ref: data.ref, cars };
  }
  if (data.need === 'owner') return { need: 'owner' };
  if (['notfound', 'mismatch', 'not_configured', 'error'].includes(data.result)) return { result: data.result };
  throw busy();
}

/** 차대번호 또는 봉인 번호로 상담을 연다. { state:'wait' } 면 같은 요청을 다시 보낸다. */
export async function partsStart(input) {
  const { vin, token } = typeof input === 'string' ? { vin: input } : input;
  const res = await call('POST', '/api/partner/start', token ? { token } : { vin }, START_TIMEOUT_MS);
  const data = await json(res);
  if (res.status === 202) return { state: 'wait' };
  if (res.status === 200 && text(data.sid, 80)) return { state: 'ready', sid: text(data.sid, 80), car: text(data.car, 80) };
  if (res.status === 400 && data.error === 'vin') throw new HttpError(400, 'bad_vin', '차대번호 17자리를 확인해 주세요.');
  if (res.status === 400 && data.error === 'token') throw new HttpError(400, 'bad_token', PLATE_ERRORS.token);
  if (res.status === 404 && data.error === 'notfound') throw new HttpError(404, 'parts_vin_notfound', '그 차대번호로 차를 찾지 못했습니다. 번호를 확인해 주세요.');
  if (res.status === 404 && data.error === 'car') throw new HttpError(404, 'parts_car_unsupported', '이 차는 아직 부품 전문가가 준비하지 못한 차종입니다.');
  if (res.status === 429) throw limited();
  if (res.status === 404 || res.status === 401 || res.status === 403) throw unavailable(); // 문이 닫혀 있거나 열쇠가 맞지 않는다
  throw busy();
}

/** 한 차례 묻는다. auto 면 앞 답이 남겨 둔 부품을 이어서 찾는다. → 화면에 보일 답 */
export async function partsSend({ sid, message, auto = false }) {
  const res = await call('POST', '/api/partner/msg', auto ? { sid, auto: true } : { sid, text: message }, SEND_TIMEOUT_MS);
  const data = await json(res);
  if (res.status === 404 && data.error === 'room') throw roomGone();
  if (res.status === 429) throw limited();
  if (res.status === 400 && data.error === 'auto') throw new HttpError(400, 'parts_nothing_left', '이어서 찾을 부품이 없습니다.');
  if (res.status === 404 || res.status === 401 || res.status === 403) throw unavailable();
  if (res.status !== 200 || !text(data.message, 800)) throw busy();
  return {
    message: text(data.message, 800),
    choices: texts(data.choices, 8, 80),
    multi: data.multi === true,
    parts: (Array.isArray(data.parts) ? data.parts : []).slice(0, 8).map((p) => ({
      no: text(p?.no, 24),
      name: text(p?.name, 80),
      price: Number.isFinite(Number(p?.price)) && Number(p.price) > 0 ? Math.round(Number(p.price)) : 0,
      note: text(p?.note, 200),
      figure: p?.fig === true,
    })).filter((p) => p.no),
    fluids: texts(data.fluids, 6, 40),
    next: texts(data.next, 6, 60),
    handoff: data.handoff === true,
  };
}

/** 답을 기다리는 동안 저쪽이 지금 하는 일(글 몇 줄). 못 받으면 빈 목록. */
export async function partsProgress(sid) {
  try {
    const res = await call('GET', '/api/partner/prog?sid=' + encodeURIComponent(sid), undefined, SHORT_TIMEOUT_MS);
    if (res.status !== 200) return { steps: [] };
    return { steps: texts((await json(res)).steps, 40, 80) };
  } catch {
    return { steps: [] };
  }
}

/** 답에 나온 부품의 도면 위 자리(그림 크기와 백분율 자리). */
export async function partsFigure(sid, no) {
  const res = await call('GET', '/api/partner/fig?sid=' + encodeURIComponent(sid) + '&no=' + encodeURIComponent(no), undefined, SHORT_TIMEOUT_MS);
  if (res.status !== 200) throw new HttpError(404, 'parts_figure_missing', '이 부품의 도면을 열 수 없습니다.');
  const data = await json(res);
  return {
    width: Number(data.w) > 0 ? Math.round(Number(data.w)) : 0,
    height: Number(data.h) > 0 ? Math.round(Number(data.h)) : 0,
    marks: (Array.isArray(data.marks) ? data.marks : []).slice(0, 12)
      .map((m) => ({ x: percent(m?.x), y: percent(m?.y), w: percent(m?.w), h: percent(m?.h) })),
  };
}

/** 그 도면 그림(바이트). 이 서버에 저장하지 않고 그대로 흘려보낸다. */
export async function partsFigureImage(sid, no) {
  const res = await call('GET', '/api/partner/fig.png?sid=' + encodeURIComponent(sid) + '&no=' + encodeURIComponent(no), undefined, SHORT_TIMEOUT_MS);
  const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (res.status !== 200 || !['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(type)) {
    throw new HttpError(404, 'parts_figure_missing', '이 부품의 도면을 열 수 없습니다.');
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length || buffer.length > 6 * 1024 * 1024) throw new HttpError(404, 'parts_figure_missing', '이 부품의 도면을 열 수 없습니다.');
  return { type, buffer };
}
