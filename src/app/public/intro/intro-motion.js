// 소개 페이지의 움직임 — 통화 파형(점) → 손님이 한 말 → 주문서. 바깥 도구 없이 WebGL 로 그린다(점 계산은 그래픽카드 몫).
// 「움직임 줄이기」를 켠 사람과 스크립트가 꺼진 화면에서는 아무것도 숨기지 않고 그냥 읽히는 글로 남는다.
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

/* ── 첫 화면 ─────────────────────────────────────────── */
// 점마다 파형 · 글자 · 주문서의 자리를 한 번만 보내 두고, 매 장면에는 숫자 몇 개만 바꾼다
const VERT = `
precision highp float;
attribute vec4 shape; // 좌우 자리(0~1) · 흔들림 · 위아래 · 늦게 출발하는 정도
attribute vec4 look;  // 씨앗 · 크기 · 밝기 · 번지는 빛인지
attribute vec2 from, word, card;
uniform vec2 res;
uniform vec4 wave, step4, mouse; // step4 = 시간 · 모여들기 · 글자로 · 주문서로, mouse = x · y · 세기 · 범위
uniform vec4 tune; // 화소 배율 · 흐려짐 · 빛 크기 · 막대 너비
varying vec4 tint;
varying float halo;
vec3 tone(float q) {
  q *= 4.;
  vec3 c = mix(vec3(.25, .88, .89), vec3(.33, .76, 1.), clamp(q, 0., 1.));
  c = mix(c, vec3(.62, .84, 1.), clamp(q - 1., 0., 1.));
  c = mix(c, vec3(.44, .63, 1.), clamp(q - 2., 0., 1.));
  return mix(c, vec3(.57, .51, 1.), clamp(q - 3., 0., 1.));
}
void main() {
  float u = shape.x, lag = shape.w, t = step4.x;
  float wx = wave.x + u * (wave.z - tune.w) + tune.w * (.5 + shape.y * .34);
  float g = (mouse.x - wx) / 120.;
  float near = exp(-g * g) * .55 * mouse.z * step(wave.y - 60., mouse.y) * step(mouse.y, wave.y + wave.w + 60.);
  float amp = (.14 + .86 * abs(sin(u * 21. + t * 1.5) * sin(u * 7.3 - t * .8))) * pow(max(0., sin(3.14159 * u)), .55);
  vec2 p = vec2(wx, wave.y + wave.w * .5 * (1. + shape.z * min(1., amp + near)));
  p = mix(from * res, p, smoothstep(lag * .45, .55 + lag * .45, step4.y));
  float a = smoothstep(lag * .4, .6 + lag * .4, step4.z), c = smoothstep(lag * .4, .6 + lag * .4, step4.w);
  p = mix(mix(p, word, a), card, c);
  p += vec2(cos(look.x + t * .9), sin(look.x * 1.7 + t * .9)) * (a * (1. - a) + c * (1. - c)) * 184.; // 모양이 바뀌는 사이에만 흩어진다
  vec2 d = p - mouse.xy;
  float l = max(length(d), 1.);
  p += d / l * max(0., 1. - l / mouse.w) * (46. - 28. * step4.z) * mouse.z * (1. - smoothstep(.2, .5, step4.w));
  halo = look.w;
  tint = vec4(tone(clamp((p.x - wave.x) / wave.z, 0., 1.)), tune.y * look.z * (.8 + .2 * sin(look.x * 3. + t * 1.8)));
  gl_PointSize = look.y * mix(1., tune.z, halo) * tune.x;
  gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
}`;
const FRAG = `
precision mediump float;
varying vec4 tint;
varying float halo;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  if (halo > .5) { // 번지는 빛: 투명도를 0 으로 내보내 뒤의 색에 더해진다
    float core = 1. - smoothstep(.12, .22, r), soft = pow(max(0., 1. - r), 2.6);
    gl_FragColor = vec4((vec3(core) + tint.rgb * soft * .8) * tint.a, 0.);
  } else {
    float o = tint.a * (1. - smoothstep(.66, 1., r));
    gl_FragColor = vec4(tint.rgb * o, o);
  }
}`;

function story(warmed) {
  const section = $('#story'), canvas = $('#storyCanvas');
  // 그래픽카드를 못 쓰는 기기에서는 무대를 만들지 않는다 — 움직임 줄이기와 같은, 그냥 읽히는 글로 남는다
  const gl = canvas?.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
  if (!section || !gl) return;
  const prog = gl.createProgram();
  for (const [kind, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(kind); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  root.classList.add('stage');

  const pin = canvas.parentElement, scenes = $$('.scene', section);
  const slotWave = $('[data-slot="wave"]', section), slotWord = $('[data-slot="word"]', section), sheet = $('.sheet', section);
  const small = innerWidth < 700;
  const N = small ? 3200 : 6600, BARS = small ? 46 : 92, GLOW = Math.floor(N * .965); // GLOW 번부터는 번지는 빛(맨 위에 그린다)
  const STRIDE = 14, data = new Float32Array(N * STRIDE), pick = new Uint16Array(N);
  for (let i = 0; i < N; i++) {
    const glow = i >= GLOW, j = Math.floor(Math.random() * (i + 1));
    pick[i] = pick[j]; pick[j] = i; // 글자 자리를 고루 나눠 갖게 섞은 차례
    data.set([
      i % BARS / (BARS - 1), Math.random() - .5, (Math.random() < .5 ? -1 : 1) * Math.random() ** 1.25, Math.random(),
      Math.random() * 6.283, glow ? 9 + Math.random() * 7 : (small ? 1.7 : 2) + Math.random() ** 2 * (small ? 1 : 1.5), glow ? .8 : .62 + Math.random() * .38, glow ? 1 : 0,
      Math.random(), Math.random(),
    ], i * STRIDE);
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  [['shape', 4, 0], ['look', 4, 4], ['from', 2, 8], ['word', 2, 10], ['card', 2, 12]].forEach(([name, n, at]) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, STRIDE * 4, at * 4);
  });
  const uni = Object.fromEntries(['res', 'wave', 'step4', 'mouse', 'tune'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let W = 0, H = 0, dpr = 1, wave = null, top = 0, span = 1, born = 0, last = 0, p = -1, live = true, raf = 0, queued = 0;
  const mouse = { x: -999, y: -999, tx: -999, ty: -999, on: 0, want: 0 };

  // 값이 그대로면 화면을 건드리지 않는다
  const shown = scenes.map(() => '');
  const show = (n, o, y) => {
    const key = `${o.toFixed(3)}|${y.toFixed(1)}`;
    if (shown[n] === key) return;
    shown[n] = key;
    const st = scenes[n].style;
    st.opacity = o.toFixed(3); st.visibility = o < .02 ? 'hidden' : 'visible'; st.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
  };
  const box = (el) => {
    const a = el.getBoundingClientRect(), b = pin.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  function layout() {
    queued = 0;
    W = pin.clientWidth; H = pin.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, cw, ch); }
    const r = section.getBoundingClientRect();
    top = r.top + scrollY - (parseFloat(getComputedStyle(pin).top) || 0); span = Math.max(1, r.height - H);
    // 장면이 밀려 있는 동안 재면 점이 그만큼 어긋난다 — 제자리로 돌려놓고 잰다
    for (const el of scenes) el.style.transform = 'none';
    shown.fill('');
    wave = box(slotWave);
    // 손님이 한 말을 한 번 그려 보고, 글자가 찍힌 자리를 점의 목적지로 삼는다
    const s = box(slotWord), text = slotWord.textContent.trim();
    const off = document.createElement('canvas'); off.width = Math.max(1, Math.round(s.w)); off.height = Math.max(1, Math.round(s.h));
    const o = off.getContext('2d', { willReadFrequently: true });
    const font = (n) => `800 ${n}px "Pretendard Intro", Pretendard, "Noto Sans JP", sans-serif`;
    let size = s.h * .8;
    o.font = font(size);
    size = Math.min(size, size * (s.w * .98) / o.measureText(text).width);
    o.font = font(size); o.textAlign = 'center'; o.textBaseline = 'middle';
    o.fillText(text, off.width / 2, off.height / 2);
    const d = o.getImageData(0, 0, off.width, off.height).data, hit = [];
    for (let y = 0; y < off.height; y += 2) for (let x = 0; x < off.width; x += 2) if (d[(y * off.width + x) * 4 + 3] > 120) hit.push(x, y);
    const count = hit.length / 2;
    // 주문서: 테두리와 줄
    const c = box(sheet), per = 2 * (c.w + c.h), rows = $$('.sheet-top, dl > div', sheet).map((el) => { const q = box(el); return q.y + q.h - c.y; });
    for (let i = 0; i < N; i++) {
      const k = count ? Math.floor((pick[i] + Math.random()) / N * count) * 2 : 0;
      let x, y;
      if (i % 3) {
        let t = Math.random() * per;
        if (t < c.w) { x = t; y = 0; } else if ((t -= c.w) < c.h) { x = c.w; y = t; } else if ((t -= c.h) < c.w) { x = t; y = c.h; } else { x = 0; y = t - c.w; }
      } else { x = 24 + Math.random() * (c.w - 48); y = rows[(i / 3 | 0) % rows.length]; }
      data.set([
        s.x + (hit[k] ?? 0) + Math.random() * 1.6, s.y + (hit[k + 1] ?? 0) + Math.random() * 1.6,
        c.x + x + (Math.random() - .5) * 3, c.y + y + (Math.random() - .5) * 3,
      ], i * STRIDE + 10);
    }
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }
  function frame(now) {
    raf = live ? requestAnimationFrame(frame) : 0;
    if (!born) born = last = now;
    const dt = Math.min(.1, (now - last) / 1000), t = (now - born) / 1000; last = now;
    // 주사율이 달라도 같은 빠르기로 따라온다
    const goal = clamp((scrollY - top) / span), follow = 1 - Math.exp(-dt * 11);
    p = p < 0 ? goal : Math.abs(goal - p) < .0002 ? goal : p + (goal - p) * follow;
    mouse.x += (mouse.tx - mouse.x) * (1 - Math.exp(-dt * 16)); mouse.y += (mouse.ty - mouse.y) * (1 - Math.exp(-dt * 16));
    mouse.on += (mouse.want - mouse.on) * (1 - Math.exp(-dt * 8));
    const m1 = ease(.07, .33, p), m2 = ease(.57, .8, p);
    show(0, 1 - ease(.05, .17, p), -60 * ease(.05, .2, p));
    show(1, ease(.26, .34, p) * (1 - ease(.54, .61, p)), 30 * (1 - ease(.26, .36, p)));
    show(2, ease(.72, .84, p), 34 * (1 - ease(.72, .86, p)));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(uni.res, W, H);
    gl.uniform4f(uni.wave, wave.x, wave.y, wave.w, wave.h);
    gl.uniform4f(uni.step4, t, clamp(t / 1.7), m1, m2);
    gl.uniform4f(uni.mouse, mouse.x, mouse.y, mouse.on, small ? 60 : 105);
    gl.uniform4f(uni.tune, dpr, 1 - .6 * ease(.82, .95, p), 1 - .6 * ease(.6, .85, p), wave.w / BARS);
    gl.drawArrays(gl.POINTS, 0, N);
  }
  const relayout = () => { queued ||= requestAnimationFrame(layout); };
  pin.addEventListener('pointermove', (e) => {
    const b = pin.getBoundingClientRect();
    mouse.tx = e.clientX - b.left; mouse.ty = e.clientY - b.top;
    if (mouse.on < .02) { mouse.x = mouse.tx; mouse.y = mouse.ty; }
    mouse.want = 1;
  }, { passive: true });
  pin.addEventListener('pointerleave', () => { mouse.want = 0; });
  // 그래픽카드가 도중에 끊기면 무대를 걷고 읽히는 글로 돌아간다
  canvas.addEventListener('webglcontextlost', () => {
    live = false; cancelAnimationFrame(raf); cancelAnimationFrame(queued); watch.disconnect(); sized.disconnect(); lang.disconnect();
    root.classList.remove('stage'); scenes.forEach((el) => el.removeAttribute('style'));
  });
  const sized = new ResizeObserver(relayout), lang = new MutationObserver(relayout);
  // 머리줄 뒤에 살짝 걸친 동안은 보이지 않으니 그리지 않는다
  let go = false; // 준비(warm)가 끝나야 움직이기 시작한다
  const run = () => { if (go && live && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const watch = new IntersectionObserver(([e]) => { live = e.isIntersecting; run(); }, { rootMargin: '-66px 0px 0px 0px' });
  layout();
  sized.observe(pin); lang.observe(root, { attributes: true, attributeFilter: ['lang'] }); watch.observe(section);
  document.fonts?.ready.then(relayout);
  document.fonts?.load('800 80px "Pretendard Intro"', slotWord.textContent).then(relayout).catch(() => {});
  // 글꼴이 늦게 와서 점 자리를 다시 잡느라 걸리지 않도록, 글꼴을 조금(최대 1.5초) 기다렸다가 움직인다
  const fonts = Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  Promise.all([warmed, fonts]).then(() => requestAnimationFrame(() => { go = true; run(); }));
}

/* ── 처음 그릴 때의 멈춤을 첫 화면이 멈춰 있는 동안 치른다 ───────── */
// 크롬은 새 꾸밈(번짐 · 그림자 · 사진 · 그라데이션)을 처음 그릴 때 그래픽카드용 그리는 법을 새로 만드느라 0.05~0.2초 멈춘다.
// 그대로 두면 처음 온 사람이 스크롤할 때마다 화면이 걸린다. 그래서 첫 화면 글자를 먼저 띄운 뒤(움직이는 것이 없을 때),
// 아래 구역을 실제 크기로 거의 투명하게(0.4%) 화면 위에 겹쳐 한 번 그리고 걷는다. 그다음에 점 움직임을 시작한다.
// 만든 그리는 법은 브라우저가 기억하므로 두 번째 방문부터는 준비할 것이 없다. 화면 읽기 프로그램 · 탭 이동에는 보이지 않는다.
const WARM_KEY = 'intro-warm', WARM_VER = '1'; // 꾸밈을 크게 바꾸면 숫자를 올린다(한 번 더 준비하게)
function warm() {
  let seen = false;
  try { seen = localStorage.getItem(WARM_KEY) === WARM_VER; } catch {}
  if (seen) return Promise.resolve(); // 이 브라우저는 이미 준비해 두었다
  return new Promise((ready) => {
    let host = null, n = 0;
    const finish = () => { host?.remove(); host = null; try { localStorage.setItem(WARM_KEY, WARM_VER); } catch {} ready(); };
    const done = () => (++n < 3 ? requestAnimationFrame(done) : finish());
    // 첫 화면이 한 번 그려진 다음 장면에 얹는다
    requestAnimationFrame(() => requestAnimationFrame(() => {
      // 첫 화면 무대의 뒷 장면(말 · 주문서)도 처음엔 숨어 있으니 같이 그린다
      const parts = [...(root.classList.contains('stage') ? $$('#story .scene:not(.scene-a)') : []), ...$$('main > section:not(.story), body > footer')];
      const vh = Math.max(320, innerHeight);
      host = document.createElement('div');
      host.className = 'warm'; host.setAttribute('aria-hidden', 'true'); host.inert = true;
      for (const el of parts) {
        for (let y = 0, h = el.offsetHeight; y < h; y += vh) { // 화면 한 장씩 잘라 모두 화면 안에 겹친다
          const c = el.cloneNode(true), slot = document.createElement('div');
          for (const x of [c, ...$$('[id], [name]', c)]) { x.removeAttribute('id'); x.removeAttribute('name'); }
          $$('[data-reveal]', c).forEach((x) => x.classList.add('is-in'));
          $$('.step-card', c).forEach((x) => x.classList.add('is-on'));
          slot.style.top = `${-y}px`;
          slot.append(c); host.append(slot);
        }
      }
      document.body.append(host);
      requestAnimationFrame(done);
    }));
  });
}

/* 화면 밖에 있는 구역의 반복 움직임은 멈춘다 */
function rest() {
  const io = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '80px 0px' });
  $$('main > section').forEach((el) => io.observe(el));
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
  let queued = 0; // 스크롤 신호가 한 장면에 여러 번 와도 한 번만 그린다
  addEventListener('scroll', () => { if (on) queued ||= requestAnimationFrame(() => { queued = 0; draw(); }); }, { passive: true });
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
  $$('[data-glow]').forEach((el) => {
    let at = null, queued = 0; // 마우스 신호가 한 장면에 여러 번 와도 한 번만 칠한다
    el.addEventListener('pointermove', (e) => {
      at = e;
      queued ||= requestAnimationFrame(() => {
        queued = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${at.clientX - r.left}px`); el.style.setProperty('--my', `${at.clientY - r.top}px`);
      });
    }, { passive: true });
  });
}

/* ── 시작 ── */
const warmed = warm(); // 움직임을 줄인 사람도 스크롤은 하므로 늘 한다
if (!calm) {
  root.classList.add('motion');
  story(warmed);
  rest();
  reveals();
  counters();
  steps();
}
carousel();
glow();
