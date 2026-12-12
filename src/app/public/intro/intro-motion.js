// 소개 페이지의 움직임 — 통화 파형(점) → 손님이 한 말 → 주문서. 바깥 도구 없이 canvas 2D 로만 그린다.
// 「움직임 줄이기」를 켠 사람과 스크립트가 꺼진 화면에서는 아무것도 숨기지 않고 그냥 읽히는 글로 남는다.
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

if (!calm) {
  root.classList.add('motion');
  story();
  reveals();
  counters();
  steps();
}
carousel();
glow();

/* ── 첫 화면 ─────────────────────────────────────────── */
function story() {
  const section = $('#story'), canvas = $('#storyCanvas');
  const ctx = canvas?.getContext('2d');
  if (!section || !ctx) return;
  const pin = canvas.parentElement;
  const [sceneA, sceneB, sceneC] = $$('.scene', section);
  const slotWave = $('[data-slot="wave"]', section), slotWord = $('[data-slot="word"]', section), sheet = $('.sheet', section);
  const small = innerWidth < 700;
  const N = small ? 3200 : 6600, BARS = small ? 46 : 92;
  const bar = new Uint16Array(N), v = new Float32Array(N), jx = new Float32Array(N), lag = new Float32Array(N), seed = new Float32Array(N);
  const word = new Float32Array(N * 2), card = new Float32Array(N * 2), from = new Float32Array(N * 2);
  const ox = new Float32Array(N), oy = new Float32Array(N);
  // 알갱이: 작고 또렷한 것이 대부분, 크고 번지는 빛은 드물게. 색은 왼쪽 청록 → 하늘 → 오른쪽 푸른 보라로 이어진다
  const size = new Float32Array(N), halo = new Uint8Array(N), light = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    bar[i] = i % BARS; v[i] = (Math.random() < .5 ? -1 : 1) * Math.random() ** 1.25; jx[i] = Math.random() - .5; lag[i] = Math.random(); seed[i] = Math.random() * 6.283;
    const r = Math.random();
    halo[i] = r > .965 ? 1 : 0;
    size[i] = halo[i] ? 9 + Math.random() * 7 : (small ? 1.6 : 1.9) + Math.random() ** 2 * (small ? 1 : 1.5);
    light[i] = halo[i] ? .8 : .62 + Math.random() * .38;
  }
  const TONES = 24, STOPS = [[64, 224, 226], [84, 194, 255], [158, 214, 255], [112, 160, 255], [146, 130, 255]];
  const tone = (k) => { const q = k / (TONES - 1) * (STOPS.length - 1), a = Math.min(STOPS.length - 2, q | 0), f = q - a; return STOPS[a].map((c, n) => Math.round(c + (STOPS[a + 1][n] - c) * f)).join(); };
  // 둥근 점과 번지는 빛을 한 번만 그려 두고 찍어 쓴다(매번 원을 그리면 느리다)
  const stamp = (px, draw) => { const c = document.createElement('canvas'); c.width = c.height = px; draw(c.getContext('2d'), px / 2); return c; };
  const radial = (g, m, list) => { const f = g.createRadialGradient(m, m, 0, m, m, m); list.forEach(([at, c]) => f.addColorStop(at, c)); g.fillStyle = f; g.fillRect(0, 0, m * 2, m * 2); };
  const dots = [], halos = [];
  for (let k = 0; k < TONES; k++) {
    const c = tone(k);
    dots.push(stamp(16, (g, m) => radial(g, m, [[0, `rgba(${c},1)`], [.7, `rgba(${c},1)`], [1, `rgba(${c},0)`]])));
    halos.push(stamp(48, (g, m) => radial(g, m, [[0, 'rgba(255,255,255,1)'], [.13, 'rgba(255,255,255,.95)'], [.2, `rgba(${c},.6)`], [.45, `rgba(${c},.16)`], [1, `rgba(${c},0)`]])));
  }
  let W = 0, H = 0, wave = null, born = 0, p = 0, live = true, raf = 0, px = -9999, py = -9999, pinTop = 0;

  const box = (el) => {
    const a = el.getBoundingClientRect(), b = pin.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = pin.clientWidth; H = pin.clientHeight; pinTop = parseFloat(getComputedStyle(pin).top) || 0;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 장면이 밀려 있는 동안 재면 점이 그만큼 어긋난다 — 제자리로 돌려놓고 잰다(다음 프레임에 다시 움직인다)
    for (const el of [sceneA, sceneB, sceneC]) el.style.transform = 'none';
    wave = box(slotWave);
    // 손님이 한 말을 한 번 그려 보고, 글자가 찍힌 자리를 점의 목적지로 삼는다
    const s = box(slotWord), text = slotWord.textContent.trim();
    const off = document.createElement('canvas'); off.width = Math.max(1, Math.round(s.w)); off.height = Math.max(1, Math.round(s.h));
    const o = off.getContext('2d', { willReadFrequently: true });
    const font = (n) => `800 ${n}px Pretendard, "Noto Sans JP", sans-serif`;
    let size = s.h * .8;
    o.font = font(size);
    size = Math.min(size, size * (s.w * .98) / o.measureText(text).width);
    o.font = font(size); o.textAlign = 'center'; o.textBaseline = 'middle';
    o.fillText(text, off.width / 2, off.height / 2);
    const d = o.getImageData(0, 0, off.width, off.height).data, hit = [];
    for (let y = 0; y < off.height; y += 2) for (let x = 0; x < off.width; x += 2) if (d[(y * off.width + x) * 4 + 3] > 120) hit.push(x, y);
    const count = hit.length / 2;
    // 주문서: 테두리와 줄
    const c = box(sheet), per = 2 * (c.w + c.h), rows = $$('.sheet-top, dl > div', sheet).map((el) => { const r = box(el); return r.y + r.h - c.y; });
    for (let i = 0; i < N; i++) {
      const k = count ? Math.floor((i + Math.random()) / N * count) * 2 : 0;
      word[i * 2] = s.x + (hit[k] ?? 0) + Math.random() * 1.6; word[i * 2 + 1] = s.y + (hit[k + 1] ?? 0) + Math.random() * 1.6;
      let x, y;
      if (i % 3) {
        let t = Math.random() * per;
        if (t < c.w) { x = t; y = 0; } else if ((t -= c.w) < c.h) { x = c.w; y = t; } else if ((t -= c.h) < c.w) { x = t; y = c.h; } else { x = 0; y = t - c.w; }
      } else { x = 24 + Math.random() * (c.w - 48); y = rows[(i / 3 | 0) % rows.length]; }
      card[i * 2] = c.x + x + (Math.random() - .5) * 3; card[i * 2 + 1] = c.y + y + (Math.random() - .5) * 3;
      from[i * 2] = Math.random() * W; from[i * 2 + 1] = Math.random() * H;
    }
  }
  const show = (el, o, y = 0) => {
    el.style.opacity = o.toFixed(3);
    el.style.visibility = o < .02 ? 'hidden' : 'visible';
    el.style.transform = `translateY(${y.toFixed(1)}px)`;
  };
  function frame(now) {
    raf = live ? requestAnimationFrame(frame) : 0;
    born ||= now;
    const t = now / 1000, r = section.getBoundingClientRect();
    const goal = clamp((pinTop - r.top) / Math.max(1, r.height - H));
    p += (goal - p) * .14;
    const open = clamp((now - born) / 1700), m1 = ease(.07, .33, p), m2 = ease(.57, .8, p);
    show(sceneA, 1 - ease(.05, .17, p), -60 * ease(.05, .2, p));
    show(sceneB, ease(.26, .34, p) * (1 - ease(.54, .61, p)), 30 * (1 - ease(.26, .36, p)));
    show(sceneC, ease(.72, .84, p), 34 * (1 - ease(.72, .86, p)));
    ctx.clearRect(0, 0, W, H);
    const glows = [];
    const fade = 1 - .6 * ease(.82, .95, p), calmGlow = 1 - .6 * ease(.6, .85, p);
    const bw = wave.w / BARS, cy = wave.y + wave.h / 2, reach = small ? 60 : 105;
    for (let i = 0; i < N; i++) {
      const b = bar[i], u = b / (BARS - 1), k2 = i * 2;
      const wx = wave.x + (b + .5 + jx[i] * .34) * bw;
      const near = Math.exp(-(((px - wx) / 120) ** 2)) * (py > wave.y - 60 && py < wave.y + wave.h + 60 ? .55 : 0);
      const amp = (.14 + .86 * Math.abs(Math.sin(u * 21 + t * 1.5) * Math.sin(u * 7.3 - t * .8))) * Math.sin(Math.PI * u) ** .55;
      let x = wx, y = cy + v[i] * wave.h * .5 * Math.min(1, amp + near);
      if (open < 1) { const q = ease(lag[i] * .45, .55 + lag[i] * .45, open); x = from[k2] + (x - from[k2]) * q; y = from[k2 + 1] + (y - from[k2 + 1]) * q; }
      const a = ease(lag[i] * .4, .6 + lag[i] * .4, m1), c = ease(lag[i] * .4, .6 + lag[i] * .4, m2);
      x += (word[k2] - x) * a; y += (word[k2 + 1] - y) * a;
      x += (card[k2] - x) * c; y += (card[k2 + 1] - y) * c;
      const stir = (a * (1 - a) + c * (1 - c)) * 4; // 모양이 바뀌는 사이에만 흩어진다
      x += Math.cos(seed[i] + t * .9) * stir * 46; y += Math.sin(seed[i] * 1.7 + t * .9) * stir * 46;
      const dx = x - px, dy = y - py, dd = dx * dx + dy * dy;
      if (dd < reach * reach && m2 < .5) { const l = Math.sqrt(dd) || 1, f = (1 - l / reach) * (46 - 28 * m1); ox[i] += (dx / l * f - ox[i]) * .16; oy[i] += (dy / l * f - oy[i]) * .16; } else { ox[i] *= .9; oy[i] *= .9; }
      x += ox[i]; y += oy[i];
      const k = Math.round(clamp((x - wave.x) / wave.w) * (TONES - 1));
      const s = size[i] * (halo[i] ? calmGlow : 1);
      const shine = fade * light[i] * (.8 + .2 * Math.sin(seed[i] * 3 + t * 1.8));
      if (halo[i]) { glows.push(shine, k, x - s / 2, y - s / 2, s); continue; }
      ctx.globalAlpha = shine;
      ctx.drawImage(dots[k], x - s / 2, y - s / 2, s, s);
    }
    // 번지는 빛은 맨 위에 더해 그린다(전부 더하면 겹친 곳이 하얗게 탄다)
    ctx.globalCompositeOperation = 'lighter';
    for (let g = 0; g < glows.length; g += 5) { ctx.globalAlpha = glows[g]; ctx.drawImage(halos[glows[g + 1]], glows[g + 2], glows[g + 3], glows[g + 4], glows[g + 4]); }
    ctx.globalCompositeOperation = 'source-over';
  }
  pin.addEventListener('pointermove', (e) => { const b = pin.getBoundingClientRect(); px = e.clientX - b.left; py = e.clientY - b.top; });
  pin.addEventListener('pointerleave', () => { px = py = -9999; });
  let lw = 0, lh = 0;
  const relayout = () => { if (pin.clientWidth === lw && Math.abs(pin.clientHeight - lh) < 4) return; lw = pin.clientWidth; lh = pin.clientHeight; layout(); };
  new ResizeObserver(relayout).observe(pin);
  new MutationObserver(() => requestAnimationFrame(layout)).observe(root, { attributes: true, attributeFilter: ['lang'] });
  new IntersectionObserver(([e]) => { live = e.isIntersecting; if (live && !raf) raf = requestAnimationFrame(frame); }).observe(section);
  relayout();
  document.fonts?.ready.then(layout).catch(() => {});
  document.fonts?.load('800 80px Pretendard', slotWord.textContent).then(layout).catch(() => {});
  raf = requestAnimationFrame(frame);
}

/* ── 들어올 때 한 번 나타나기 ────────────────────────── */
function reveals() {
  const io = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { threshold: .18, rootMargin: '0px 0px -8% 0px' });
  $$('[data-reveal]').forEach((el) => io.observe(el));
}

function counters() {
  const io = new IntersectionObserver((list) => {
    for (const e of list) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const end = Number(e.target.dataset.count), t0 = performance.now();
      const tick = (now) => {
        const q = clamp((now - t0) / 1300);
        e.target.textContent = Math.round(end * (1 - (1 - q) ** 4));
        if (q < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: .6 });
  $$('[data-count]').forEach((el) => io.observe(el));
}

/* 쓰는 순서: 스크롤한 만큼 줄이 찬다 */
function steps() {
  const list = $('.steps-grid');
  if (!list) return;
  const cards = $$('.step-card', list);
  let on = false;
  const draw = () => {
    if (!on) return;
    const r = list.getBoundingClientRect(), q = clamp((innerHeight * .82 - r.top) / (r.height + innerHeight * .25));
    list.style.setProperty('--fill', q.toFixed(3));
    cards.forEach((c, i) => c.classList.toggle('is-on', q > (i + .15) / cards.length));
  };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; draw(); }, { rootMargin: '20% 0px' }).observe(list);
  addEventListener('scroll', draw, { passive: true });
}

/* 기능 카드: 끌거나 화살표로 넘긴다 */
function carousel() {
  const rail = $('[data-rail]');
  if (!rail) return;
  const prev = $('[data-rail-prev]'), next = $('[data-rail-next]');
  const step = (d) => rail.scrollBy({ left: d * (rail.firstElementChild.offsetWidth + 18), behavior: calm ? 'auto' : 'smooth' });
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  const sync = () => { prev.disabled = rail.scrollLeft < 8; next.disabled = rail.scrollLeft > rail.scrollWidth - rail.clientWidth - 8; };
  rail.addEventListener('scroll', sync, { passive: true });
  new ResizeObserver(sync).observe(rail);
  let x0 = null, s0 = 0;
  rail.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button === 0) { x0 = e.clientX; s0 = rail.scrollLeft; } });
  addEventListener('pointermove', (e) => { if (x0 === null) return; if (Math.abs(e.clientX - x0) > 4) rail.classList.add('is-drag'); rail.scrollLeft = s0 - (e.clientX - x0); });
  const drop = () => { x0 = null; rail.classList.remove('is-drag'); };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
}

/* 마우스를 따라오는 빛 */
function glow() {
  if (!matchMedia('(hover: hover)').matches) return;
  $$('[data-glow]').forEach((el) => el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }));
}
