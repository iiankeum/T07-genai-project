import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('intro landing and signup page wire 1-click Google OAuth start alongside email signup', () => {
  const introHtml = read('public/intro/index.html');
  const introJs = read('public/intro/intro.js');
  const accountJs = read('public/js/pages/account.js');

  assert.match(introHtml, /data-google-start/);
  assert.match(introHtml, /id="introGoogleError"/);
  assert.match(introHtml, /id="introGoogleErrorFooter"/);
  assert.match(introJs, /\/api\/auth\/google\/config/);
  assert.match(introJs, /\/api\/auth\/google\/start/);
  assert.match(introJs, /Google로 1초 만에 시작하기/);
  assert.match(introJs, /Continue with Google \(1s\)/);
  assert.match(introJs, /Googleで1秒スタート/);
  assert.match(accountJs, /Google로 1초 만에 가입하기/);
});

test('intro.js locks all Google buttons while in-flight and shows footer errors in the footer box', async () => {
  const introJs = read('public/intro/intro.js');
  const mkNode = (extra = {}) => ({
    hidden: true,
    disabled: false,
    textContent: '',
    dataset: {},
    listeners: {},
    setAttribute() {},
    appendChild() {},
    addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    async click() { for (const fn of this.listeners.click || []) await fn(); },
    ...extra,
  });

  const heroErr = mkNode({ id: 'introGoogleError' });
  const footerErr = mkNode({ id: 'introGoogleErrorFooter' });
  const heroSection = { querySelector: (s) => (s === '[data-google-error]' ? heroErr : null) };
  const footerSection = { querySelector: (s) => (s === '[data-google-error]' ? footerErr : null) };
  const heroBtn = mkNode({ closest: (s) => (s === 'section' ? heroSection : null) });
  const footerBtn = mkNode({ closest: (s) => (s === 'section' ? footerSection : null) });

  let resolveStart;
  let startCount = 0;
  const fetchStub = async (url) => {
    if (url === '/api/auth/me') return { ok: true, json: async () => ({ user: null }) };
    if (url === '/api/auth/google/config') return { ok: true, json: async () => ({ enabled: true }) };
    if (url === '/api/auth/google/start') {
      startCount += 1;
      return new Promise((resolve) => { resolveStart = resolve; });
    }
    return { ok: false, json: async () => ({}) };
  };

  const windowListeners = {};
  const sandbox = {
    URL,
    URLSearchParams,
    console,
    setTimeout,
    fetch: fetchStub,
    localStorage: { getItem: () => 'ko', setItem() {} },
    location: { protocol: 'https:', search: '', assign() {} },
    window: { addEventListener(ev, fn) { (windowListeners[ev] ||= []).push(fn); } },
    document: {
      documentElement: { lang: 'ko' },
      title: '',
      createElement: () => ({}),
      createTextNode: (t) => t,
      querySelector: (sel) => (sel === '#introGoogleError' ? heroErr : null),
      querySelectorAll: (sel) => {
        if (sel === '[data-google-start]') return [heroBtn, footerBtn];
        if (sel === '[data-google-error]') return [heroErr, footerErr];
        return [];
      },
    },
  };

  vm.runInNewContext(introJs, sandbox);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(heroBtn.hidden, false);
  assert.equal(footerBtn.hidden, false);

  // Clicking footer button must immediately disable BOTH hero and footer buttons and block duplicate start.
  const pendingClick = footerBtn.click();
  assert.equal(heroBtn.disabled, true);
  assert.equal(footerBtn.disabled, true);
  await heroBtn.click();
  assert.equal(startCount, 1);

  // When Google start fails, the error must appear in the footer error box (not only off-screen in the hero).
  resolveStart({ ok: false, json: async () => ({ message: '임시 Google 오류' }) });
  await pendingClick;
  assert.equal(heroBtn.disabled, false);
  assert.equal(footerBtn.disabled, false);
  assert.equal(footerErr.hidden, false);
  assert.equal(footerErr.textContent, '임시 Google 오류');
  assert.equal(heroErr.hidden, true);

  // Clicking again: non-persisted pageshow must NOT unlock buttons, while bfcache Back (persisted=true) must re-enable them.
  const secondClick = heroBtn.click();
  assert.equal(heroBtn.disabled, true);
  assert.equal(footerBtn.disabled, true);
  for (const fn of windowListeners.pageshow || []) fn({ persisted: false });
  assert.equal(heroBtn.disabled, true);
  assert.equal(footerBtn.disabled, true);
  for (const fn of windowListeners.pageshow || []) fn({ persisted: true });
  assert.equal(heroBtn.disabled, false);
  assert.equal(footerBtn.disabled, false);
  resolveStart({ ok: false, json: async () => ({ message: 'ignored' }) });
  await secondClick;
});
