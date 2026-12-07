import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-intro-landing-'));
process.env.DEMO_MODE = '0';
process.env.AI_PROVIDER = 'off';

const { buildRouter, createApp } = await import('../server.mjs');
const { visitStats } = await import('../lib/visits.mjs');

let srv, base;

before(async () => {
  const { router } = await buildRouter();
  srv = http.createServer(createApp(router));
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${srv.address().port}`;
});

after(async () => {
  await new Promise((resolve) => {
    srv.closeAllConnections();
    srv.close(resolve);
  });
});

test('GET /intro/ serves multilingual landing page with pitch video and signup/login CTAs', async () => {
  const res = await fetch(base + '/intro/');
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /\/intro\/ahcha-pitch\.mp4/);
  assert.match(body, /\/intro\/pitch-poster\.jpg/);
  assert.match(body, /data-lang="ko"/);
  assert.match(body, /data-lang="en"/);
  assert.match(body, /data-lang="ja"/);
  assert.match(body, /\/#\/signup/);
  assert.match(body, /\/#\/login/);
  assert.doesNotMatch(body, /workspace-tools\.html/);
});

test('GET /intro/ahcha-pitch.mp4 supports video/mp4 MIME and 206 byte range streaming', async () => {
  const head = await fetch(base + '/intro/ahcha-pitch.mp4', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'video/mp4');
  assert.equal(head.headers.get('accept-ranges'), 'bytes');
  const total = Number(head.headers.get('content-length'));
  assert.ok(total > 100_000);

  const partial = await fetch(base + '/intro/ahcha-pitch.mp4', {
    headers: { Range: 'bytes=0-1023' },
  });
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), `bytes 0-1023/${total}`);
  const buf = Buffer.from(await partial.arrayBuffer());
  assert.equal(buf.length, 1024);

  const invalid = await fetch(base + '/intro/ahcha-pitch.mp4', {
    headers: { Range: `bytes=${total + 10}-${total + 20}` },
  });
  assert.equal(invalid.status, 416);
});

test('anonymous root request that redirects to /intro/ does not inflate demo visit counts', async () => {
  const beforeDemo = visitStats(1).filter((v) => v.page === 'demo').reduce((a, b) => a + b.visits, 0);
  const res = await fetch(base + '/?src=guest-check', { headers: { 'x-forwarded-for': '198.51.100.77' } });
  assert.equal(res.status, 200);
  const afterDemo = visitStats(1).filter((v) => v.page === 'demo').reduce((a, b) => a + b.visits, 0);
  assert.equal(afterDemo, beforeDemo);
});
