// 테스트용 outbox와 임시 저장소만 쓰며 실제 인증 메일을 발송하지 않는다.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'acha-signup-e2e-'));
const server = http.createServer();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
Object.assign(process.env, {
  DATA_DIR: dataDir, DEMO_MODE: '1', AI_PROVIDER: 'off', ALLOW_PAID_AI: '0',
  AUTH_MAIL_MODE: 'outbox', PUBLIC_BASE_URL: origin, HOST: '127.0.0.1',
});
let browser;
const user = { email: 'new-user@example.test', password: 'local-test-pass-34' };
async function auth(method, body) {
  return fetch(origin + '/api/auth/' + method, { method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(body) });
}
try {
  const { createApp, buildRouter } = await import('../server.mjs');
  const { accountDb } = await import('../lib/auth.mjs');
  server.on('request', createApp((await buildRouter()).router));
  browser = await chromium.launch({headless:true,
    ...(process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH } : {})});
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(8_000);
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await page.goto(origin);
  const entry = page.getByRole('navigation', { name:'계정' });
  await entry.getByRole('link', {name:'로그인',exact:true}).waitFor();
  await entry.getByRole('link', {name:'회원가입',exact:true}).click();
  await page.getByRole('heading', {name:'회원가입',exact:true}).waitFor();
  await page.locator('input[name=name]').fill('가짜 가입자');
  await page.locator('input[name=email]').fill(user.email);
  await page.locator('input[name=password]').fill(user.password);
  await page.locator('input[name=agreeTerms]').check();
  await page.locator('input[name=agreePrivacy]').check();
  await page.getByRole('button', {name:'가입하기'}).click();
  await page.getByText(/운영자가 전달한 인증 링크/).waitFor();
  assert.equal((await auth('login', user)).status,403);

  const outbox = path.join(dataDir,'outbox');
  const pending = await fs.readdir(outbox);
  assert.equal(pending.length,1);
  const verification = JSON.parse(await fs.readFile(path.join(outbox,pending[0]),'utf8'));
  const duplicate = await auth('signup', {...user,email:user.email.toUpperCase(),name:'가짜 충돌',agreeTerms:true,agreePrivacy:true,role:'admin',workspaceId:'legacy'});
  assert.equal(duplicate.status,200);
  assert.deepEqual(await fs.readdir(outbox),pending);
  const pre = accountDb().prepare('SELECT id,name,password_hash FROM users WHERE email=?').get(user.email);
  assert.equal(pre.name,'가짜 가입자');
  assert.match(pre.password_hash,/^scrypt:/);
  assert.ok(!pre.password_hash.includes(user.password));
  assert.equal(accountDb().prepare('SELECT COUNT(*) n FROM memberships WHERE user_id=?').get(pre.id).n,0);

  assert.equal(new URL(verification.url).origin,origin);
  await page.goto(verification.url);
  await page.getByRole('heading',{name:'이메일 인증',exact:true}).waitFor();
  await page.locator('input[name=password]').fill(user.password);
  await page.getByRole('button',{name:'이메일 인증하기'}).click();
  await page.getByText(/이메일 인증을 마쳤어요/).waitFor();
  await page.getByRole('link',{name:'로그인으로',exact:true}).click();
  await page.locator('input[name=email]').fill(user.email);
  await page.locator('input[name=password]').fill(user.password);
  const loggedIn = page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.request().method()==='POST');
  await page.getByRole('button',{name:'로그인',exact:true}).click();
  assert.match((await (await loggedIn).allHeaders())['set-cookie'],/HttpOnly; SameSite=Strict/);
  await page.locator('#workspace-create input[name=name]').fill('새 가짜 작업공간');
  await page.getByRole('button',{name:'워크스페이스 만들기'}).click();
  await page.waitForURL('**/#/calls');
  await page.locator('button[data-route=orders][aria-current=page]').waitFor({state:'attached'});
  await page.goto(origin);
  await page.locator('#workspaceAccountEntry').waitFor({state:'hidden'});
  const meta = await (await page.request.get(origin+'/api/meta')).json();
  assert.equal(meta.demo,false);
  assert.equal(meta.access.workspace.name,'새 가짜 작업공간');

  process.env.AUTH_MAIL_MODE='off';
  const visitor=await browser.newPage({viewport:{width:390,height:844}});
  await visitor.goto(origin);
  await visitor.getByRole('navigation',{name:'계정'}).getByRole('link',{name:'로그인'}).waitFor();
  assert.equal(await visitor.getByRole('navigation',{name:'계정'}).getByRole('link',{name:'회원가입'}).count(),0);
  await visitor.goto(origin+'/workspace-tools.html#/signup');
  await visitor.getByText(/현재 가입 인증을 준비 중/).waitFor();
  assert.equal((await auth('signup',{...user,name:'가짜',agreeTerms:true,agreePrivacy:true})).status,503);
  console.log('390px 계정 진입 → 가입·중복·인증·로그인·새 작업공간, 인증 메일 미설정 경로 검증');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
  await fs.rm(dataDir,{recursive:true,force:true});
}
