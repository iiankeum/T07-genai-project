// 처음부터 끝까지 내리는 동안 크롬이 그리는 법(셰이더)을 새로 만든 횟수 · 시간 · 위치.
// 셰이더를 만드는 동안 화면이 멈춘다. 시간 재기와 달리 PC 가 바빠도 숫자가 흔들리지 않는다.
// 쓰기: node compile.mjs 1440 900 1        (PC)
//       node compile.mjs 390 844 3 m       (휴대폰)
import fs from 'node:fs';
import { open, URL0 } from './shared.mjs';
const { ctx, w, h, mobile } = await open(process.argv.slice(2));
const p = await ctx.newPage();
const file = `compile-${process.pid}.json`;
await ctx.browser().startTracing(p, { path: file, categories: ['gpu.dawn', 'disabled-by-default-gpu.dawn', 'blink.user_timing'] });
await p.goto(URL0); await p.waitForTimeout(3000);
await p.evaluate(() => performance.mark('scroll-start'));
const H = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight);
await p.mouse.move(w / 2, h / 2);
for (let y = 0; y < H; y += 100) {
  if (mobile) await p.evaluate((y) => scrollTo(0, y), y + 100); else await p.mouse.wheel(0, 100);
  await p.evaluate(() => performance.mark('y' + Math.round(scrollY)));
  await p.waitForTimeout(70);
}
await p.waitForTimeout(800);
await ctx.browser().stopTracing(); await ctx.close();
const ev = JSON.parse(fs.readFileSync(file, 'utf8')).traceEvents; fs.unlinkSync(file);
const marks = ev.filter((e) => e.cat?.includes('user_timing') && e.ph !== 'M').map((e) => [e.ts, e.name]).sort((a, b) => a[0] - b[0]);
const start = marks.find((m) => m[1] === 'scroll-start')?.[0] ?? 0;
const comp = ev.filter((e) => e.name === 'CompileShaderFXC' && e.ph === 'X');
const before = comp.filter((e) => e.ts < start), during = comp.filter((e) => e.ts >= start);
const at = (ts) => { let y = '0'; for (const [t, n] of marks) { if (t > ts) break; if (n[0] === 'y') y = n.slice(1); } return y; };
const sum = (a) => Math.round(a.reduce((s, e) => s + e.dur, 0) / 1000);
const top = during.length ? Math.round(Math.max(...during.map((e) => e.dur)) / 1000) : 0;
console.log(`${w}x${h}${mobile ? ' 휴대폰' : ''} · 여는 동안 ${before.length}번 ${sum(before)}ms · 스크롤 중 ${during.length}번 ${sum(during)}ms · 가장 긴 것 ${top}ms · (위치px:ms) ${during.map((e) => at(e.ts) + ':' + Math.round(e.dur / 1000)).join(' ')}`);
process.exit(0);
