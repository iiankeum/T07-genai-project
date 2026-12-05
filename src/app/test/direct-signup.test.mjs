import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-direct-signup-'));
delete process.env.AUTH_MAIL_MODE;
delete process.env.DIRECT_SIGNUP;
process.env.DEMO_MODE = '1';
process.env.AI_PROVIDER = 'off';

const { buildRouter, createApp } = await import('../server.mjs');
const { accountDb } = await import('../lib/auth.mjs');

const PASSWORD = 'shopPassword123';
const consent = { agreeTerms: true, agreePrivacy: true };
let srv, base;
let ips = 10;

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

async function request(url, { method = 'GET', cookie, body } = {}) {
  const headers = { 'x-forwarded-for': `198.51.100.${ips++}` };
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

const readCookie = (res) => res.headers.get('set-cookie')?.split(';')[0];

test('/api/meta advertises directSignupAvailable and signupAvailable when mail is not configured', async () => {
  const res = await request('/api/meta');
  assert.equal(res.status, 200);
  const meta = await res.json();
  assert.equal(meta.accountMailAvailable, false);
  assert.equal(meta.directSignupAvailable, true);
  assert.equal(meta.signupAvailable, true);
});

test('direct signup validates consent/password, verifies immediately, sets HttpOnly cookie, and creates clean workspace', async () => {
  const noConsent = await request('/api/auth/signup', {
    method: 'POST',
    body: { email: 'owner@shop.test', name: '김사장', password: PASSWORD },
  });
  assert.equal(noConsent.status, 400);
  assert.equal((await noConsent.json()).error, 'consent_required');

  const weakPw = await request('/api/auth/signup', {
    method: 'POST',
    body: { email: 'owner@shop.test', name: '김사장', password: 'onlyletters', ...consent },
  });
  assert.equal(weakPw.status, 400);
  assert.equal((await weakPw.json()).error, 'bad_password');

  const created = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      email: 'owner@shop.test',
      name: '김사장',
      password: PASSWORD,
      workspaceName: '성수부품상사',
      ...consent,
    },
  });
  assert.equal(created.status, 200);
  const payload = await created.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.direct, true);
  assert.equal(payload.loggedIn, true);
  assert.match(payload.workspaceId, /^ws_/);
  assert.match(created.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);

  const cookie = readCookie(created);
  const dbUser = accountDb().prepare('SELECT password_hash, verified_at, email_verified FROM users WHERE email = ?').get('owner@shop.test');
  assert.match(dbUser.password_hash, /^scrypt:/);
  assert.ok(dbUser.verified_at);
  assert.equal(dbUser.email_verified, 0);

  // Immediately inside private workspace with 0 fake calls
  const callsRes = await request('/api/calls', { cookie });
  assert.equal(callsRes.status, 200);
  const calls = await callsRes.json();
  assert.equal(calls.total, 0);

  // Duplicate email is cleanly rejected with 409
  const duplicate = await request('/api/auth/signup', {
    method: 'POST',
    body: { email: 'owner@shop.test', name: '다른사람', password: PASSWORD, ...consent },
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error, 'email_exists');

  // Regular login works with the registered password
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'owner@shop.test', password: PASSWORD },
  });
  assert.equal(loginRes.status, 200);
  assert.equal((await loginRes.json()).workspaceId, payload.workspaceId);
});

test('direct signup without workspaceName logs user in and allows workspace creation via /api/auth/workspaces', async () => {
  const created = await request('/api/auth/signup', {
    method: 'POST',
    body: { email: 'staff@shop.test', name: '이직원', password: PASSWORD, ...consent },
  });
  assert.equal(created.status, 200);
  const body = await created.json();
  assert.equal(body.loggedIn, true);
  assert.equal(body.workspaceId, null);
  const cookie = readCookie(created);

  const wsRes = await request('/api/auth/workspaces', {
    method: 'POST',
    cookie,
    body: { name: '강남모터스' },
  });
  assert.equal(wsRes.status, 200);
  const wsBody = await wsRes.json();
  assert.equal(wsBody.access.workspace.name, '강남모터스');
});

test('direct signup never grants LEGACY_WORKSPACE_OWNER_EMAIL admin access', async () => {
  process.env.LEGACY_WORKSPACE_OWNER_EMAIL = 'legacy-target@shop.test';
  try {
    const res = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'legacy-target@shop.test', name: '임의가입자', password: PASSWORD, ...consent },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.workspaceId, null);
    const cookie = readCookie(res);
    const meRes = await request('/api/auth/me', { cookie });
    const me = await meRes.json();
    assert.equal(me.workspaces.length, 0);
  } finally {
    delete process.env.LEGACY_WORKSPACE_OWNER_EMAIL;
  }
});

test('DIRECT_SIGNUP=0 disables direct signup when mail is unavailable', async () => {
  process.env.DIRECT_SIGNUP = '0';
  try {
    const meta = await (await request('/api/meta')).json();
    assert.equal(meta.directSignupAvailable, false);
    assert.equal(meta.signupAvailable, false);
    const res = await request('/api/auth/signup', {
      method: 'POST',
      body: { email: 'blocked@shop.test', name: '차단', password: PASSWORD, ...consent },
    });
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error, 'mail_unavailable');
  } finally {
    delete process.env.DIRECT_SIGNUP;
  }
});
