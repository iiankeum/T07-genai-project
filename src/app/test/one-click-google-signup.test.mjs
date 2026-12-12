import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('account signup page keeps 1-click Google OAuth while landing focuses on Ahcha Lite downloads and Waiting List', () => {
  const introHtml = read('public/intro/index.html');
  const introJs = read('public/intro/intro.js');
  const accountJs = read('public/js/pages/account.js');

  assert.match(accountJs, /Google로 1초 만에 가입하기/);
  assert.match(accountJs, /Google로 1초 만에 계속하기/);
  assert.match(introHtml, /AchaLite-Setup-0\.2\.1\.exe/);
  assert.match(introHtml, /AchaLocal-0\.2\.1-macOS-arm64\.dmg/);
  assert.match(introHtml, /data-waitlist-form/);
  assert.match(introJs, /\/api\/waitlist/);
  assert.match(introJs, /'wl.submit': '알림 받기'/);
  assert.match(introJs, /'wl.submit': 'Notify me'/);
  assert.match(introJs, /'wl.submit': '通知を受け取る'/);
});

test('intro.js validates consent/email, locks concurrent waitlist submits, and shows inline success', async () => {
  const introJs = read('public/intro/intro.js');
  const mkClassList = () => {
    const s = new Set();
    return {
      toggle(k, on) { if (on) s.add(k); else s.delete(k); },
      has: (k) => s.has(k),
    };
  };
  const emailInput = { value: 'owner@shop..com', disabled: false, focus() {} };
  const consentInput = { checked: true, disabled: false, focus() {} };
  const hpInput = { value: '' };
  const submitBtn = { disabled: true, textContent: 'Waiting List 등록' };
  const statusBox = { hidden: true, textContent: '', dataset: {}, classList: mkClassList() };
  const listeners = {};
  const form = {
    noValidate: false,
    dataset: { source: 'hero' },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    querySelector(sel) {
      if (sel === 'input[name="email"]') return emailInput;
      if (sel === 'input[name="consent"]') return consentInput;
      if (sel === 'input[name="website"]') return hpInput;
      if (sel === 'button[type="submit"]') return submitBtn;
      if (sel === '[data-waitlist-status]') return statusBox;
      return null;
    },
    async submit() {
      for (const fn of listeners.submit || []) await fn({ preventDefault() {} });
    },
  };

  let resolvePost;
  let postCount = 0;
  const fetchStub = async (url) => {
    if (url === '/api/auth/me') return { ok: true, json: async () => ({ user: null }) };
    if (url === '/api/waitlist') {
      postCount += 1;
      return new Promise((resolve) => { resolvePost = resolve; });
    }
    return { ok: false, json: async () => ({}) };
  };

  const sandbox = {
    URL,
    URLSearchParams,
    console,
    setTimeout,
    navigator: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)' },
    fetch: fetchStub,
    localStorage: { getItem: () => 'ko', setItem() {} },
    location: { protocol: 'https:', search: '', hash: '', assign() {}, replace() {} },
    window: { addEventListener() {} },
    document: {
      documentElement: { lang: 'ko' },
      title: '',
      createElement: () => ({}),
      createTextNode: (t) => t,
      querySelector: () => null,
      querySelectorAll: (sel) => (sel === '[data-waitlist-form]' ? [form] : []),
    },
  };

  vm.runInNewContext(introJs, sandbox);

  // Boot enables submit button and sets JS-only noValidate.
  assert.equal(submitBtn.disabled, false);
  assert.equal(form.noValidate, true);

  // Malformed domain (double dot) must fail client-side without sending a request.
  await form.submit();
  assert.equal(postCount, 0);
  assert.equal(statusBox.hidden, false);
  assert.equal(statusBox.classList.has('is-error'), true);

  // Missing consent must fail client-side without sending a request.
  emailInput.value = 'owner@shop.kr';
  consentInput.checked = false;
  await form.submit();
  assert.equal(postCount, 0);
  assert.equal(statusBox.hidden, false);
  assert.equal(statusBox.classList.has('is-error'), true);

  // With consent checked, concurrent submits must lock inputs+button, send only 1 POST, and unlock+reset on resolve.
  consentInput.checked = true;
  const p1 = form.submit();
  assert.equal(submitBtn.disabled, true);
  assert.equal(emailInput.disabled, true);
  assert.equal(consentInput.disabled, true);
  await form.submit();
  assert.equal(postCount, 1);
  resolvePost({ ok: true, json: async () => ({ ok: true }) });
  await p1;
  assert.equal(submitBtn.disabled, false);
  assert.equal(emailInput.disabled, false);
  assert.equal(consentInput.disabled, false);
  assert.equal(statusBox.hidden, false);
  assert.equal(statusBox.classList.has('is-error'), false);
  assert.equal(emailInput.value, '');
  assert.equal(consentInput.checked, false);
});
