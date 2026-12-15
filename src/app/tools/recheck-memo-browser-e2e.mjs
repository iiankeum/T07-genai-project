// 가짜 데이터 전용. 실제 홈 → 통화 · 주문 → 근거 · 변경 기록 상세 → 대화 기록.
import assert from 'node:assert/strict';
import { fork, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';

const demo = fork(new URL('./start-demo.mjs', import.meta.url), ['--port', '0'], {
  stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
});
const exited = once(demo, 'exit');
const lines = createInterface({ input: demo.stdout });
const questions = ['미러는 왼쪽인가요, 오른쪽인가요?', '몇 개 필요하세요?'];
const quote = '미러는 확인 후 알려드릴게요.';
const output = process.env.MEMO_OUTPUT;
const baseline = process.env.MEMO_BASE;
if (baseline) assert.match(baseline, /^[0-9a-f]{7,40}$/);
let browser;
try {
  const base = await Promise.race([
    new Promise(resolve => lines.on('line', line => {
      const match = /^\[callnote\] (http:\/\/127\.0\.0\.1:\d+) · commit /.exec(line);
      if (match) resolve(match[1]);
    })),
    exited.then(() => { throw Error('데모 종료'); }),
    once(AbortSignal.timeout(20000), 'abort').then(() => { throw Error('기동 시간 초과'); }),
  ]);
  const meta = await (await fetch(base + '/api/meta')).json();
  assert.ok(meta.demo && meta.aiProvider === 'fixture');
  const { calls } = await (await fetch(base + '/api/calls?limit=40')).json();
  const id = calls.find(call => call.card?.status === 'draft').id;
  const resource = '/api/calls/' + encodeURIComponent(id);
  const serverCard = async () => (await (await fetch(base + resource)).json()).card;
  const original = await serverCard();
  browser = await chromium.launch();
  for (const [width, role] of [[1440, 'admin'], [360, 'reception'], [360, 'shipping']]) {
    let previous;
    for (const reference of baseline && role !== 'shipping' ? [true, false] : [false]) {
      const page = await browser.newPage({ viewport: { width, height: 850 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
      page.setDefaultTimeout(9000);
      const errors = [], writes = [], requests = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => {
        window.copies = [];
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => window.copies.push(text) } });
      });
      await page.route('**/*', async route => {
        const req = route.request();
        const url = new URL(req.url());
        if (url.origin !== base) return route.abort();
        if (reference && ['/js/pages/call.js', '/css/pages/call.css'].includes(url.pathname)) {
          const body = execFileSync('git', ['show', baseline + ':src/app/public' + url.pathname]);
          return route.fulfill({ body, contentType: url.pathname.endsWith('js') ? 'text/javascript' : 'text/css' });
        }
        if (url.pathname.startsWith('/api/')) requests.push(req.method() + ' ' + url.pathname);
        if (req.method() !== 'GET' && url.pathname !== '/api/demo-visit') writes.push(url.pathname);
        if (url.pathname === '/api/meta' || url.pathname === resource) {
          const res = await route.fetch();
          const body = await res.json();
          if (url.pathname === '/api/meta') body.access.role = role;
          else {
            body.segments = [{ start: 7, end: 14, text: quote }];
            body.card.unsure = [{ id: 'fake-warning', field: 'items', reason: '방향 확인', seg: 0, quote }];
            body.card.askBack = questions;
          }
          return route.fulfill({ response: res, json: body });
        }
        return route.continue();
      });
      await page.goto(base);
      await page.getByRole('heading', { name: '오늘의 홈' }).waitFor();
      if (width === 360) await page.locator('#mobileNav').click();
      await page.locator('[data-route="orders"]').click();
      await page.locator('tr[data-open-order="' + id + '"]').click();
      const order = page.locator('.order-document');
      await order.waitFor();
      const main = await order.innerHTML();
      assert.equal(await page.locator('.recheck-memo').count(), 0);
      await order.getByRole('link', { name: '근거 · 변경 기록 상세' }).click();
      await page.locator('.cd-card-scroll').waitFor();
      await page.evaluate(() => document.fonts.ready);
      const cardState = () => page.locator('.cd-card').evaluate(card =>
        [...card.querySelectorAll('button,input,textarea,select')].map(e => [e.textContent.trim(), e.value, e.disabled]));
      const current = await cardState();
      assert.equal(await page.locator('.recheck-memo').count(), 0);
      if (reference) {
        previous = { main, current };
        await page.close();
        continue;
      }
      if (previous) assert.deepEqual({ main, current }, previous);
      const summary = page.locator(width === 360 ? '[data-jump="summary"]' : 'button[data-document="summary"]');
      await summary.click();
      await page.locator('.cd-summary-view').waitFor();
      const memo = page.locator('.recheck-memo');
      if (role === 'shipping') assert.equal(await memo.count(), 0);
      else {
        const toggle = memo.locator('summary');
        await toggle.scrollIntoViewIfNeeded();
        assert.equal(await memo.locator('.recheck-body').count(), 0);
        const before = requests.length;
        await toggle.click();
        const copy = memo.getByRole('button', { name: '질문만 복사' });
        await copy.waitFor();
        assert.deepEqual(await memo.locator('li').allTextContents(), questions);
        assert.ok((await memo.locator('blockquote').innerText()).includes(quote));
        assert.ok((await memo.innerText()).includes('0:07'));
        const bounds = await memo.evaluate(el => {
          const r = el.getBoundingClientRect();
          return [document.documentElement.scrollWidth, r.left, r.right, el.scrollWidth - el.clientWidth];
        });
        assert.ok(bounds[0] <= width + 1 && bounds[1] >= -1 && bounds[2] <= width + 1 && bounds[3] <= 1, JSON.stringify(bounds));
        await memo.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        if (output) await memo.screenshot({ path: output + '/fake-' + width + '.png' });
        await copy.click();
        assert.deepEqual(await page.evaluate(() => window.copies), [questions.join('\n')]);
        await toggle.focus();
        await page.keyboard.press('Enter');
        await memo.locator('.recheck-body').waitFor({ state: 'detached' });
        assert.deepEqual(requests.slice(before), []);
        assert.deepEqual(await cardState(), current);
      }
      assert.deepEqual(writes, []);
      assert.deepEqual(await serverCard(), original);
      assert.deepEqual(errors, []);
      console.log({ width, role, baselineCompared: Boolean(previous), writes, unchanged: true });
      await page.close();
    }
  }
} finally {
  await browser?.close();
  if (demo.connected) demo.disconnect();
  await exited;
  lines.close();
}
