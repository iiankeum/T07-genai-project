// 가짜 추가 개발 사례 전용. 기존 홀드아웃이나 프롬프트 비교에는 합산하지 않는다.
import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm, open } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import http from 'node:http';
import { subscribe } from 'node:diagnostics_channel';
import { MODEL } from '../../mac-app/setup-local-model.mjs';
import { startRuntime, PORT, VERSION } from '../../mac-app/local-runtime.mjs';
import { copyLocalModel } from './parts-local-model.mjs';

const cases = [
  ['P1', '투싼 오일필터 2개, 아니 4개로 정정합니다. 4개 보내주세요.', '오일필터 4개'],
  ['P2', '모닝 와이퍼 재고 있나요? 재고만 문의합니다. 주문하지 않을게요.', '재고·단가 문의, 주문 품목 없음'],
  ['P3', '쏘나타 왼쪽 미러 1개와 오른쪽 헤드램프 2개 보내주세요.', '왼쪽 미러 1개, 오른쪽 헤드램프 2개'],
  ['P4', '레이 범퍼 1개 주문할게요. 재고 있으면 오늘 오후, 없으면 내일 오전에 주세요. 재고는 아직 몰라요.', '양쪽 조건 보존 또는 납기 미정'],
];
assert.ok(process.argv.includes('--run-real-local-model'));
const log = await open(process.argv[2], 'wx');
const record = row => log.writeFile(JSON.stringify(row) + '\n');
const root = await mkdtemp(join(await realpath(tmpdir()), 'acha-product-'));
const hostname = '127.0.0.1';
const requests = [];
let runtime;
try {
  await copyLocalModel(root);
  runtime = await startRuntime(root);
  Object.assign(process.env, {
    DATA_DIR: join(root, 'fake-db'), AI_PROVIDER: 'ollama', OLLAMA_MODEL: MODEL.name,
    AHMATDA_OLLAMA_PORT: String(PORT), ALLOW_PAID_AI: '0', DEMO_MODE: '0',
    ANTHROPIC_API_KEY: '', NVIDIA_API_KEY: '',
  });
  const { config } = await import('../lib/config.mjs');
  const { processLive } = await import('../lib/pipeline.mjs');
  const { getCardRow, cardView } = await import('../lib/repo.mjs');
  assert.equal(config.ollamaPort, PORT);
  assert.equal(config.aiProvider, 'ollama');
  assert.equal(config.allowPaidAi, false);

  const tags = await new Promise((resolve, reject) => {
    http.get({ hostname, port: PORT, path: '/api/tags', agent: false }, res => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve(body));
    }).on('error', reject);
  });
  const model = JSON.parse(tags).models.find(entry => entry.name === MODEL.name);
  assert.ok(model?.digest && !model.remote_host && !model.remote_model);
  assert.equal(model.digest, MODEL.digest);
  await record({ hostname, port: config.ollamaPort, runtime: VERSION, provider: config.aiProvider,
    paid: config.allowPaidAi, cloudEnabled: false, manifest: MODEL.digest, weights: MODEL.manifest.layers[0].digest,
    tags: { name: model.name, digest: model.digest, size: model.size, details: model.details } });

  // 앱 어댑터가 실제 사용한 주소와 응답을 기록한다. 다른 주소·웹 요청은 실패 처리한다.
  let response, blocked = 0;
  globalThis.fetch = () => { blocked++; throw Error('unexpected fetch'); };
  subscribe('http.client.request.start', ({ request }) => {
    const host = request.getHeader('host');
    const path = request.path;
    if (host !== hostname + ':' + PORT || !['/api/chat', '/api/show'].includes(path)) {
      blocked++;
      request.destroy(Error('unexpected destination'));
      return;
    }
    requests.push({ method: request.method, host, path });
    if (path === '/api/chat') request.once('response', res => {
      // data 이벤트를 구독하면 어댑터의 비동기 읽기보다 먼저 본문을 소비한다.
      // 스트림을 읽지 않고 원래 push 호출에 전달되는 바이트만 기록한다.
      const chunks = [];
      const push = res.push;
      res.push = function (chunk, encoding) {
        if (chunk) chunks.push(Buffer.from(chunk));
        return push.call(this, chunk, encoding);
      };
      res.once('end', () => { response = JSON.parse(Buffer.concat(chunks).toString('utf8')); });
    });
  });
  for (const [id, text, expected] of [['smoke'], ...cases]) {
    const start = Date.now();
    const before = requests.length;
    response = undefined;
    let saved, error;
    if (id === 'smoke') {
      try { await import('../../mac-app/tests/real-local-model.mjs'); }
      catch (e) { error = e.code || e.name; }
    } else {
      const call = await processLive({ text });
      const { callType, customer, carModel, items, due, note, askBack, aiModel, aiError } = cardView(getCardRow(call));
      saved = { callType, customer, carModel, items: items.map(({ part, qty, side }) => ({ part, qty, side })),
        due, note, askBack, aiModel, aiError };
    }
    const trace = requests.slice(before);
    await record({ id, text, expected, ms: Date.now() - start, trace, response, saved, error });
    assert.deepEqual(trace.map(r => r.path), ['/api/show', '/api/chat']);
    assert.equal(response.model, MODEL.name);
    assert.ok(!error && !saved?.aiError, '실제 어댑터 오류 ' + id);
    console.log(id, saved || 'ok');
  }
  await record({ appRequests: requests.length, blocked, nonLocal: requests.filter(r => r.host !== hostname + ':' + PORT).length });
  assert.equal(blocked, 0);
} finally {
  await log.close();
  await runtime?.stop();
  await rm(root, { recursive: true, force: true });
}
