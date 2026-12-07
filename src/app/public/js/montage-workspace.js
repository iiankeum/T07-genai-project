import { api, getMeta } from './api.js';
import { isSampleBrowsing } from './demo-worker.js';
import { html, render } from './ui.js';
import { setupIntake } from './montage-intake.js';
import { setupAgent } from './montage-agent.js';
import { initOperations } from './montage-operations.js';
import { createOrders } from './montage-orders.js';
import { renderDashboard } from './montage-dashboard.js';
import { guestLandingRedirect } from './guest-landing.js';
import accountPage from './pages/account.js';
import trialPage from './pages/trial.js';
import legalPage from './pages/legal.js';

const $ = (id) => document.getElementById(id);
const canvas = $('centerCanvas');
const routePaths = {
  home: '/',
  dashboard: '/dashboard',
  orders: '/calls',
  calendar: '/calendar',
  vehicles: '/vehicles',
  knowledge: '/knowledge',
};
let operations,
  orders,
  intake,
  agent,
  appMeta,
  workspaceReady = false,
  hashBound = false,
  activeCleanup = null,
  noticeTimer,
  timer,
  renderSeq = 0;
function route() {
  const hasHashPath = location.hash.length > 1;
  const [rawHashPath, hashQuery] = location.hash.slice(1).split('?');
  const cleanPathname = (location.pathname || '/').replace(/\/+$/, '') || '/';
  const path = hasHashPath ? (rawHashPath || '') : (cleanPathname === '/app' || cleanPathname === '/index.html' ? '' : cleanPathname);
  const query = hasHashPath ? hashQuery : location.search.slice(1);
  const params = new URLSearchParams(query);
  const queryObj = Object.fromEntries(params);
  if (['/login', '/signup', '/verify', '/password/reset', '/reset', '/workspaces'].includes(path)) {
    return { name: 'account', path, params, query: queryObj, isAuthPublic: true };
  }
  if (path.startsWith('/invite/') && path.length > 8) {
    let token = path.slice(8);
    try { token = decodeURIComponent(token); } catch { /* keep raw */ }
    return { name: 'account', path, params, query: queryObj, routeParams: { token }, isAuthPublic: true };
  }
  if (path === '/trial') return { name: 'trial', path, params, query: queryObj, isAuthPublic: true };
  if (path === '/terms' || path === '/privacy') return { name: 'legal', path, params, query: queryObj, isAuthPublic: true };
  if (!path || path === '/' || path === '/today') return { name: 'home', params };
  if (path === '/live' || path === '/upload')
    return { name: 'home', intake: path === '/live' ? 'recordBtn' : 'openUploadBtn', params };
  if (path === '/assistant' || path === '/ask')
    return { name: params.has('call') ? 'orders' : 'home', callId: params.get('call'), ask: true, params };
  if (path === '/glossary') return { name: 'knowledge', params };
  if (path === '/customers') return { name: 'vehicles', params };
  if (path === '/calls' && params.get('recording') === '1') return { name: 'orders', recording: true, params };
  if (path === '/board') return { name: 'orders', view: 'board', params };
  if (path.startsWith('/calls/')) {
    try {
      return { name: 'orders', callId: decodeURIComponent(path.slice(7)), params };
    } catch {
      return { name: 'orders', params };
    }
  }
  for (const [name, value] of Object.entries(routePaths)) if (value === path) return { name, params };
  return null;
}
function navigate(name, values = {}) {
  const query = new URLSearchParams(values);
  location.hash = (routePaths[name] || '/') + (query.size ? '?' + query : '');
}
function openCall(id, tab = 'card', seconds) {
  const p = new URLSearchParams();
  if (tab !== 'card') p.set('tab', tab);
  if (seconds != null && Number.isFinite(Number(seconds))) p.set('t', seconds);
  const hash = '#/calls/' + encodeURIComponent(id) + (p.size ? '?' + p : '');
  if (hash === location.hash) void draw();
  else location.hash = hash;
}
export function notify(message, undo) {
  clearTimeout(noticeTimer);
  $('snackbarText').textContent = message;
  const action = $('snackbarUndo');
  action.style.display = typeof undo === 'function' ? '' : 'none';
  action.onclick = () => {
    $('snackbar').classList.remove('show');
    Promise.resolve(undo()).catch((e) => notify(e.message));
  };
  $('snackbar').classList.add('show');
  noticeTimer = setTimeout(() => $('snackbar').classList.remove('show'), 5000);
}
async function refreshCounts() {
  const [counts, pending, dash] = await Promise.allSettled([
    operations?.counts(),
    api.get('/api/calls', { status: 'draft', limit: 1 }),
    api.get('/api/operations/dashboard/badge'),
  ]);
  if (counts.status === 'fulfilled' && counts.value) {
    $('lnbTaskCount').textContent = counts.value.tasks ?? '–';
    $('lnbGlossaryCount').textContent = counts.value.glossary ?? '–';
  }
  if (pending.status === 'fulfilled') $('lnbPendingOrders').textContent = pending.value.total;
  const alertEl = $('lnbAlertCount');
  if (alertEl && dash.status === 'fulfilled') {
    const overdue = dash.value?.overdueCallbackCount ?? 0;
    alertEl.textContent = overdue;
    alertEl.hidden = overdue <= 0;
  }
}
function showError(root, error) {
  render(
    root,
    html`<section class="wds-card workspace-empty">
      <p>${error.message}</p>
      <button type="button" class="wds-btn wds-btn-outlined wds-btn-sm">다시 시도</button>
    </section>`,
  );
  root.querySelector('button').onclick = () => location.reload();
}
function closePanels() {
  document.body.classList.remove('nav-open', 'agent-open');
  $('mobileNav').setAttribute('aria-expanded', 'false');
  $('mobileAgent').setAttribute('aria-expanded', 'false');
}
async function draw() {
  const next = route();
  if (!next) {
    location.replace('/workspace-tools.html' + location.search + location.hash);
    return;
  }
  const seq = ++renderSeq;
  if (typeof activeCleanup === 'function') {
    try { activeCleanup(); } catch { /* ignore cleanup error */ }
    activeCleanup = null;
  }
  closePanels();
  if (next.isAuthPublic) {
    orders?.leave();
    intake?.abort?.();
    document.body.classList.add('auth-mode');
    const backHref = appMeta?.access && !appMeta.demo ? '/#/' : '/';
    const backLabel = appMeta?.access && !appMeta.demo ? '내 작업공간으로' : '메인으로';
    render(
      canvas,
      html`<div class="auth-shell">
        <header class="auth-topbar">
          <a class="auth-brand" href="/">
            <img src="/assets/ahcha-logo-original.jpeg" width="32" height="32" alt="">
            <span>아차</span>
          </a>
          <a class="auth-back-link" href="${backHref}">${backLabel}</a>
        </header>
        <div class="auth-host"></div>
      </div>`,
    );
    const host = canvas.querySelector('.auth-host');
    const mod = next.name === 'trial' ? trialPage : next.name === 'legal' ? legalPage : accountPage;
    try {
      const cleanup = await mod.mount(host, {
        path: next.path,
        params: next.routeParams || {},
        query: next.query || {},
        meta: appMeta,
      });
      if (seq === renderSeq && typeof cleanup === 'function') activeCleanup = cleanup;
      else if (typeof cleanup === 'function') cleanup();
      if (seq === renderSeq) $('view').scrollTop = 0;
    } catch (error) {
      if (seq === renderSeq) showError(host, error);
    }
    return;
  }
  if (!workspaceReady) {
    await bootWorkspace();
    return;
  }
  document.body.classList.remove('auth-mode');
  document.querySelectorAll('.lnb-item').forEach((b) => {
    b.classList.toggle('active', b.dataset.route === next.name);
    if (b.dataset.route === next.name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  orders.leave(next.callId);
  const page = document.createElement('div');
  canvas.replaceChildren(page);
  $('view').focus({ preventScroll: true });
  page.textContent = '불러오는 중…';
  const label = {
    home: '오늘의 홈 · 할일',
    dashboard: '운영 현황',
    orders: '통화 · 주문',
    calendar: '일정',
    vehicles: '차량 · 고객',
    knowledge: '공유 지식',
  }[next.name];
  agent({ route: next.name, callId: next.callId || null, view: next.view, label });
  try {
    if (next.recording && intake?.mount) intake.mount(page);
    else if (next.name === 'dashboard') await renderDashboard({ api, openCall, notify, navigate, refreshCounts }, page);
    else if (next.name === 'orders') await orders.render(next, page);
    else await operations.render(next.name, page, next.params);
    if (seq !== renderSeq) return;
    $('view').scrollTop = 0;
    if (next.intake) $(next.intake).click();
    if (next.ask) {
      if (window.matchMedia('(max-width:920px)').matches) $('mobileAgent').click();
      if (next.params.has('q'))
        $('agentInput').value = next.params.get('q').slice(0, $('agentInput').maxLength);
      $('agentInput').focus();
    }
  } catch (error) {
    if (seq === renderSeq) showError(page, error);
  }
}
function renderAccountEntry(meta) {
  const slot = $('lnbAccount');
  if (!slot) return;
  if (meta.demo) {
    render(
      slot,
      html`<div class="lnb-account-actions">
        <a class="wds-btn wds-btn-outlined wds-btn-sm" href="#/login">로그인</a>
        ${meta.signupAvailable !== false ? html`<a class="wds-btn wds-btn-primary-soft wds-btn-sm" href="#/signup">회원가입</a>` : ''}
      </div>`,
    );
    return;
  }
  const userName = meta.access?.user?.name || '내 계정';
  const roleLabel = { admin: '관리자', reception: '접수', shipping: '출고', viewer: '열람' }[meta.access?.role] || '';
  render(
    slot,
    html`<a class="lnb-account-user" href="#/workspaces" title="작업공간 전환 및 계정 관리">
      <span class="lnb-account-name">${userName}</span>
      <span class="lnb-account-meta">${roleLabel ? `${roleLabel} · ` : ''}작업공간</span>
    </a>`,
  );
}
function workerStatus(meta) {
  const pill = document.querySelector('.server-pill');
  const browsing = isSampleBrowsing(meta);
  pill.lastElementChild.textContent = meta.worker?.online ? '연결됨' : browsing ? '예시 둘러보기' : '연결 대기';
  pill.title = browsing ? '새 녹음은 받아쓰기 PC에 연결되면 처리합니다.' : '';
  pill.querySelector('.server-dot').style.background = meta.worker?.online ? '' : 'var(--label-assistive)';
}
function bindHashOnce() {
  if (hashBound) return;
  hashBound = true;
  const skip = document.querySelector('.workspace-skip');
  if (skip) {
    skip.onclick = (e) => {
      e.preventDefault();
      $('view').focus();
    };
  }
  window.addEventListener('hashchange', () => { void draw(); });
  for (const event of ['ahmatda:session-expired', 'ahmatda:workspace-changed'])
    window.addEventListener(event, () => location.reload(), { once: true });
  window.addEventListener('ahmatda:explicit-logout', (event) => {
    // 같은 탭의 인증 화면(#/workspaces) 로그아웃은 서버 응답 후 account.js가 이동하고, 다른 탭의 로그아웃은 즉시 새로고침한다.
    if (event.detail?.remote || !document.body.classList.contains('auth-mode')) location.reload();
  });
}
let bootPromise = null;
async function bootWorkspace() {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    const meta = appMeta || await getMeta(true);
    appMeta = meta;
    if (!Object.hasOwn(meta, 'access')) throw new Error('작업공간에 연결할 수 없습니다.');
    if (!meta.access) {
      const account = await api.get('/api/auth/me');
      const currentAfter = route();
      if (!currentAfter) {
        location.replace('/workspace-tools.html' + location.search + location.hash);
        return;
      }
      if (currentAfter.isAuthPublic) return;
      const redirect = guestLandingRedirect({
        meta,
        account,
        hash: location.hash,
        search: location.search,
        hostname: location.hostname,
        pathname: location.pathname,
      });
      if (redirect) {
        if (redirect.startsWith('/#')) {
          history.replaceState(null, '', redirect);
          bindHashOnce();
          await draw();
          return;
        }
        location.replace(redirect);
        return;
      }
      return;
    }
    const currentNow = route();
    if (!currentNow) {
      location.replace('/workspace-tools.html' + location.search + location.hash);
      return;
    }
    if (currentNow.isAuthPublic) return;
    const redirect = guestLandingRedirect({
      meta,
      hash: location.hash,
      search: location.search,
      hostname: location.hostname,
      pathname: location.pathname,
    });
    if (redirect) {
      location.replace(redirect);
      return;
    }
    if (!workspaceReady) {
      const workspaceLabel = document.querySelector('.lnb-section-label');
      workspaceLabel.textContent = meta.access.workspace?.name || '워크스페이스';
      const ctx = { api, meta, openCall, notify, navigate, refreshCounts };
      const ops = await initOperations(ctx);
      operations = ops;
      orders = createOrders({ ...ctx, operations });
      agent = setupAgent(ctx);
      intake = setupIntake(ctx);
      workerStatus(meta);
      renderAccountEntry(meta);
      timer = setInterval(async () => {
        if (!document.hidden) {
          const latest = await getMeta(true);
          if (!latest.worker) return;
          meta.worker = latest.worker;
          workerStatus(meta);
        }
      }, 30000);
      window.addEventListener('pagehide', () => clearInterval(timer), { once: true });
      if (meta.demo) {
        fetch('/api/demo-visit' + (location.search || ''), { method: 'POST', credentials: 'same-origin' }).catch(() => {});
        const notice = document.createElement('small');
        notice.className = 'typo-caption-1';
        notice.textContent = '가짜 통화 체험 공간';
        document.querySelector('.lnb-footer').prepend(notice);
      }
      $('brandHome').onclick = () => navigate('home');
      $('brandHome').setAttribute('role', 'button');
      $('brandHome').tabIndex = 0;
      $('brandHome').onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate('home');
        }
      };
      for (const [id, klass] of [
        ['mobileNav', 'nav-open'],
        ['mobileAgent', 'agent-open'],
      ]) {
        $(id).onclick = () => {
          const open = !document.body.classList.contains(klass);
          closePanels();
          document.body.classList.toggle(klass, open);
          $(id).setAttribute('aria-expanded', String(open));
        };
      }
      document.querySelectorAll('[data-route]').forEach(
        (b) =>
          (b.onclick = () => {
            closePanels();
            navigate(b.dataset.route);
          }),
      );
      document
        .querySelectorAll('[data-close-modal]')
        .forEach((b) => b.addEventListener('click', () => $(b.dataset.closeModal).classList.remove('open')));
      document.querySelectorAll('.modal-backdrop').forEach((b) =>
        b.addEventListener('click', (e) => {
          if (e.target === b) b.classList.remove('open');
        }),
      );
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          document.querySelectorAll('.modal-backdrop.open').forEach((b) => b.classList.remove('open'));
          closePanels();
        }
      });
      workspaceReady = true;
    }
    bindHashOnce();
    const afterReady = route();
    if (afterReady?.isAuthPublic) return;
    await draw();
    void refreshCounts();
  })().finally(() => { bootPromise = null; });
  return bootPromise;
}
async function start() {
  const initial = route();
  if (!initial) {
    location.replace('/workspace-tools.html' + location.search + location.hash);
    return;
  }
  appMeta = await getMeta(true);
  if (!Object.hasOwn(appMeta, 'access')) throw new Error('작업공간에 연결할 수 없습니다.');
  bindHashOnce();
  const latest = route();
  if (!latest) {
    location.replace('/workspace-tools.html' + location.search + location.hash);
    return;
  }
  if (latest.isAuthPublic) {
    await draw();
    return;
  }
  await bootWorkspace();
}
start().catch((e) => showError(canvas, e));
