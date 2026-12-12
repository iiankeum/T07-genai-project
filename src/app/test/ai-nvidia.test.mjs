import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.AI_PROVIDER = 'nvidia';
process.env.ALLOW_PAID_AI = '1';
process.env.NVIDIA_API_KEY = 'nvapi-가짜'.replace('가짜', 'fake');
process.env.NVIDIA_MODEL = 'a/first';
process.env.NVIDIA_BACKUP_MODEL = 'b/backup';
const ai = await import('../lib/ai.mjs');
const { parseJsonText, nvidiaPing } = await import('../lib/ai-nvidia.mjs');

const INPUT = { stats: { calls: 1 }, cards: [{ callId: 'c1' }], day: '2026-12-12' };
const GOOD = { paragraph: '급한 주문을 먼저 봐 주세요.', todos: [] };
const answer = (data, finish = 'stop') => Response.json({ choices: [{ finish_reason: finish, message: { content: typeof data === 'string' ? data : JSON.stringify(data) } }] });
function mock(t, handle) {
  const seen = [];
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const body = JSON.parse(init.body);
    seen.push({ url, init, body });
    return handle(body, seen.length);
  });
  return seen;
}

test('엔비디아 답을 읽고 쓴 모델 이름을 남긴다', async (t) => {
  const seen = mock(t, () => answer(GOOD));
  const out = await ai.writeBriefing(INPUT);
  assert.equal(out.model, 'a/first');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, 'https://integrate.api.nvidia.com/v1/chat/completions');
  assert.equal(seen[0].body.response_format.type, 'json_schema');
  assert.deepEqual(ai.aiStatus(), { aiEnabled: true, aiProvider: 'nvidia', model: 'a/first' });
});

test('앞 모델이 막히면 예비 모델로 넘어간다', async (t) => {
  const seen = mock(t, (body) => (body.model === 'a/first' ? new Response('', { status: 429 }) : answer(GOOD)));
  assert.equal((await ai.writeBriefing(INPUT)).model, 'b/backup');
  assert.deepEqual(seen.map((x) => x.body.model), ['a/first', 'b/backup']);
});

test('키가 거절되면 예비 모델을 부르지 않는다', async (t) => {
  const seen = mock(t, () => new Response('', { status: 401 }));
  await assert.rejects(ai.writeBriefing(INPUT), { code: 'api_error' });
  assert.equal(seen.length, 1);
  await assert.rejects(nvidiaPing(1000));
});

test('둘 다 막히면 사용량 제한으로, 모양이 다른 답은 거절한다', async (t) => {
  mock(t, (_, n) => (n <= 2 ? new Response('', { status: 429 }) : answer({ paragraph: 3 })));
  await assert.rejects(ai.writeBriefing(INPUT), { code: 'rate_limited' });
  await assert.rejects(ai.writeBriefing(INPUT), { code: 'bad_output' });
});

test('감싼 글에서 JSON 만 꺼낸다', () => {
  assert.deepEqual(parseJsonText('<think>{x}</think>```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => parseJsonText('없음'), { code: 'bad_output' });
});
