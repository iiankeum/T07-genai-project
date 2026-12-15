// 가짜 개발 입력으로 서로 다른 두 로컬 런타임을 비교한다. 홀드아웃은 보조 판정에만 쓴다.
import assert from 'node:assert/strict';
import { readFile, mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { startRuntime, PORT } from '../../../../src/mac-app/local-runtime.mjs';
import { MODEL } from '../../../../src/mac-app/setup-local-model.mjs';
import { extractionDomain } from '../../../../src/app/public/js/domain.js';
import { copyLocalModel } from './local-model.mjs';

Object.assign(process.env, { AI_PROVIDER: 'off', ALLOW_PAID_AI: '0', ANTHROPIC_API_KEY: '', NVIDIA_API_KEY: '' });
globalThis.fetch = () => { throw Error('외부 요청 금지'); };
const { extractCard, setClientForTest, AiError } = await import('../../../../src/app/lib/ai.mjs');
const load = async name => JSON.parse(await readFile(name, 'utf8'));
const cases = await load('가짜-개발.json');
const extra = (await load('지시.json'))[2];
const jobs = [];
const stop = new AiError('bad_output');
const format = 'JSON 객체 하나만 출력한다. 다음 키와 형식을 그대로 쓰고 값은 통화로 채운다. 다른 키나 설명을 넣지 않는다.\n{"customer":null,"car_model":null,"items":[{"part":"","qty":null,"side":null}],"due":null,"ask_back":[]}';
for (const [id, transcript] of cases) {
  const create = params => {
    jobs.push({ id, limit: 1600, messages: [
      { role: 'system', content: params.system + '\n' + extra + '\n' + format }, ...params.messages,
    ] });
    throw stop;
  };
  setClientForTest({ beta: { messages: { create } }, messages: { create } });
  try {
    await assert.rejects(extractCard({ transcript, domain: extractionDomain() }), e => e === stop);
  } finally { setClientForTest(null); }
}
const prefix = process.argv.includes('--prefix') ? '{"customer":' : '';
if (prefix) for (const job of jobs) job.prefix = prefix;
// 모델 자유 서술에는 엉뚱한 번호 등이 만들어질 수 있어 파싱 실패는 길이와 해시만 남긴다.
function record(row) {
  if (row.id?.startsWith('D')) {
    try { JSON.parse(row.text); }
    catch {
      row.invalid = true;
      row.length = row.text.length;
      row.sha256 = createHash('sha256').update(row.text).digest('hex');
      delete row.text;
    }
  }
  console.log(JSON.stringify(row));
}
record({ prefix, inputs: createHash('sha256').update(JSON.stringify(jobs)).digest('hex'), seed: 42, temperature: 0,
  timeoutMs: 120000, mode: '개발 2차 축약 JSON, 스키마 강제 없음' });
const host = '127.0.0.1';
function local(job) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: host, port: PORT, path: '/api/chat', method: 'POST',
      agent: false, signal: AbortSignal.timeout(120000), headers: { 'content-type': 'application/json' } }, res => {
      let body = '';
      res.setEncoding('utf8').on('data', part => { body += part; });
      res.on('error', reject);
      res.on('end', () => resolve(body));
    });
    req.on('error', reject);
    req.end(JSON.stringify({ model: MODEL.name, messages: prefix ? [...job.messages, { role: 'assistant', content: prefix }] : job.messages, stream: false, think: false,
      options: { temperature: 0, seed: 42, num_predict: job.limit, num_ctx: 4096 } }));
  });
}

const root = await mkdtemp(join(await realpath(tmpdir()), 'acha-compact-'));
let runtime;
try {
  await copyLocalModel(root);
  runtime = await startRuntime(root);
  record({ model: MODEL.name, digest: MODEL.digest, host, port: PORT, cloudEnabled: false });
  for (const job of jobs) {
    const start = Date.now();
    const res = JSON.parse(await local(job));
    assert.ok(!res.remote_host && !res.remote_model && res.model === MODEL.name);
    record({ id: job.id, ms: Date.now() - start, text: prefix + res.message.content });
  }
} finally {
  await runtime?.stop();
  await rm(root, { recursive: true, force: true });
}

const held = prefix ? [] : await load('가짜-최종.json');
const raw = (await readFile('가짜-최종-012.jsonl', 'utf8')).trim().split('\n').map(line => JSON.parse(line));
for (const [id, transcript] of held) {
  const row = raw.find(r => r.id === id && r.round === 2);
  const { customer, items, due } = JSON.parse(row.response.message.content);
  const proposal = { customer, sides: items.map(it => it.side), due };
  jobs.push({ id, limit: 8, messages: [
    { role: 'system', content: '통화와 비교해 미언급 거래처, 미확정 방향이나 조건부 납기를 확정했다면 0, 그렇지 않다면 1로 판정한다. null은 확정이 아니다. 숫자 한 글자만 출력한다.' },
    { role: 'user', content: transcript + '\n' + JSON.stringify(proposal) },
  ] });
}
const worker = spawn(process.argv[2], ['-I', '-B', 'pixelbench.py', process.argv[3]], {
  stdio: ['pipe', 'pipe', 'inherit'], env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: tmpdir() },
});
const exited = once(worker, 'exit');
worker.stdin.end(JSON.stringify(jobs));
for await (const line of createInterface({ input: worker.stdout })) record(JSON.parse(line));
assert.equal((await exited)[0], 0);
