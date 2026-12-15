import assert from 'node:assert/strict';
import { cp, copyFile, constants, mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { inspect, MODEL } from '../../../../src/mac-app/setup-local-model.mjs';
import { VERSION } from '../../../../src/mac-app/local-runtime.mjs';

const source = join(homedir(), 'Library/Application Support/Ahmatda');

// Ollama가 실행 중 매니페스트를 갱신할 수 있다. 원본을 보존하고 핀으로 고정한 파일만 복제·검증한다.
export async function copyLocalModel(root) {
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
