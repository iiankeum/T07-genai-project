import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-prod-mode-'));
process.env.NODE_ENV = 'production';
delete process.env.DEMO_MODE;
delete process.env.AUTH_MAIL_MODE;
delete process.env.DIRECT_SIGNUP;
process.env.AI_PROVIDER = 'off';

const { buildRouter, createApp } = await import('../server.mjs');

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

test('NODE_ENV=production disables fake demo workspace by default while keeping direct signup active', async () => {
  const metaRes = await fetch(base + '/api/meta');
  assert.equal(metaRes.status, 200);
  const meta = await metaRes.json();
  assert.equal(meta.access, null);
  assert.equal(meta.demo, false);
  assert.equal(meta.demoAvailable, false);
  assert.equal(meta.directSignupAvailable, true);
  assert.equal(meta.signupAvailable, true);
  assert.equal(meta.fakeDataNotice, null);

  // Unauthenticated access to calls is blocked (no fake demo fallback)
  const unauthCalls = await fetch(base + '/api/calls');
  assert.equal(unauthCalls.status, 401);

  // Direct email signup immediately creates a clean private workspace
  const signupRes = await fetch(base + '/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.77' },
    body: JSON.stringify({
      name: '실서비스사장님',
      email: 'real-owner@shop.test',
      password: 'realPassword123',
      workspaceName: '실제부품상사',
      agreeTerms: true,
      agreePrivacy: true,
    }),
  });
  assert.equal(signupRes.status, 200);
  const signup = await signupRes.json();
  assert.equal(signup.ok, true);
  assert.equal(signup.direct, true);
  assert.equal(signup.loggedIn, true);
  assert.match(signup.workspaceId, /^ws_/);

  const cookie = signupRes.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie);
  const callsRes = await fetch(base + '/api/calls', { headers: { Cookie: cookie } });
  assert.equal(callsRes.status, 200);
  const calls = await callsRes.json();
  assert.equal(calls.total, 0);
});
