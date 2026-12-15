// 공개 상태 페이지: 로그인 없이 읽히고, 비밀 · 내부 이름이 새지 않고, 오래된 확인을 「정상」이라 하지 않는다.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-status-'));
process.env.DEMO_MODE = '1';
process.env.AI_PROVIDER = 'off';
process.env.WORKER_TOKEN = 'status-test-worker-token-0123456789';
delete process.env.WORKER_WORKSPACE_ID;
delete process.env.PARTS_EXPERT_URL;

const { buildRouter, createApp } = await import('../server.mjs');
const { recordCheck, recordWorkerProbe, publicStatus } = await import('../lib/status.mjs');

let server;
let base;
before(async () => {
  server = http.createServer(createApp((await buildRouter()).router));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
const of = (s, key) => s.services.find((x) => x.key === key);

test('로그인 없이 화면과 자료가 열리고, 쓰지 않는 기능은 꺼 둠으로 나온다', async () => {
  const page = await fetch(base + '/status');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /아차 서비스 상태/);
  const s = await (await fetch(base + '/api/status')).json();
  assert.equal(of(s, 'web').state, 'unknown', '아직 확인하지 않은 것을 정상이라 하지 않는다');
  assert.equal(of(s, 'ai').state, 'off');
  assert.equal(of(s, 'parts').state, 'off');
  assert.equal(of(s, 'web').hours.length, 24);
  assert.ok(s.server.memory >= 0 && s.server.memory <= 100);
});

test('OS 가동 시간을 읽지 못해도 상태 API와 앱 가동 시간은 살아 있다', async (t) => {
  t.mock.method(os, 'uptime', () => { throw new Error('EPERM'); });
  const r = await fetch(base + '/api/status');
  assert.equal(r.status, 200);
  const { server, services } = await r.json();
  assert.equal(server.upSec, null);
  assert.ok(Number.isFinite(server.appUpSec));
  assert.ok(services.some(({ key }) => key === 'web'));
});

test('일꾼 신호에 실린 엔비디아 확인이 한 번만 세어지고 일꾼 이름은 나가지 않는다', async () => {
  const beat = () => fetch(base + '/api/worker/heartbeat', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.WORKER_TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify({ worker: 'secret-worker-name', engine: 'e', nvidia: { ok: true, ms: 640, at: probeAt } }),
  });
  const probeAt = new Date().toISOString();
  assert.equal((await beat()).status, 200);
  assert.equal((await beat()).status, 200);
  const raw = await (await fetch(base + '/api/status')).text();
  const s = JSON.parse(raw);
  assert.equal(of(s, 'worker').state, 'ok');
  assert.equal(of(s, 'nvidia').state, 'ok');
  assert.equal(of(s, 'nvidia').ms, 640);
  assert.equal(of(s, 'nvidia').hours.reduce((a, h) => a + h.ok, 0), 1);
  assert.ok(!raw.includes('secret-worker-name') && !raw.includes(process.env.WORKER_TOKEN));
});

test('실패 · 느림 · 오래됨을 가려낸다', () => {
  const now = Date.now();
  recordCheck('web', true, 2400, new Date(now - 3000).toISOString());
  assert.equal(of(publicStatus(now), 'web').state, 'slow');
  recordCheck('web', false, 50, new Date(now - 2000).toISOString());
  assert.equal(of(publicStatus(now), 'web').state, 'down');
  assert.equal(of(publicStatus(now + 10 * 60_000), 'web').state, 'unknown');
  assert.equal(of(publicStatus(now + 10 * 60_000), 'worker').key, 'worker');
});

test('모양이 다르거나 시각이 이상한 엔비디아 확인은 버린다', () => {
  for (const bad of [null, 'x', { ok: 'yes', at: new Date().toISOString() }, { ok: true, at: 'x' },
    { ok: true, at: '2099-01-01T00:00:00Z' }, { ok: true, at: '2020-01-01T00:00:00Z' }]) {
    assert.equal(recordWorkerProbe(bad), false);
  }
});
