// 가짜 주문만 처리한다. 앱에 이미 설치된 맥 전용 실행기와 모델이 없으면 종료한다.
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { open, realpath, cp, copyFile, constants, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { inspect, MODEL } from '../../mac-app/setup-local-model.mjs';
import { startRuntime, VERSION } from '../../mac-app/local-runtime.mjs';
import { cardPrompt, CARD_SCHEMA } from '../lib/ai.mjs';
import { cases, additions } from './parts-fake.mjs';

const hostname = '127.0.0.1';
const port = 21435;
const source = join(homedir(), 'Library/Application Support/Ahmatda');
const options = { temperature: 0, seed: 42, num_predict: 1400, num_ctx: 4096 };
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

function post(path, payload) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname, port, path, method: 'POST', agent: false,
      headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(120000) }, res => {
      let raw = '';
      res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', part => { raw += part; });
      res.on('end', () => {
        try {
          assert.equal(res.statusCode, 200);
          const json = JSON.parse(raw);
          assert.ok(!json.remote_host && !json.remote_model);
          resolve(json);
        } catch (error) { reject(error); }
      });
    });
    req.on('error', reject);
    req.end(JSON.stringify(payload));
  });
}

// Ollama가 실행 중 매니페스트를 갱신할 수 있다. 원본을 보존하고 핀으로 고정한 파일만 복제·검증한다.
async function copyLocalModel(root) {
  const runtime = 'runtime/ollama-v' + VERSION;
  await cp(join(source, runtime), join(root, runtime), {
    recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE,
  });
  const model = 'models/ollama';
  const blobs = join(model, 'blobs');
  await mkdir(join(root, blobs), { recursive: true });
  for (const layer of [MODEL.manifest.config, ...MODEL.manifest.layers]) {
    const path = join(blobs, layer.digest.replace(':', '-'));
    await copyFile(join(source, path), join(root, path), constants.COPYFILE_FICLONE);
  }
  const dir = join(root, model, 'manifests/registry.ollama.ai/library/qwen3');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, '4b'), JSON.stringify(MODEL.manifest));
  const status = await inspect(root);
  assert.ok(status.runtimeVerified && status.modelVerified);
}
const file = await open(process.argv[2] || 'parts-fake.jsonl', 'wx');
const root = await mkdtemp(join(await realpath(tmpdir()), 'acha-parts-'));
let runtime;
try {
  await copyLocalModel(root);
  runtime = await startRuntime(root, { port });
  const model = MODEL.name;
  const info = await post('/api/show', { model });
  assert.ok(info.model_info?.['general.architecture']);
  const config = { hostname, port, version: VERSION, model, digest: MODEL.digest, details: info.details,
    cloudEnabled: false, options, think: false, schema: hash(CARD_SCHEMA), inputs: hash(cases),
    prompts: additions.map(extra => hash([cardPrompt({ transcript: '가짜' }).system, extra])) };
  console.log(config);
  await file.writeFile(JSON.stringify(config) + '\n');
  for (const [id, transcript] of cases) {
    const { system, user } = cardPrompt({ transcript });
    for (const [round, extra] of additions.entries()) {
      const start = Date.now();
      const response = await post('/api/chat', { model, stream: false, think: false, options,
        format: CARD_SCHEMA, messages: [
          { role: 'system', content: extra ? system + '\n' + extra : system }, { role: 'user', content: user },
        ] });
      const ms = Date.now() - start;
      await file.writeFile(JSON.stringify({ id, round, ms, response }) + '\n');
      console.log(id, round, ms, response.done_reason, response.prompt_eval_count, response.eval_count);
    }
  }
} finally {
  await file.close();
  await runtime?.stop();
  await rm(root, { recursive: true, force: true });
}
