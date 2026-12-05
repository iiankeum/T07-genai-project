import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

const APP = '123456-test.apps.googleusercontent.com';
const FAKE_SECRET = 'test-only-not-a-credential';
const issuer = 'https://accounts.google.com';
const httpFetch = globalThis.fetch;
const codes = new Map();
const server = http.createServer();
const { privateKey, publicKey } = await generateKeyPair('RS256', { extractable: true });
const wrongKey = (await generateKeyPair('RS256')).privateKey;
const jwk = { ...await exportJWK(publicKey), kid: 'test-key', alg: 'RS256', use: 'sig' };
let base, db, exchangeCount = 0, sequence = 0;
before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  Object.assign(process.env, { DATA_DIR: mkdtempSync(path.join(os.tmpdir(), 'acha-google-auth-')),
    GOOGLE_OAUTH_CLIENT_ID: APP, GOOGLE_OAUTH_CLIENT_SECRET: FAKE_SECRET, PUBLIC_BASE_URL: base, DEMO_MODE: '0', AI_PROVIDER: 'off' });
  const { buildRouter, createApp } = await import('../server.mjs');
  const { accountDb } = await import('../lib/auth.mjs');
  db = accountDb();
  server.on('request', createApp((await buildRouter()).router));
  globalThis.fetch = async (url, options) => {
    const target = String(url);
    if (target === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] });
    if (target !== 'https://oauth2.googleapis.com/token') throw new Error('unexpected external request');
    exchangeCount++;
    const { body } = options;
    const data = codes.get(body.get('code'));
    if (!data) return Response.json({ error: 'invalid_grant' }, { status: 400 });
    codes.delete(body.get('code'));
    assert.equal(options.redirect, 'error');
    assert.equal(body.get('client_id'), APP);
    assert.equal(body.get('client_secret'), FAKE_SECRET);
    assert.equal(body.get('grant_type'), 'authorization_code');
    assert.equal(body.get('redirect_uri'), base + '/api/auth/google/callback');
    assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'), data.query.get('code_challenge'));
    const now = Math.floor(Date.now() / 1000);
    const id_token = await new SignJWT({ iss: issuer, aud: APP, sub: 'fixed-subject-1', iat: now, exp: now + 300,
      nonce: data.query.get('nonce'), email: 'google-fixture@gmail.com', email_verified: true, ...data.overrides })
      .setProtectedHeader({ alg: 'RS256', kid: jwk.kid }).sign(data.badSignature ? wrongKey : privateKey);
    return Response.json({ id_token });
  };
});
after(async () => {
  globalThis.fetch = httpFetch;
  await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
});
function request(url, { method = 'GET', origin, cookie, body } = {}) {
  const headers = { 'x-forwarded-for': '198.51.100.' + (++sequence) };
  if (origin) headers.Origin = origin;
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return httpFetch(base + url, { method, headers, redirect: 'manual', body: body === undefined ? undefined : JSON.stringify(body) });
}
const auth = (name, spec) => request('/api/auth/google/' + name, spec);
const post = (name, body, cookie, origin = base) => auth(name, { method: 'POST', origin, body, cookie });
const cookieEntry = (res, name) => res.headers.getSetCookie().find(x => x.startsWith(name + '='));
async function start() {
  const res = await post('start', { returnTo: 'https://outside.example' });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const href = new URL((await res.json()).authorizationUrl);
  assert.equal(href.origin, issuer);
  assert.equal(href.searchParams.get('redirect_uri'), base + '/api/auth/google/callback');
  assert.equal(href.searchParams.get('scope'), 'openid email');
  assert.equal(href.searchParams.get('code_challenge_method'), 'S256');
  const flow = cookieEntry(res, 'ahcha_google_flow');
  assert.match(flow, /HttpOnly; SameSite=Lax; Max-Age=600/);
  return { query: href.searchParams, cookie: flow.split(';')[0] };
}
async function callback(flow, overrides = {}, { cookie = flow.cookie, badSignature, extra = '', method } = {}) {
  const code = 'fixture-code-' + (++sequence);
  codes.set(code, { query: flow.query, overrides, badSignature });
  return auth('callback?state=' + flow.query.get('state') + '&code=' + code + extra, { cookie, method });
}
const pathResult = (res, result) => {
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/#/login?google=' + result);
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer');
};
const grant = res => cookieEntry(res, 'ahcha_google_grant').split(';')[0];
const consent = { name: '격리 테스트', agreeTerms: true, agreePrivacy: true };

test('unconfigured mode is disabled without reading/writing the account DB', () => {
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', `
    const {buildRouter} = await import('./server.mjs');
    const {router}=await buildRouter(); const res={setHeader(){}};
    const get=(method,path)=>router.match(method,'/api/auth/google/'+path).route.handler;
    console.log(get('GET','config')({res}).enabled);
    try { get('POST','start')({res}); } catch(e) { console.log(e.status, e.code); }
  `], { cwd: path.resolve(import.meta.dirname, '..'),
    env: { PATH: process.env.PATH, HOME: process.env.HOME, AI_PROVIDER: 'off', GOOGLE_OAUTH_CLIENT_ID: APP } });
  assert.equal(String(out), 'false\n404 google_unavailable\n');
});

test('same-origin start, browser binding, strict callback method, expiry and one-time state', async () => {
  assert.deepEqual(await (await auth('config')).json(), { enabled: true });
  assert.equal((await post('start', {}, undefined, 'https://outsider.example')).status, 403);
  assert.equal((await auth('start', { method: 'POST', body: {} })).status, 403);
  const a = await start();
  const b = await start();
  const before = exchangeCount;
  pathResult(await callback(a, {}, { cookie: b.cookie }), 'failed');
  pathResult(await callback(a, {}, { extra: '&state=duplicate' }), 'failed');
  assert.equal((await callback(a, {}, { method: 'HEAD' })).status, 405);
  assert.equal(exchangeCount, before);
  const good = await callback(a);
  pathResult(good, 'complete');
  pathResult(await callback(a), 'failed');
  const expired = await start();
  db.prepare('UPDATE google_oauth_pending SET expires_at=0').run();
  pathResult(await callback(expired), 'failed');
  assert.equal(exchangeCount, before + 1);
});

test('signed ID token pins RS256, issuer, audience, expiry, nonce, verified and authoritative email', async () => {
  const mutations = [
    [{ iss: 'https://imposter.invalid' }], [{ aud: 'unrelated' }],
    [{ exp: 1 }], [{ nonce: 'wrong' }], [{ email_verified: false }],
    [{ email: 'foo@example.test' }], [{ email: 'foo@example.test', hd: 'other.test' }],
    [{ azp: 'outsider' }], [{ aud: [APP, 'outsider'] }], [{}, { badSignature: true }],
  ];
  for (const [patch, options] of mutations) {
    const a = await start();
    const response = await callback(a, patch, options);
    pathResult(response, 'failed');
    assert.equal(cookieEntry(response, 'ahcha_google_grant'), undefined);
  }
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, 0);
});

test('callback → explicit terms → app session → workspace → return login; one-use grant and preserve old sessions', async () => {
  const response = await callback(await start());
  pathResult(response, 'complete');
  assert.equal(cookieEntry(response, 'ahmatda_session'), undefined);
  const g = grant(response);
  assert.equal((await post('finish', {}, g, 'https://outsider.example')).status, 403);
  assert.deepEqual(await (await post('finish', {}, g)).json(), { needsConsent: true });
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n, 0);
  const created = await post('finish', consent, g);
  assert.deepEqual(await created.json(), { ok: true, workspaceId: null });
  assert.match(cookieEntry(created, 'ahmatda_session'), /HttpOnly; SameSite=Strict/);
  assert.match(cookieEntry(created, 'ahcha_google_grant'), /Max-Age=0/);
  assert.equal((await post('finish', consent, g)).status, 400);
  const oldSession = cookieEntry(created, 'ahmatda_session').split(';')[0];
  let me = await request('/api/auth/me', { cookie: oldSession });
  assert.equal((await me.json()).user.email, 'google-fixture@gmail.com');
  const workspace = await request('/api/auth/workspaces', { method: 'POST', body: { name: '테스트 워크스페이스' }, cookie: oldSession });
  assert.equal(workspace.status, 200);
  const workspaceId = (await workspace.json()).access.workspace.id;
  const secondGrant = grant(await callback(await start()));
  const bad = await post('finish', {}, secondGrant + '; ' + oldSession);
  assert.equal(bad.status, 409);
  const loggedIn = await post('finish', {}, secondGrant);
  assert.deepEqual(await loggedIn.json(), { ok: true, workspaceId });
  me = await request('/api/auth/me', { cookie: oldSession });
  assert.equal((await me.json()).access.workspace.id, workspaceId);
});

test('same email never links, different email never updates a linked subject, expired grant registers no user', async () => {
  const users = db.prepare('SELECT id, email, name, password_hash, verified_at, consent_at FROM users').all();
  pathResult(await callback(await start(), { sub: 'different-subject' }), 'conflict');
  pathResult(await callback(await start(), { email: 'changed@gmail.com' }), 'conflict');
  db.prepare(`INSERT INTO users(id,email,name,password_hash,verified_at,terms_version,consent_at,created_at)
    VALUES ('local-user','local-existing@gmail.com','original','original-hash','verified','original','agreed','created')`).run();
  pathResult(await callback(await start(), { email: 'local-existing@gmail.com', sub: 'new-subject' }), 'conflict');
  assert.equal(db.prepare('SELECT password_hash FROM users WHERE id=?').get('local-user').password_hash, 'original-hash');
  assert.deepEqual(db.prepare("SELECT id, email, name, password_hash, verified_at, consent_at FROM users WHERE id <> 'local-user'").all(), users);
  const response = await callback(await start(), { email: 'hosted@example.test', hd: 'example.test', sub: 'hosted' });
  pathResult(response, 'complete');
  db.prepare('UPDATE google_oauth_grants SET expires_at=0').run();
  assert.equal((await post('finish', consent, grant(response))).status, 400);
  assert.equal(db.prepare('SELECT count(*) AS n FROM google_identities').get().n, 1);
});
