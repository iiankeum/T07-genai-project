// 오른쪽 AI 채팅창의 너비를 좌우로 끌어서 바꾼다(넓은 화면에서만). 고른 너비는 이 브라우저에만 기억한다.
// · 채팅창 왼쪽 가장자리의 손잡이를 끈다. 두 번 누르면 원래 너비로 돌아간다. 키보드는 ← → (Home = 원래 너비).
// · 좁은 화면(920px 이하)은 채팅창이 서랍으로 뜨므로 손잡이를 감추고 너비도 건드리지 않는다.
const STORE = 'cn.agentWidth';
const VAR = '--agent-pane-width';
export const AGENT_MIN = 300;
export const AGENT_MAX = 760;
const CENTER_MIN = 420; // 가운데 작업 화면에 남겨 둘 너비
const STEP = 24;

/** 화면 너비와 왼쪽 메뉴 너비에 맞춰 채팅창 너비를 고른다. 숫자가 아니면 null. */
export function clampAgentWidth(width, viewport, side = 0) {
  const w = Number(width);
  if (!Number.isFinite(w) || w <= 0) return null;
  const room = Math.max(AGENT_MIN, Math.floor((Number(viewport) || 0) - (Number(side) || 0) - CENTER_MIN));
  return Math.round(Math.min(Math.max(w, AGENT_MIN), Math.min(AGENT_MAX, room)));
}

export function setupAgentResize({ pane = document.querySelector('.agent-pane'), root = document.documentElement } = {}) {
  if (!pane || pane.querySelector('.agent-resize')) return;
  const sideWidth = () => document.querySelector('.lnb')?.getBoundingClientRect().width || 0;
  const wide = () => window.matchMedia('(min-width: 921px)').matches;
  const handle = document.createElement('div');
  handle.className = 'agent-resize';
  handle.setAttribute('role', 'separator');
  handle.setAttribute('aria-orientation', 'vertical');
  handle.setAttribute('aria-label', '채팅창 너비 조절 (끌어서 바꾸기 · 두 번 눌러 원래대로)');
  handle.title = '끌어서 채팅창 너비 바꾸기 · 두 번 눌러 원래대로';
  handle.tabIndex = 0;
  pane.prepend(handle);

  let chosen = null; // 사용자가 고른 너비(없으면 CSS 기본값)
  const apply = (width) => {
    const w = clampAgentWidth(width, window.innerWidth, sideWidth());
    if (w) root.style.setProperty(VAR, w + 'px'); else root.style.removeProperty(VAR);
    handle.setAttribute('aria-valuenow', String(w || Math.round(pane.getBoundingClientRect().width)));
    return w;
  };
  const remember = (width) => {
    chosen = width;
    try { if (width) localStorage.setItem(STORE, String(width)); else localStorage.removeItem(STORE); } catch { /* 저장 못 해도 지금은 적용 */ }
  };
  const reset = () => { remember(null); apply(null); };

  try { chosen = clampAgentWidth(localStorage.getItem(STORE), window.innerWidth, sideWidth()); } catch { chosen = null; }
  if (chosen && wide()) apply(chosen);

  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !wide()) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    document.body.classList.add('agent-resizing');
    const move = (e) => { const w = apply(window.innerWidth - e.clientX); if (w) chosen = w; };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      document.body.classList.remove('agent-resizing');
      if (chosen) remember(chosen);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
  handle.addEventListener('dblclick', reset);
  handle.addEventListener('keydown', (event) => {
    if (!wide()) return;
    if (event.key === 'Home') { event.preventDefault(); reset(); return; }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const now = pane.getBoundingClientRect().width;
    const w = apply(now + (event.key === 'ArrowLeft' ? STEP : -STEP)); // 손잡이가 왼쪽에 있어 ← 가 넓히기
    if (w) remember(w);
  });
  // 창 크기가 바뀌면 고른 너비를 그 화면에 맞게 다시 고른다. 좁은 화면에서는 값을 떼어 서랍 너비를 그대로 둔다.
  window.addEventListener('resize', () => { if (!chosen) return; if (wide()) apply(chosen); else root.style.removeProperty(VAR); });
}
