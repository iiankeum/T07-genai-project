// Local app + two synthetic signed Google responses. Never contacts Google.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

const provider = 'https://accounts.google.com';
const clientId = '123456-browser.apps.googleusercontent.com';
const codeBook = new Map();
const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true });
const jwk = { ...await exportJWK(publicKey), kid: 'fixture-key', alg: 'RS256', use: 'sig' };
const server = http.createServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
Object.assign(process.env, { DEMO_MODE: '0', AI_PROVIDER: 'off', PUBLIC_BASE_URL: origin,
  DATA_DIR: mkdtempSync(path.join(tmpdir(), 'acha-google-browser-')),
  GOOGLE_OAUTH_CLIENT_ID: clientId, GOOGLE_OAUTH_CLIENT_SECRET: 'fixture-only' });
const { buildRouter, createApp } = await import('../server.mjs');
const { accountDb } = await import('../lib/auth.mjs');
server.on('request', createApp((await buildRouter()).router));
const nativeFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  if (String(url) === 'https://www.googleapis.com/oauth2/v3/certs') return Response.json({ keys: [jwk] });
  if (String(url) !== 'https://oauth2.googleapis.com/token') throw new Error('unexpected network path');
  const q = codeBook.get(opts.body.get('code'));
  if (!q) return Response.json({ error: 'fixture_only' }, { status: 400 });
  const audience = opts.body.get('client_id');
  assert.equal(audience, clientId);
  assert.equal(opts.body.get('redirect_uri'), origin + '/api/auth/google/callback');
  const id_token = await new SignJWT({ nonce: q.get('nonce'), email: 'acha-browser-fixture@gmail.com', email_verified: true })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setSubject('browser-fixture-user').setIssuer(provider).setAudience(audience).setExpirationTime('5m').setIssuedAt().sign(privateKey);
  return Response.json({ id_token });
};

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const unexpected = [], errors = [];
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.origin === provider && url.pathname === '/o/oauth2/v2/auth') {
        const code = 'local-signed-fixture-' + width;
        codeBook.set(code, url.searchParams);
        const callback = new URL(url.searchParams.get('redirect_uri'));
        assert.equal(callback.origin, origin);
        callback.search = new URLSearchParams({ state: url.searchParams.get('state'), code });
        return route.fulfill({ status: 302, headers: { Location: callback.href } });
      }
      unexpected.push(url.origin);
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(origin + '/#/login');
    const button = page.getByRole('button', { name: 'Google로 계속하기' });
    await button.click();
    if (width === 1440) {
      await page.getByRole('button', { name: '동의하고 계정 만들기' }).waitFor();
      assert.equal(accountDb().prepare('SELECT COUNT(*) AS count FROM users').get().count, 0);
      await page.getByLabel('이름', { exact: true }).fill('브라우저 검증');
      await page.locator('input[type=checkbox][name=agreeTerms]').check();
      await page.locator('input[type=checkbox][name=agreePrivacy]').check();
      await page.getByRole('button', { name: '동의하고 계정 만들기' }).click();
    }
    await page.waitForURL(origin + '/#/workspaces');
    await page.getByRole('heading', { level: 1, name: '워크스페이스', exact: true }).waitFor();
    const session = (await context.cookies()).find(x => x.name === 'ahmatda_session');
    assert.equal(session?.httpOnly, true);
    assert.equal(session?.sameSite, 'Strict');
    const me = await context.request.get(origin + '/api/auth/me');
    assert.equal((await me.json()).user.email, 'acha-browser-fixture@gmail.com');
    await context.close();
    console.log(width + 'px: login UI → synthetic provider redirect → ' + (width === 1440 ? 'consent → ' : 'returning user → ') + 'valid app session');
  }
  assert.equal(accountDb().prepare('SELECT COUNT(*) AS count FROM users').get().count, 1);
  assert.deepEqual(unexpected, []);
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  globalThis.fetch = nativeFetch;
  await new Promise(resolve => { server.closeAllConnections(); server.close(resolve); });
}
