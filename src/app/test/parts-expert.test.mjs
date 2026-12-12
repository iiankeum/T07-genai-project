// 부품 전문가 연결(껍데기) 시험 — 바깥 서비스는 가짜 fetch 로 대신한다(실제 연결 · 실제 차대번호 없음).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

const DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-parts-expert-'));
process.env.DATA_DIR = DATA_DIR;
process.env.DEMO_MODE = '1';
process.env.AI_PROVIDER = 'off';
delete process.env.AUTH_MAIL_MODE;
delete process.env.DIRECT_SIGNUP;
delete process.env.PARTS_EXPERT_URL;
delete process.env.PARTS_EXPERT_KEY;
delete process.env.PARTS_EXPERT_ACCOUNTS;

const { buildRouter, createApp } = await import('../server.mjs');
const { db, withWorkspace, nowIso } = await import('../lib/db.mjs');
const { browserAccess } = await import('../lib/auth.mjs');
const { setPartsExpertFetchForTest } = await import('../lib/parts-expert.mjs');
const { findVin, maskVin, questionWithoutVin, promptWithPicked, createPartsExpert } = await import('../public/js/montage-agent-parts.js');
const { clampAgentWidth, AGENT_MIN, AGENT_MAX } = await import('../public/js/montage-agent-resize.js');

const SERVICE = 'https://parts-expert.example.test';
const KEY = 'test-parts-expert-key-' + 'k'.repeat(24);
const VIN = 'KNAL341CBKU888888'; // 지어낸 번호
const SID = 'a1b2c3d4e5f6a7b8c9d0';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const consent = { agreeTerms: true, agreePrivacy: true };
let srv, base, ips = 10;
let demoCookie, otherCookie, otherId;
const calls = [];
let upstream = () => new Response('없음', { status: 404 });

before(async () => {
  const { router } = await buildRouter();
  srv = http.createServer(createApp(router));
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${srv.address().port}`;
  setPartsExpertFetchForTest(async (url, init) => {
    calls.push({ url, method: init.method, auth: init.headers.Authorization, body: init.body ? JSON.parse(init.body) : null });
    return upstream(url, init);
  });
  demoCookie = await signup('parts-demo@shop.test', '시연 계정');
  otherCookie = await signup('other@shop.test', '다른 계정');
  otherId = (await (await request('/api/auth/me', { cookie: otherCookie })).json()).user.id;
});

after(async () => {
  setPartsExpertFetchForTest(null);
  for (const name of ['PARTS_EXPERT_URL', 'PARTS_EXPERT_KEY', 'PARTS_EXPERT_ACCOUNTS']) delete process.env[name];
  await new Promise((resolve) => {
    srv.closeAllConnections();
    srv.close(resolve);
  });
});

async function request(url, { method = 'GET', cookie, body } = {}) {
  const headers = { 'x-forwarded-for': `198.51.100.${ips++ % 250}` };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
async function signup(email, name) {
  const res = await request('/api/auth/signup', {
    method: 'POST',
    body: { email, name, password: 'shopPassword123', workspaceName: name + ' 작업공간', ...consent },
  });
  assert.equal(res.status, 200);
  return res.headers.get('set-cookie').split(';')[0];
}
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const configure = (accounts) => {
  process.env.PARTS_EXPERT_URL = SERVICE;
  process.env.PARTS_EXPERT_KEY = KEY;
  process.env.PARTS_EXPERT_ACCOUNTS = accounts;
};

test('꺼져 있으면(환경변수 없음) 누구에게도 없다', async () => {
  for (const cookie of [undefined, demoCookie]) {
    assert.equal((await (await request('/api/meta', { cookie })).json()).partsExpertEnabled, false);
    const res = await request('/api/assistant/parts/start', { method: 'POST', cookie, body: { vin: VIN } });
    assert.equal(res.status, 404);
    assert.equal((await res.json()).error, 'not_found');
  }
  assert.equal(calls.length, 0);
});

test('허용한 로그인 계정에만 켜진다 — 데모 접속과 다른 계정에는 없는 주소', async () => {
  configure('Parts-Demo@shop.test');
  assert.equal((await (await request('/api/meta')).json()).partsExpertEnabled, false, '데모 접속');
  assert.equal((await (await request('/api/meta', { cookie: otherCookie })).json()).partsExpertEnabled, false, '다른 계정');
  const meta = await (await request('/api/meta', { cookie: demoCookie })).json();
  assert.equal(meta.partsExpertEnabled, true, '허용한 계정');
  assert.ok(!JSON.stringify(meta).includes(KEY) && !JSON.stringify(meta).includes('parts-expert.example'), '주소 · 열쇠는 화면으로 내려가지 않는다');

  for (const cookie of [undefined, otherCookie]) {
    for (const [method, url, body] of [
      ['POST', '/api/assistant/parts/start', { vin: VIN }],
      ['POST', '/api/assistant/parts/send', { sid: SID, message: '워터펌프' }],
      ['GET', '/api/assistant/parts/progress?sid=' + SID],
      ['GET', '/api/assistant/parts/figure?sid=' + SID + '&no=12345-AB000'],
      ['GET', '/api/assistant/parts/figure.png?sid=' + SID + '&no=12345-AB000'],
    ]) {
      assert.equal((await request(url, { method, cookie, body })).status, 404, `${method} ${url}`);
    }
    assert.equal((await (await request('/api/assistant/parts/status', { cookie })).json()).enabled, false);
  }
  assert.equal(calls.length, 0, '허용되지 않은 요청은 바깥으로 나가지 않는다');
});

test('차대번호로 열고, 통화 주문을 붙여 묻고, 화면에 보일 답만 돌려준다', async () => {
  configure('parts-demo@shop.test');
  const bad = await request('/api/assistant/parts/start', { method: 'POST', cookie: demoCookie, body: { vin: 'K7' } });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'bad_vin');
  assert.equal(calls.length, 0);

  let tries = 0;
  upstream = () => (++tries === 1 ? json({ wait: true }, 202) : json({ sid: SID, car: '올 뉴 K7' }));
  const waiting = await (await request('/api/assistant/parts/start', { method: 'POST', cookie: demoCookie, body: { vin: VIN.toLowerCase() } })).json();
  assert.deepEqual(waiting, { state: 'wait' });
  const started = await (await request('/api/assistant/parts/start', { method: 'POST', cookie: demoCookie, body: { vin: VIN } })).json();
  assert.deepEqual(started, { state: 'ready', sid: SID, car: '올 뉴 K7' });
  assert.equal(calls[0].url, SERVICE + '/api/partner/start');
  assert.equal(calls[0].auth, 'Bearer ' + KEY);
  assert.deepEqual(calls[0].body, { vin: VIN });

  // 이 계정 작업공간의 통화 한 건(차종 · 품목만 질문 앞에 붙는다 — 거래처 이름은 붙지 않는다)
  const now = nowIso();
  withWorkspace(browserAccess({ headers: { cookie: demoCookie } }), () => {
    const d = db();
    d.prepare(`INSERT INTO calls(id, created_at, recorded_at, source, status, title, customer, transcript, segments, is_fake)
      VALUES('call-parts-1', ?, ?, 'upload', 'ready', '한빛공업사 · K7 워터펌프', '한빛공업사', 'K7 워터펌프 하나 보내주세요', '[]', 1)`).run(now, now);
    d.prepare(`INSERT INTO cards(call_id, status, call_type, customer, car_model, items, created_at, updated_at)
      VALUES('call-parts-1', 'draft', '주문', '한빛공업사', 'K7', ?, ?, ?)`).run(JSON.stringify([{ part: '워터펌프', qty: 1 }]), now, now);
  });

  calls.length = 0;
  upstream = () => json({
    message: '이 부품입니다. 함께 바꾸는 부품도 같이 보여 드립니다.',
    choices: [], multi: false,
    parts: [
      { no: '12345-AB000', name: '워터 펌프', price: 98700, note: '', fig: true, g: '12-345', pnc: '12345' },
      { no: '12345-AB100', name: '가스켓', price: 2300, note: '함께 교체 권장', fig: false },
    ],
    fluids: [], next: [], handoff: false,
    usage: [{ krw: 12 }], calls: 4, maxCalls: 30, mode: 'ai',
  });
  const answerRes = await request('/api/assistant/parts/send', {
    method: 'POST', cookie: demoCookie,
    body: { sid: SID, message: '아까 K7 주문했던 부품 번호와 도면 찾아줘', callId: 'call-parts-1' },
  });
  assert.equal(answerRes.status, 200);
  const answer = await answerRes.json();
  assert.deepEqual(Object.keys(answer).sort(), ['choices', 'fluids', 'handoff', 'message', 'multi', 'next', 'parts']);
  assert.deepEqual(answer.parts[0], { no: '12345-AB000', name: '워터 펌프', price: 98700, note: '', figure: true });
  assert.equal(answer.parts[1].note, '함께 교체 권장');
  assert.equal(calls[0].url, SERVICE + '/api/partner/msg');
  assert.equal(calls[0].body.sid, SID);
  assert.equal(calls[0].body.text, '[통화 주문 참고 — 차종: K7 / 품목: 워터펌프]\n아까 K7 주문했던 부품 번호와 도면 찾아줘');
  assert.ok(!calls[0].body.text.includes('한빛공업사'));

  await request('/api/assistant/parts/send', { method: 'POST', cookie: demoCookie, body: { sid: SID, message: '가스켓도요', callId: 'call-parts-1' } });
  assert.equal(calls[1].body.text, '가스켓도요', '같은 통화의 주문은 한 번만 붙인다');
  await request('/api/assistant/parts/send', { method: 'POST', cookie: demoCookie, body: { sid: SID, auto: true } });
  assert.deepEqual(calls[2].body, { sid: SID, auto: true });

  upstream = () => json({ on: true, steps: ['차 사양을 확인하는 중…', '도면을 살펴보는 중…'] });
  const progress = await (await request('/api/assistant/parts/progress?sid=' + SID, { cookie: demoCookie })).json();
  assert.deepEqual(progress, { steps: ['차 사양을 확인하는 중…', '도면을 살펴보는 중…'] });
});

test('도면: 그 부품의 자리와 그림만 흘려보낸다', async () => {
  configure('parts-demo@shop.test');
  calls.length = 0;
  upstream = (url) => (url.includes('/fig.png')
    ? new Response(PNG, { status: 200, headers: { 'Content-Type': 'image/png' } })
    : json({ w: 600, h: 820, marks: [{ x: 11.236, y: 16.434, w: 3.371, h: 1.643 }] }));
  const place = await (await request('/api/assistant/parts/figure?sid=' + SID + '&no=12345-AB000', { cookie: demoCookie })).json();
  assert.deepEqual(place, { width: 600, height: 820, marks: [{ x: 11.236, y: 16.434, w: 3.371, h: 1.643 }] });
  assert.equal(calls[0].url, SERVICE + '/api/partner/fig?sid=' + SID + '&no=12345-AB000');

  const picture = await request('/api/assistant/parts/figure.png?sid=' + SID + '&no=12345-AB000', { cookie: demoCookie });
  assert.equal(picture.status, 200);
  assert.equal(picture.headers.get('content-type'), 'image/png');
  assert.match(picture.headers.get('cache-control'), /no-store/);
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), PNG);

  const badNo = await request('/api/assistant/parts/figure?sid=' + SID + '&no=' + encodeURIComponent('../x'), { cookie: demoCookie });
  assert.equal(badNo.status, 400);
  upstream = () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
  assert.equal((await request('/api/assistant/parts/figure.png?sid=' + SID + '&no=12345-AB000', { cookie: demoCookie })).status, 404, '그림이 아닌 것은 넘기지 않는다');
});

test('남이 연 상담은 못 쓰고, 닫힌 상담 · 닫힌 문은 한국어 안내로 답한다', async () => {
  configure('parts-demo@shop.test, ' + otherId); // 사용자 id 로도 허용할 수 있다
  assert.equal((await (await request('/api/meta', { cookie: otherCookie })).json()).partsExpertEnabled, true);
  calls.length = 0;
  const stolen = await request('/api/assistant/parts/send', { method: 'POST', cookie: otherCookie, body: { sid: SID, message: '워터펌프' } });
  assert.equal(stolen.status, 410);
  assert.equal((await stolen.json()).error, 'parts_room_gone');
  assert.equal(calls.length, 0);

  upstream = () => json({ error: 'limit' }, 429);
  const limited = await request('/api/assistant/parts/send', { method: 'POST', cookie: demoCookie, body: { sid: SID, message: '워터펌프' } });
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, 'parts_expert_limit');

  upstream = () => json({ error: 'room' }, 404);
  const gone = await request('/api/assistant/parts/send', { method: 'POST', cookie: demoCookie, body: { sid: SID, message: '워터펌프' } });
  assert.equal(gone.status, 410);
  calls.length = 0;
  assert.equal((await request('/api/assistant/parts/send', { method: 'POST', cookie: demoCookie, body: { sid: SID, message: '워터펌프' } })).status, 410);
  assert.equal(calls.length, 0, '닫힌 상담 번호는 잊는다');

  upstream = () => new Response('없음', { status: 404 }); // 열쇠가 맞지 않거나 문이 닫힌 경우
  const closed = await request('/api/assistant/parts/start', { method: 'POST', cookie: demoCookie, body: { vin: VIN } });
  assert.equal(closed.status, 503);
  assert.equal((await closed.json()).error, 'parts_expert_unavailable');

  upstream = () => json({ error: 'notfound' }, 404);
  const unknown = await request('/api/assistant/parts/start', { method: 'POST', cookie: demoCookie, body: { vin: VIN } });
  assert.equal(unknown.status, 404);
  assert.equal((await unknown.json()).error, 'parts_vin_notfound');
});

test('차대번호 · 품번 · 열쇠는 이 서버의 저장 파일에 남지 않는다', () => {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full); else files.push(full);
    }
  };
  walk(DATA_DIR);
  assert.ok(files.length > 0);
  for (const file of files) {
    const bytes = readFileSync(file);
    for (const secretText of [VIN, '12345-AB000', KEY, SID]) {
      assert.equal(bytes.includes(Buffer.from(secretText)), false, `${path.basename(file)} 에 ${secretText.slice(0, 6)}… 이 남았다`);
    }
  }
});

test('화면 도우미: 글에서 차대번호를 찾고, 가려서 보여 주고, 같이 적은 질문을 가려낸다', () => {
  assert.equal(findVin('차대번호 knal341cbku888888 워터펌프 찾아줘'), VIN);
  assert.equal(findVin('품번 12345-AB000 맞나요'), null);
  assert.equal(findVin('KNAL341CBKU8888889'), null, '18자리는 차대번호가 아니다');
  assert.equal(maskVin(VIN), 'KNA******KU888888');
  assert.equal(questionWithoutVin('차대번호는 ' + VIN + ' 워터펌프 찾아줘'), '워터펌프 찾아줘');
  assert.equal(questionWithoutVin(VIN + ' 입니다.'), '');
  assert.equal(questionWithoutVin('차대번호: ' + VIN), '');
});

test('화면 도우미: 골라 둔 보기는 보내기 단추로도 나간다(고른 것 앞 · 적은 글 뒤)', () => {
  assert.equal(promptWithPicked(['좌측(운전석 쪽)'], ''), '좌측(운전석 쪽)');
  assert.equal(promptWithPicked(['앞', '뒤'], '  둘 다요 '), '앞, 뒤 둘 다요');
  assert.equal(promptWithPicked([], ' 워터펌프 '), '워터펌프');
  assert.equal(promptWithPicked([], '   '), '', '고른 것도 글도 없으면 보내지 않는다');
  assert.equal(promptWithPicked(null, ''), '');
});

test('화면 도우미: 다른 통화로 넘어가면 앞 통화에서 넣은 차로 찾는다고 한 번 알린다', async () => {
  globalThis.window ??= { addEventListener() {} };
  const asked = [];
  const api = {
    post: async (url, body) => url.endsWith('/start')
      ? { state: 'ready', sid: 's1', car: '시험차' }
      : (asked.push(body), { message: '답', parts: [] }),
    get: async () => ({ steps: [] }),
  };
  const parts = createPartsExpert({ api, notify() {}, element() {}, button() {}, redraw() {} });
  const callA = { callId: 'A', messages: [] };
  const callB = { callId: 'B', messages: [] };
  await parts.send(callA, VIN + ' 워터펌프');
  assert.ok(!callA.messages.some((m) => /앞 통화/.test(m.text || '')), '차대번호를 넣은 통화에서는 알리지 않는다');
  parts.enter(callB);
  const notes = () => callB.messages.filter((m) => /앞 통화에서 확인한 시험차/.test(m.text || '')).length;
  assert.equal(notes(), 1, '다른 통화 화면에 들어오면 어느 차인지 알린다');
  await parts.send(callB, '산소센서');
  parts.enter(callB);
  assert.equal(notes(), 1, '같은 통화에서는 한 번만');
  assert.equal(asked.at(-1).callId, 'B');
});

test('채팅창 너비: 너무 좁거나 넓지 않게, 가운데 화면이 남게 고른다', () => {
  assert.equal(clampAgentWidth(100, 1600, 224), AGENT_MIN);
  assert.equal(clampAgentWidth(480, 1600, 224), 480);
  assert.equal(clampAgentWidth(5000, 2400, 224), AGENT_MAX);
  assert.equal(clampAgentWidth(700, 1280, 224), 1280 - 224 - 420, '가운데 화면 420px 은 남긴다');
  assert.equal(clampAgentWidth(700, 900, 224), AGENT_MIN, '화면이 좁으면 가장 좁은 너비');
  assert.equal(clampAgentWidth('abc', 1600, 224), null);
  assert.equal(clampAgentWidth(null, 1600, 224), null);
});

test('화면 도우미: 질문 카드의 제목은 답에서 마지막으로 물은 문장이다', async () => {
  const { questionIn } = await import('../public/js/montage-agent-parts.js');
  assert.equal(questionIn('브레이크 패드는 앞과 뒤가 다릅니다.\n어느 쪽을 찾으시나요?'), '어느 쪽을 찾으시나요?');
  assert.equal(questionIn('앞쪽인가요? 확인했습니다. **좌우** 중 어느 쪽인가요?'), '좌우 중 어느 쪽인가요?');
  assert.equal(questionIn('아래에서 골라 주세요.'), '');
  assert.equal(questionIn('가'.repeat(130) + '?'), '', '너무 긴 문장은 제목으로 쓰지 않는다');
});
