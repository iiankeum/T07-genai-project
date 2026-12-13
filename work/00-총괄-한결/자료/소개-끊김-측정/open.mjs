// 페이지를 연 뒤 첫 4초: 처음 보이기까지 걸린 시간과, 그 뒤 한 장면이 34ms(30fps) 넘게 걸린 곳.
// 쓰기: node open.mjs 1440 900 1      · 휴대폰을 6배 느리게: CPU=6 node open.mjs 390 844 3 m
import { open, URL0 } from './shared.mjs';
const { ctx, w, h } = await open(process.argv.slice(2));
const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.CPU || 1) });
await p.addInitScript(() => {
  window.__f = []; let last = 0;
  const f = (t) => { if (last) window.__f.push([Math.round(t), Math.round(t - last)]); last = t; if (t < 4000) requestAnimationFrame(f); };
  requestAnimationFrame(f);
});
await p.goto(URL0); await p.waitForTimeout(4500);
const r = await p.evaluate(() => {
  const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
  const after = window.__f.filter(([t]) => t > fcp);
  return { fcp: Math.round(fcp), n: after.length, slow: after.filter(([, d]) => d > 34).map(([t, d]) => `${t}:${d}`) };
});
console.log(`${w}x${h} cpu${process.env.CPU || 1} · 처음 보임 ${r.fcp}ms · 그 뒤 4초까지 장면 ${r.n} · 끊김 ${r.slow.length} ${r.slow.join(' ')}`);
await ctx.close();
process.exit(0);
