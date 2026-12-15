// 가짜 데모 DB와 브라우저 안의 가짜 클립보드만 사용한다.
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';

const demo = fork(new URL('./start-demo.mjs', import.meta.url), ['--port', '0'], {
  stdio: ['ignore', 'pipe', 'inherit', 'ipc'],
});
const exited = once(demo, 'exit');
const lines = createInterface({ input: demo.stdout });
const questions = ['납기는 언제인가요?', ' 납기는  언제인가요？', '왼쪽 1개인가요?', '오른쪽 2개인가요?'];
let browser;
try {
  const base = await Promise.race([
    new Promise(resolve => lines.on('line', line => {
      const match = /^\[callnote\] (http:\/\/127\.0\.0\.1:\d+) · commit /.exec(line);
      if (match) resolve(match[1]);
    })),
    exited.then(() => { throw Error('데모 서버 종료'); }),
    once(AbortSignal.timeout(20000), 'abort').then(() => { throw Error('데모 시작 시간 초과'); }),
  ]);
  const meta = await (await fetch(base + '/api/meta')).json();
  assert.ok(meta.demo && meta.aiProvider === 'fixture');
  const { calls } = await (await fetch(base + '/api/calls?limit=40')).json();
  const id = calls.find(call => call.card?.status === 'draft').id;
  const path = '/api/cards/' + encodeURIComponent(id);
  browser = await chromium.launch();
  for (const [width, role] of [[1440, 'admin'], [360, 'reception'], [360, 'shipping']]) {
    const page = await browser.newPage({ viewport: { width, height: 860 }, serviceWorkers: 'block' });
    page.setDefaultTimeout(7000);
    const errors = [], changes = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.copies = [];
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => window.copies.push(value) } });
    });
    await page.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== base) return route.abort();
      if (url.pathname === '/api/meta') {
        const res = await route.fetch();
        const body = await res.json();
        body.access.role = role;
        return route.fulfill({ response: res, json: body });
      }
      if (url.pathname.startsWith('/api/cards/') && req.method() !== 'GET') changes.push(req.postDataJSON());
      return route.continue();
    });
    const seed = await page.request.patch(base + path, {
      headers: { origin: base }, data: { askBack: questions, due: '미정' },
    });
    assert.ok(seed.ok(), await seed.text());
    const { card } = await seed.json();
    await page.goto(base);
    await page.getByRole('heading', { name: '오늘의 홈' }).waitFor();
    if (width === 360) await page.locator('#mobileNav').click();
    await page.locator('[data-route="orders"]').click();
    await page.locator('tr[data-open-order="' + id + '"]').click();
    const panel = page.locator('.order-questions');
    const copy = panel.getByRole('button', { name: '질문만 복사' });
    await panel.waitFor();
    assert.deepEqual(await panel.locator('li').allTextContents(), [questions[0], ...questions.slice(2)]);
    const checkWidth = async () => {
      const size = await panel.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return [document.documentElement.scrollWidth, rect.left, rect.right, el.scrollWidth - el.clientWidth];
      });
      assert.ok(size[0] <= width + 1 && size[1] >= -1 && size[2] <= width + 1 && size[3] <= 1, JSON.stringify(size));
    };
    await checkWidth();
    if (process.env.QUESTIONS_OUTPUT && role !== 'shipping') {
      await panel.screenshot({ path: process.env.QUESTIONS_OUTPUT + '/fake-' + width + '.png' });
    }
    if (role === 'shipping') {
      assert.equal(await panel.locator('button, input').count(), 0);
      assert.equal(await page.locator('[data-action="edit"]').count(), 0);
      assert.deepEqual(changes, []);
    } else {
      await copy.click();
      assert.deepEqual(await page.evaluate(() => window.copies), [[questions[0], ...questions.slice(2)].join('\n')]);
      assert.deepEqual(changes, []);
      await panel.getByRole('button', { name: '답변 반영' }).click();
      await checkWidth();
      if (process.env.QUESTIONS_OUTPUT) {
        await panel.screenshot({ path: process.env.QUESTIONS_OUTPUT + '/fake-edit-' + width + '.png' });
      }
      assert.ok(await page.locator('[data-status]').isDisabled());
      await page.keyboard.press('Space');
      assert.ok(await panel.getByRole('checkbox').first().isChecked());
      await page.locator('[data-action="cancelEdit"]').click();
      await copy.waitFor();
      assert.deepEqual(changes, []);
      await panel.getByRole('button', { name: '답변 반영' }).click();
      await panel.getByRole('checkbox').first().check();
      await page.locator('input[name="due"]').fill('내일 오전');
      await page.locator('[data-edit]').getByRole('button', { name: '저장', exact: true }).click();
      await copy.waitFor();
      assert.deepEqual(changes, [{ askBack: questions.slice(2), due: '내일 오전', expectedRevision: card.revision }]);
      assert.deepEqual(await panel.locator('li').allTextContents(), questions.slice(2));
      const saved = await (await fetch(base + '/api/calls/' + encodeURIComponent(id))).json();
      assert.equal(saved.card.status, 'draft');
      assert.equal(saved.card.due, '내일 오전');
      assert.deepEqual(saved.card.askBack, questions.slice(2));
      assert.deepEqual(saved.card.unsure, card.unsure);
      // 다른 편집자가 저장한 경우에는 체크와 입력을 유지하고, 최신 질문을 덮어쓰지 않는다.
      await panel.getByRole('button', { name: '답변 반영' }).click();
      await panel.getByRole('checkbox').first().check();
      const concurrent = await page.request.patch(base + path, {
        headers: { origin: base }, data: { askBack: ['다른 질문인가요?'], expectedRevision: saved.card.revision },
      });
      assert.ok(concurrent.ok());
      const conflict = page.waitForResponse(res => res.url() === base + path && res.status() === 409);
      await page.locator('[data-edit]').getByRole('button', { name: '저장', exact: true }).click();
      await conflict;
      assert.ok(await panel.getByRole('checkbox').first().isChecked());
      await page.reload();
      await copy.waitFor();
      assert.deepEqual(await panel.locator('li').allTextContents(), ['다른 질문인가요?']);
    }
    assert.deepEqual(errors, []);
    console.log({ width, role, writes: changes.length ? 1 : 0, conflicts: changes.length - Number(changes.length > 0), overflow: false });
    await page.close();
  }
} finally {
  await browser?.close();
  if (demo.connected) demo.disconnect();
  await exited;
  lines.close();
}
