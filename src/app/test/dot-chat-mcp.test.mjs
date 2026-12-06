import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-dot-mcp-'));
process.env.DEMO_MODE = '1';
process.env.AI_PROVIDER = 'off';
delete process.env.DOT_CHAT_MCP_KEY;

const { buildRouter, createApp } = await import('../server.mjs');
const { db, withWorkspace, nowIso } = await import('../lib/db.mjs');
const { demoAccess } = await import('../lib/auth.mjs');
const { setDotChatFetchForTest } = await import('../lib/dot-chat-mcp.mjs');

const FAKE_KEY = 'dotchat_' + 'a'.repeat(64);
const CONV_ID = '11111111-1111-4111-8111-111111111111';
const REQ_ID = '22222222-2222-4222-8222-222222222222';
let srv, base;

before(async () => {
  const { router } = await buildRouter();
  srv = http.createServer(createApp(router));
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${srv.address().port}`;
});

after(async () => {
  setDotChatFetchForTest(null);
  delete process.env.DOT_CHAT_MCP_KEY;
  await new Promise((resolve) => {
    srv.closeAllConnections();
    srv.close(resolve);
  });
});

test('POST /api/assistant uses local grounded fallback when AI_PROVIDER=off', async () => {
  const now = nowIso();
  withWorkspace(demoAccess(), () => {
    const d = db();
    d.prepare(`INSERT INTO calls(id, created_at, recorded_at, source, status, title, customer, transcript, segments, is_fake)
      VALUES('call-local-1', ?, ?, 'upload', 'ready', '한빛공업사 · 제네시스 앞범퍼', '한빛공업사', '제네시스 앞범퍼 하나 보내주세요', ?, 1)`)
      .run(now, now, JSON.stringify([{ start: 5, end: 9, text: '제네시스 앞범퍼 하나 보내주세요' }]));
    d.prepare(`INSERT INTO cards(call_id, status, call_type, customer, car_model, items, created_at, updated_at)
      VALUES('call-local-1', 'draft', '주문', '한빛공업사', 'G80', ?, ?, ?)`)
      .run(JSON.stringify([{ part: '앞범퍼', qty: 1 }]), now, now);
  });

  const res = await fetch(base + '/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.81' },
    body: JSON.stringify({ message: '제네시스 앞범퍼' }),
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.mode, 'local-search');
  assert.equal(data.found, true);
  assert.match(data.answer, /앞범퍼/);
  assert.ok(data.citations.length >= 1);
  assert.equal(data.citations[0].callId, 'call-local-1');
});

test('Dot Chat MCP is disabled when key is missing, and completes queued chat_send -> chat_result when configured', async () => {
  const disabledMeta = await (await fetch(base + '/api/meta')).json();
  assert.equal(disabledMeta.dotChatEnabled, false);

  const disabledSend = await fetch(base + '/api/assistant/dot/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.82' },
    body: JSON.stringify({ message: '안녕 Dot' }),
  });
  assert.equal(disabledSend.status, 503);

  process.env.DOT_CHAT_MCP_KEY = FAKE_KEY;
  const calls = [];
  let pollCount = 0;
  setDotChatFetchForTest(async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, keyHeader: init.headers['X-Dot-Chat-Key'], tool: body.params.name, args: body.params.arguments });
    if (body.params.name === 'chat_send') {
      return new Response(JSON.stringify({
        jsonrpc: '2.0',
        id: body.id,
        result: { content: [{ type: 'text', text: JSON.stringify({ state: 'pending', conversation_id: body.params.arguments.conversation_id || CONV_ID, request_id: REQ_ID }) }] },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (body.params.name === 'chat_result') {
      pollCount += 1;
      const done = pollCount >= 2;
      return new Response(JSON.stringify({
        jsonrpc: '2.0',
        id: body.id,
        result: { content: [{ type: 'text', text: JSON.stringify(done ? { state: 'done', conversation_id: CONV_ID, answer: 'Dot에서 확인한 답변입니다.' } : { state: 'pending', conversation_id: CONV_ID }) }] },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    throw new Error('unexpected tool');
  });

  const enabledMeta = await (await fetch(base + '/api/meta')).json();
  assert.equal(enabledMeta.dotChatEnabled, true);

  const sendRes = await fetch(base + '/api/assistant/dot/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.83' },
    body: JSON.stringify({ message: '오늘 발주 건 정리해줘', callId: 'call-local-1' }),
  });
  assert.equal(sendRes.status, 200);
  const sent = await sendRes.json();
  assert.equal(sent.state, 'pending');
  assert.equal(sent.conversationId, CONV_ID);
  assert.equal(sent.requestId, REQ_ID);
  assert.equal(calls[0].keyHeader, FAKE_KEY);
  assert.match(calls[0].args.message, /차종: G80/);

  // 1st poll: still pending
  const r1 = await (await fetch(base + '/api/assistant/dot/result/' + REQ_ID)).json();
  assert.equal(r1.state, 'pending');

  // 2nd poll: done with answer
  const r2 = await (await fetch(base + '/api/assistant/dot/result/' + REQ_ID)).json();
  assert.equal(r2.state, 'done');
  assert.equal(r2.answer, 'Dot에서 확인한 답변입니다.');

  // Private Site 401 returns clear Korean dot_site_private error
  setDotChatFetchForTest(async () => new Response('Unauthorized', { status: 401 }));
  const privRes = await fetch(base + '/api/assistant/dot/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.84' },
    body: JSON.stringify({ message: '비공개 체크', conversationId: CONV_ID }),
  });
  assert.equal(privRes.status, 502);
  const privErr = await privRes.json();
  assert.equal(privErr.error, 'dot_site_private');
});
