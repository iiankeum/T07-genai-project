// 가짜 사례만 읽는 오프라인 실험. 제품 소스, 모델과 운영 DB를 수정하지 않는다.
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { open, realpath, mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { copyLocalModel } from './local-model.mjs';
import { MODEL } from '../../../../src/mac-app/setup-local-model.mjs';
import { startRuntime, VERSION, PORT } from '../../../../src/mac-app/local-runtime.mjs';
import { extractionDomain } from '../../../../src/app/public/js/domain.js';

Object.assign(process.env, { AI_PROVIDER: 'off', ALLOW_PAID_AI: '0', ANTHROPIC_API_KEY: '', NVIDIA_API_KEY: '' });
globalThis.fetch = () => { throw Error('외부 요청 금지'); };
const { extractCard, setClientForTest, CARD_SCHEMA, AiError } = await import('../../../../src/app/lib/ai.mjs');
const load = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const hash = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const [split, rounds, out] = process.argv.slice(2);
assert.ok(['개발', '최종'].includes(split));
const cases = await load('가짜-' + split + '.json');
const additions = await load('지시.json');
assert.ok(split === '개발' ? ['01', '2'].includes(rounds) : rounds === '012');
const options = { temperature: 0, seed: 42, num_predict: 1600, num_ctx: 4096 };
const hostname = '127.0.0.1', port = PORT, timeoutMs = 120000;
const trace = [];

// 기존 테스트 주입점에서 전송 직전 지시를 메모리로 받는다. 실제 외부 SDK 요청은 만들지 않는다.
async function prompt(transcript) {
  let captured;
  const stop = new AiError('bad_output');
  const create = params => { captured = params; throw stop; };
  setClientForTest({ beta: { messages: { create } }, messages: { create } });
  try {
    await assert.rejects(extractCard({ transcript, domain: extractionDomain() }), e => e === stop);
    assert.deepEqual(captured.output_config.format.schema, CARD_SCHEMA);
    return { system: captured.system, user: captured.messages[0].content };
  } finally { setClientForTest(null); }
}

function local(path, body) {
  const method = body ? 'POST' : 'GET';
  trace.push({ method, hostname, port, path });
  return new Promise((resolve, reject) => {
    const req = request({ hostname, port, path, method, agent: false,
      headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(timeoutMs) }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        try {
          assert.equal(res.statusCode, 200);
          const parsed = JSON.parse(raw);
          assert.ok(!parsed.remote_host && !parsed.remote_model);
          resolve(parsed);
        } catch (error) { reject(error); }
      });
    });
    req.on('error', reject);
    req.end(body && JSON.stringify(body));
  });
}

const baseline = (await prompt(cases[0][1])).system;
const systems = [...rounds].map(r => additions[r] ? baseline + '\n' + additions[r] : baseline);
const log = await open(out, 'wx');
const record = row => log.writeFile(JSON.stringify(row) + '\n');
const root = await mkdtemp(join(await realpath(tmpdir()), 'acha-optional-'));
let runtime;
try {
  await copyLocalModel(root);
  runtime = await startRuntime(root);
  const model = MODEL.name;
  const { models } = await local('/api/tags');
  const installed = models.find(m => m.name === model);
  assert.equal(installed?.digest, MODEL.digest);
  const info = await local('/api/show', { model });
  assert.ok(info.model_info?.['general.architecture']);
  await record({ split, rounds, hostname, port, version: VERSION, model, digest: installed.digest,
    weights: MODEL.manifest.layers[0].digest, details: installed.details, cloudEnabled: false,
    timeoutMs, options, think: false, schema: hash(CARD_SCHEMA), cases: hash(cases), systems: systems.map(hash) });
  for (const [id, text] of cases) {
    const { user } = await prompt(text);
    for (const [i, system] of systems.entries()) {
      const round = Number(rounds[i]);
      const start = Date.now();
      const response = await local('/api/chat', { model, stream: false, think: false, options,
        format: CARD_SCHEMA, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
      const ms = Date.now() - start;
      assert.equal(response.model, model);
      await record({ id, round, ms, userHash: hash(user), response });
      console.log(id, round, ms, response.done_reason);
    }
  }
  await record({ trace });
} finally {
  await log.close();
  await runtime?.stop();
  await rm(root, { recursive: true, force: true });
}
