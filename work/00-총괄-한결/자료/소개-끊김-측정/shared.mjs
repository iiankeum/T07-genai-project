// 두 측정 도구가 같이 쓰는 것: 크롬 띄우기 · 옛 소개 파일로 바꿔 끼우기
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(new URL('../../../../src/app/package.json', import.meta.url));
export const pw = require('playwright');
export const URL0 = process.env.URL || 'https://t07.3-39-67-126.sslip.io/intro/';
const args = ['--headless=new', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];

// 인자: 너비 높이 배율 [m=휴대폰]
export async function open([w = 1440, h = 900, dpr = 1, mobile = '']) {
  const opt = { viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, isMobile: mobile === 'm', hasTouch: mobile === 'm' };
  // 날마다 새 프로필 = 처음 온 사람. PROFILE 을 주면 그 폴더를 다시 써서 두 번째 방문을 잰다.
  const ctx = process.env.PROFILE
    ? await pw.chromium.launchPersistentContext(process.env.PROFILE, { channel: 'chrome', args, ...opt })
    : await (await pw.chromium.launch({ channel: 'chrome', args })).newContext(opt);
  // OLD=폴더 를 주면 /intro/ 파일을 그 폴더의 것으로 바꿔 끼운다(고치기 전 코드를 같은 서버 · 같은 PC 에서 재려고).
  if (process.env.OLD) await ctx.route('**/intro/**', (r) => {
    const f = path.join(process.env.OLD, new globalThis.URL(r.request().url()).pathname.replace(/^\/intro\/?/, '') || 'index.html');
    return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f }) : r.continue();
  });
  return { ctx, w: +w, h: +h, mobile: mobile === 'm' };
}
