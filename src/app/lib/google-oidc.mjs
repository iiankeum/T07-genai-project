// Fixed Google OIDC endpoints; no provider URLs or redirects come from the browser.
import { createHash, randomBytes } from 'node:crypto';
import { createRemoteJWKSet, customFetch, jwtVerify } from 'jose';
import { config, secret } from './config.mjs';
import { accountDb, emailAddress, finishGoogleLogin, googleAccountStatus, me } from './auth.mjs';
import { HttpError, readJson } from './http.mjs';
import { rateLimit, readCookie } from './security.mjs';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const KEY_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const CALLBACK = '/api/auth/google/callback';
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const MIN = 60_000;
const stateLifetime = 10 * MIN;
const grantLifetime = 5 * MIN;
const opaque = () => randomBytes(32).toString('base64url');
const hash = (value) => createHash('sha256').update(value).digest('hex');

function settings() {
  const clientId = config.googleOauthClientId;
  const clientSecret = secret('GOOGLE_OAUTH_CLIENT_SECRET');
  if (!/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId) || !clientSecret) return null;
  try {
    const url = new URL(config.publicBaseUrl);
    const secure = url.protocol === 'https:';
    const loopback = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if ((!secure && !loopback) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return { clientId, clientSecret, secure, origin: url.origin, redirectUri: url.origin + CALLBACK };
  } catch { return null; }
}

const keys = createRemoteJWKSet(new URL(KEY_URL), {
  timeoutDuration: 5000,
  [customFetch]: (url, opts) => fetch(url, { ...opts, redirect: 'error' }),
});

function privateResponse(res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
}

function requireConfigured(res) {
  privateResponse(res);
  const cfg = settings();
  if (!cfg) throw new HttpError(404, 'google_unavailable', 'Google 로그인을 사용할 수 없어요.');
  return cfg;
}

function requireOrigin(req, cfg) {
  if (req.headers.origin !== cfg.origin) throw new HttpError(403, 'bad_origin', '같은 사이트에서 로그인을 시작해 주세요.');
}

function cookieName(cfg, kind) {
  return (cfg.secure ? '__Host-' : '') + 'ahcha_google_' + kind;
}

function cookie(cfg, kind, value, maxAge) {
  return `${cookieName(cfg, kind)}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cfg.secure ? '; Secure' : ''}`;
}

function navigate(res, result, cookies = []) {
  if (cookies.length) res.setHeader('Set-Cookie', cookies);
  res.statusCode = 303;
  // Result is server-picked from the callback outcomes. No input-sourced location.
  res.setHeader('Location', `/#/login?google=${result}`);
  res.end();
}

async function exchange(cfg, code, pending) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(7000),
    body: new URLSearchParams({
      code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: cfg.redirectUri,
      code_verifier: pending.verifier, grant_type: 'authorization_code',
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('exchange_failed');
  }
  const { id_token } = await response.json();
  if (typeof id_token !== 'string' || id_token.length > 8192) throw new Error('id_token_missing');
  const { payload } = await jwtVerify(id_token, keys, {
    algorithms: ['RS256'], issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: cfg.clientId, requiredClaims: ['iss', 'aud', 'sub', 'iat', 'exp', 'nonce', 'email', 'email_verified'],
    maxTokenAge: '10 minutes', clockTolerance: '15 seconds',
  });
  if (payload.exp <= Math.floor(Date.now() / 1000) ||
      payload.nonce !== pending.nonce || payload.email_verified !== true ||
      (payload.azp !== undefined && payload.azp !== cfg.clientId) ||
      (Array.isArray(payload.aud) && (payload.aud.length !== 1 || payload.aud[0] !== cfg.clientId)) ||
      !/^[\x21-\x7e]{1,255}$/.test(payload.sub) || typeof payload.sub !== 'string') throw new Error('claim_invalid');
  const email = emailAddress(payload.email);
  const domain = email.split('@')[1];
  // A third-party email's earlier verification does not prove present ownership.
  // This matters because the app's existing recovery flow uses the mailbox.
  if (domain !== 'gmail.com' && (typeof payload.hd !== 'string' || payload.hd.toLowerCase() !== domain)) throw new Error('email_not_authoritative');
  return { subject: payload.sub, email };
}

export function register(router) {
  router.get('/api/auth/google/config', ({ res }) => {
    privateResponse(res);
    return { enabled: Boolean(settings()) };
  });
  router.post('/api/auth/google/start', ({ req, res, ip }) => {
    const cfg = requireConfigured(res);
    requireOrigin(req, cfg);
    rateLimit('google-start', ip, 12, 10 * MIN);
    if (me(req).user) throw new HttpError(409, 'google_already_signed_in', '현재 계정에서 로그아웃한 뒤 다시 시도해 주세요.');
    const state = opaque(), browser = opaque(), nonce = opaque(), verifier = opaque();
    const d = accountDb();
    d.prepare('DELETE FROM google_oauth_pending WHERE expires_at <= ?').run(Date.now());
    d.prepare('DELETE FROM google_oauth_grants WHERE expires_at <= ?').run(Date.now());
    d.prepare('INSERT INTO google_oauth_pending VALUES (?, ?, ?, ?, ?)')
      .run(hash(state), hash(browser), nonce, verifier, Date.now() + stateLifetime);
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: cfg.clientId, redirect_uri: cfg.redirectUri, response_type: 'code',
      scope: 'openid email', state, nonce, prompt: 'select_account',
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
    });
    res.setHeader('Set-Cookie', [cookie(cfg, 'flow', browser, stateLifetime / 1000), cookie(cfg, 'grant', '', 0)]);
    return { authorizationUrl: url.href };
  });

  router.get(CALLBACK, async ({ req, res, url, ip }) => {
    const cfg = requireConfigured(res);
    if (req.method !== 'GET') throw new HttpError(405, 'method_not_allowed', '허용하지 않는 방식입니다.');
    rateLimit('google-callback', ip, 24, 10 * MIN);
    const clearFlow = cookie(cfg, 'flow', '', 0);
    const states = url.searchParams.getAll('state');
    const browser = readCookie(req, cookieName(cfg, 'flow'));
    // Bad or unrelated callbacks must not invalidate a valid flow in this browser.
    if (states.length !== 1 || !TOKEN_RE.test(states[0]) || !TOKEN_RE.test(browser)) return navigate(res, 'failed');
    const d = accountDb();
    const pending = d.prepare(`DELETE FROM google_oauth_pending
      WHERE state_hash = ? AND browser_hash = ? AND expires_at > ? RETURNING nonce, verifier`)
      .get(hash(states[0]), hash(browser), Date.now());
    if (!pending) return navigate(res, 'failed');
    if (url.searchParams.has('error')) return navigate(res, 'failed', [clearFlow]);
    const codes = url.searchParams.getAll('code');
    if (codes.length !== 1 || !/^[\x21-\x7e]{1,2048}$/.test(codes[0])) return navigate(res, 'failed', [clearFlow]);
    let identity;
    try { identity = await exchange(cfg, codes[0], pending); }
    catch { return navigate(res, 'failed', [clearFlow]); }
    if (googleAccountStatus(identity.subject, identity.email, d).kind === 'conflict') return navigate(res, 'conflict', [clearFlow]);
    const grant = opaque();
    d.prepare('INSERT INTO google_oauth_grants VALUES (?, ?, ?, ?)')
      .run(hash(grant), identity.subject, identity.email, Date.now() + grantLifetime);
    // Redirect strips the provider query string. Finish via a same-origin POST
    // so the app can see an existing Strict session opened in another tab.
    return navigate(res, 'complete', [clearFlow, cookie(cfg, 'grant', grant, grantLifetime / 1000)]);
  });

  router.post('/api/auth/google/finish', async ({ req, res, ip }) => {
    const cfg = requireConfigured(res);
    requireOrigin(req, cfg);
    rateLimit('google-finish', ip, 18, 10 * MIN);
    const grant = readCookie(req, cookieName(cfg, 'grant'));
    if (!TOKEN_RE.test(grant)) throw new HttpError(400, 'google_expired', 'Google 로그인 시간이 지났어요. 다시 시작해 주세요.');
    const body = await readJson(req, 4096);
    const result = await finishGoogleLogin(req, res, hash(grant), body);
    if (result.ok) res.setHeader('Set-Cookie', [res.getHeader('Set-Cookie'), cookie(cfg, 'grant', '', 0)]);
    return result;
  });
}
