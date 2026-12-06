import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('intro landing and signup page wire 1-click Google OAuth start alongside email signup', () => {
  const introHtml = read('public/intro/index.html');
  const introJs = read('public/intro/intro.js');
  const accountJs = read('public/js/pages/account.js');

  assert.match(introHtml, /data-google-start/);
  assert.match(introJs, /\/api\/auth\/google\/config/);
  assert.match(introJs, /\/api\/auth\/google\/start/);
  assert.match(introJs, /Google로 1초 만에 시작하기/);
  assert.match(introJs, /Continue with Google \(1s\)/);
  assert.match(introJs, /Googleで1秒スタート/);
  assert.match(accountJs, /Google로 1초 만에 가입하기/);
});
