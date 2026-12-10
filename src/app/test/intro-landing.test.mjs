import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-intro-landing-'));
process.env.DEMO_MODE = '0';
process.env.AI_PROVIDER = 'off';
process.env.ADMIN_PASSCODE = 'intro-waitlist-admin-pass';

const { buildRouter, createApp } = await import('../server.mjs');
const { visitStats } = await import('../lib/visits.mjs');
const { globalDb } = await import('../lib/db.mjs');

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

test('GET /intro/ serves multilingual landing page with Ahcha Lite downloads (.exe/.dmg), waitlist form, and pitch video', async () => {
  const res = await fetch(base + '/intro/');
  assert.equal(res.status, 200);
  const body = await res.text();
  assert.match(body, /\/intro\/ahcha-pitch\.mp4/);
  assert.match(body, /\/intro\/pitch-poster\.jpg/);
  assert.match(body, /AchaLite-Setup-0\.2\.1\.exe/);
  assert.match(body, /AchaLocal-0\.2\.1-macOS-arm64\.dmg/);
  assert.match(body, /AchaLocal-Setup-0\.2\.1\.exe/);
  assert.match(body, /<form[^>]+method="post"[^>]+action="\/api\/waitlist"[^>]+data-waitlist-form/);
  assert.doesNotMatch(body, /data-waitlist-form[^>]+novalidate/);
  assert.match(body, /type="submit"[^>]+disabled/);
  assert.match(body, /data-lang="ko"/);
  assert.match(body, /data-lang="en"/);
  assert.match(body, /data-lang="ja"/);
  assert.match(body, /href="\/login"/);
  assert.doesNotMatch(body, /href="\/signup"/);
  assert.doesNotMatch(body, /workspace-tools\.html/);
});

test('POST /api/waitlist stores in SQLite waitlist table, rejects malformed domains, isolates quota from /api/trial, and prevents capacity enumeration', async () => {
  const post = (payload, ip = '198.51.100.88') => fetch(base + '/api/waitlist', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(payload),
  });

  const noConsent = await post({ email: 'wait1@shop.test', consent: false });
  assert.equal(noConsent.status, 400);

  for (const bad of ['010-1234-5678', 'owner@shop..com', 'a@-shop.com', 'a@shop-.com', 'owner@localhost', '.lead@shop.com']) {
    const res = await post({ email: bad, consent: true });
    assert.equal(res.status, 400, `expected 400 for malformed email: ${bad}`);
  }

  const ok = await post({ email: 'WaitUser@Shop.Test', consent: true, lang: 'ko', source: 'hero' });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true });

  // Case-insensitive duplicate returns the same 200 without adding a second row.
  const dup = await post({ email: 'waituser@shop.test', consent: true, lang: 'en', source: 'footer' });
  assert.equal(dup.status, 200);
  assert.deepEqual(await dup.json(), { ok: true });

  // Honeypot returns 200 without storing.
  const bot = await post({ email: 'bot@spam.test', consent: true, website: 'https://spam.invalid' });
  assert.equal(bot.status, 200);

  // Valid Punycode IDN TLDs (including hyphenated IANA TLDs like xn--vermgensberater-ctb) must be accepted.
  const idnOk = await post({ email: 'idn@example.xn--3e0b707e', consent: true, lang: 'ko', source: 'hero' }, '198.51.100.89');
  assert.equal(idnOk.status, 200);
  const hyphenIdnOk = await post({ email: 'de@example.xn--vermgensberater-ctb', consent: true, lang: 'en', source: 'footer' }, '198.51.100.89');
  assert.equal(hyphenIdnOk.status, 200);

  const rows = globalDb().prepare('SELECT id, email, lang, source FROM waitlist ORDER BY email ASC').all();
  assert.equal(rows.length, 3);
  assert.equal(rows[0].email, 'de@example.xn--vermgensberater-ctb');
  assert.equal(rows[1].email, 'idn@example.xn--3e0b707e');
  assert.equal(rows[2].email, 'waituser@shop.test');
  assert.equal(rows[2].lang, 'ko');
  assert.equal(rows[2].source, 'hero');

  // Exhaust waitlist rate limit (5/hr) on a dedicated IP and confirm /api/trial is unaffected.
  const sharedIp = '198.51.100.91';
  for (let i = 0; i < 5; i += 1) {
    const r = await post({ email: `quota${i}@shop.test`, consent: true }, sharedIp);
    assert.equal(r.status, 200);
  }
  const rateBlocked = await post({ email: 'quota-over@shop.test', consent: true }, sharedIp);
  assert.equal(rateBlocked.status, 429);
  const trialStillOk = await fetch(base + '/api/trial', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': sharedIp },
    body: JSON.stringify({ name: '홍길동', contact: 'pilot@shop.test', consent: true }),
  });
  assert.equal(trialStillOk.status, 200);

  // Admin waitlist CRUD + auth guard.
  const unauthAdmin = await fetch(base + '/api/admin/waitlist');
  assert.equal(unauthAdmin.status, 401);
  const loginRes = await fetch(base + '/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '198.51.100.92' },
    body: JSON.stringify({ passcode: 'intro-waitlist-admin-pass' }),
  });
  assert.equal(loginRes.status, 200);
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];

  const listRes = await fetch(base + '/api/admin/waitlist', { headers: { cookie } });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.total, 8);
  const targetId = listData.waitlist.find((w) => w.email === 'waituser@shop.test')?.id;
  assert.ok(targetId);

  // Admin email search and pagination find records directly from full DB.
  const searchRes = await fetch(base + '/api/admin/waitlist?q=xn--3e0b707e&limit=10&offset=0', { headers: { cookie } });
  assert.equal(searchRes.status, 200);
  const searchData = await searchRes.json();
  assert.equal(searchData.filteredTotal, 1);
  assert.equal(searchData.waitlist[0].email, 'idn@example.xn--3e0b707e');

  const patchRes = await fetch(base + '/api/admin/waitlist/' + targetId, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', cookie },
    body: JSON.stringify({ processed: true }),
  });
  assert.equal(patchRes.status, 200);
  assert.equal((await patchRes.json()).processed, true);

  const statsRes = await fetch(base + '/api/admin/stats', { headers: { cookie } });
  assert.equal(statsRes.status, 200);
  assert.equal((await statsRes.json()).waitlist, 8);

  const delRes = await fetch(base + '/api/admin/waitlist/' + targetId, { method: 'DELETE', headers: { cookie } });
  assert.equal(delRes.status, 200);

  // Capacity anti-enumeration + full-table counts beyond 1,000 rows + bulk purge.
  const d = globalDb();
  d.exec('BEGIN');
  const ins = d.prepare('INSERT OR IGNORE INTO waitlist(id, email, lang, source, consent_at, ip_hash, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)');
  const now = new Date().toISOString();
  for (let i = 0; i < 5000; i += 1) {
    ins.run(`cap_${i}`, `cap${i}@example.test`, i === 0 ? 'ja' : 'ko', 'seed', now, 'hash', now);
  }
  d.exec('COMMIT');
  try {
    const capExisting = await post({ email: 'cap0@example.test', consent: true }, '198.51.100.93');
    const capNew = await post({ email: 'brandnew@example.test', consent: true }, '198.51.100.94');
    assert.equal(capExisting.status, 503);
    assert.equal(capNew.status, 503);
    assert.deepEqual(await capExisting.json(), await capNew.json());

    // Full-table counts include older rows beyond LIMIT 1000 and search finds oldest entry.
    const pagedRes = await fetch(base + '/api/admin/waitlist?q=cap0@example.test&limit=10&offset=0', { headers: { cookie } });
    assert.equal(pagedRes.status, 200);
    const pagedData = await pagedRes.json();
    assert.equal(pagedData.counts.byLang.ja, 1);
    assert.equal(pagedData.waitlist.some((w) => w.email === 'cap0@example.test'), true);
  } finally {
    const badPurge = await fetch(base + '/api/admin/waitlist/purge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({ confirm: 'wrong' }),
    });
    assert.equal(badPurge.status, 400);
    const okPurge = await fetch(base + '/api/admin/waitlist/purge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({ confirm: '전체파기' }),
    });
    assert.equal(okPurge.status, 200);
    assert.equal(d.prepare('SELECT COUNT(*) AS n FROM waitlist').get().n, 0);
  }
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

test('anonymous root request on live host serves main landing directly at / without redirect or demo inflation', async () => {
  const sumPage = (page) => visitStats(1).filter((v) => v.page === page).reduce((a, b) => a + b.count, 0);
  const beforeDemo = sumPage('demo');
  const beforeIntro = sumPage('intro');
  const res = await new Promise((resolve, reject) => {
    const req = http.request(base + '/?src=root-main-check', {
      headers: { host: 't07.3-39-67-126.sslip.io', 'x-forwarded-for': '198.51.100.77' },
    }, (r) => {
      let body = '';
      r.on('data', (d) => { body += d; });
      r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(res.status, 200);
  assert.match(res.body, /\/intro\/ahcha-pitch\.mp4/);
  assert.match(res.headers.vary || '', /cookie/i);
  assert.match(res.body, /<link rel="canonical" href="https:\/\/t07\.3-39-67-126\.sslip\.io\/intro\/">/);
  const afterDemo = sumPage('demo');
  const afterIntro = sumPage('intro');
  assert.equal(Number.isFinite(afterIntro), true);
  assert.equal(afterDemo, beforeDemo);
  assert.equal(afterIntro, beforeIntro + 1);

  const signupRes = await fetch(base + '/signup');
  assert.equal(signupRes.status, 200);
  const signupBody = await signupRes.text();
  assert.match(signupBody, /montage-workspace\.js/);
});

test('public intro aliases use one absolute SEO URL and the work app is noindex', async () => {
  const canonical = 'https://t07.3-39-67-126.sslip.io/intro/';
  const title = '아차(ACHA) | 자동차 부품 전화 주문 받아쓰기';
  for (const url of ['/intro/', '/intro/index.html', '/intro/?src=share']) {
    const res = await fetch(base + url);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.equal(body.match(/<title>(.*?)<\/title>/)?.[1], title);
    assert.equal(body.match(/<meta property="og:title" content="([^"]+)">/)?.[1], title);
    assert.equal(body.match(/<link rel="canonical" href="([^"]+)">/)?.[1], canonical);
    assert.equal(body.match(/<meta property="og:url" content="([^"]+)">/)?.[1], canonical);
    const description = body.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.match(description, /원음.*주문서 초안/);
    assert.equal(body.match(/<meta property="og:description" content="([^"]+)">/)?.[1], description);
    assert.doesNotMatch(body, /<meta name="robots" content="[^"]*noindex/);
  }
  const script = await (await fetch(base + '/intro/intro.js')).text();
  assert.ok(script.includes(`pageTitle: '${title}'`));
  for (const url of ['/', '/login', '/signup', '/workspace-tools.html']) {
    const res = await fetch(base + url);
    assert.equal(res.status, 200);
    const body = await res.text();
    assert.match(body, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(body, /<link rel="canonical"/);
  }
  const map = await fetch(base + '/sitemap.xml');
  assert.equal(map.status, 200);
  assert.match(map.headers.get('content-type'), /^application\/xml/);
  assert.deepEqual([...(await map.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]), [canonical]);
  const robots = await fetch(base + '/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get('content-type'), /^text\/plain/);
  assert.match(await robots.text(), /Sitemap: https:\/\/t07\.3-39-67-126\.sslip\.io\/sitemap\.xml/);
});
