// 상태 페이지: /api/status 를 30초마다 읽어 그린다.
const $ = (id) => document.getElementById(id);
const SERVICES = {
  web: ['아차 사이트', '화면을 열고 녹음을 올리는 곳입니다.'],
  worker: ['받아쓰기 일꾼', '올린 녹음을 잘라 엔비디아로 보냅니다. 멈추면 녹음이 줄을 서서 기다립니다.'],
  nvidia: ['엔비디아 받아쓰기', '통화 소리를 글로 바꾸는 외부 AI 입니다.'],
  ai: ['주문 카드 AI', '받아쓴 글에서 거래처 · 차종 · 품목을 뽑습니다.'],
  parts: ['부품 전문가', '차대번호로 품번과 도면을 찾는 외부 서비스입니다.'],
};
const WORD = { ok: '정상', slow: '느림', down: '안 됨', unknown: '확인 중', off: '꺼 둠' };
const PATH = {
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  slow: '<path d="M12 6v7.5M12 17.6v.4"/>',
  down: '<path d="M7 7l10 10M17 7L7 17"/>',
  unknown: '<path d="M6.5 12h.01M12 12h.01M17.5 12h.01"/>',
  off: '<path d="M7 12h10"/>',
};
const icon = (state) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATH[state] || PATH.unknown}</svg>`;
const took = (ms) => (ms == null ? '' : ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}초`);
const clock = (t) => new Date(t).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
const span = (sec) => (sec >= 86400 ? `${Math.floor(sec / 86400)}일` : sec >= 3600 ? `${Math.floor(sec / 3600)}시간` : `${Math.max(1, Math.floor(sec / 60))}분`);
const cellOf = (h) => (h.ok + h.bad === 0 ? 'none' : h.bad === 0 ? 'ok' : h.bad * 2 > h.ok + h.bad ? 'down' : 'slow');

function overall(state, title, text) {
  $('overall').dataset.state = state;
  $('overallTitle').textContent = title;
  $('overallText').textContent = text;
}

// 파형 막대 높이(%). 다섯 기능을 잇는 한 줄의 소리로 보이게 자리(n)로만 정한다. 안 되면 납작하다.
const BARS = 22;
function wave(state, at) {
  const alive = state === 'ok' || state === 'slow';
  return Array.from({ length: BARS }, (_, i) => {
    const n = at * BARS + i;
    const loud = 0.5 + 0.5 * Math.sin(n / 5.2 - 1) * Math.cos(n / 13);
    const h = alive ? 10 + 86 * loud * (0.45 + 0.55 * Math.abs(Math.sin(n * 2.4))) : 4;
    return `<i style="height:${h.toFixed(0)}%;animation-delay:${(-n * 0.11).toFixed(2)}s"></i>`;
  }).join('');
}
const RING = 2 * Math.PI * 44;

function draw(s, myMs) {
  const hourName = (i) => new Date(Date.parse(s.from) + i * 3600_000).toLocaleString('ko-KR', { day: 'numeric', hour: 'numeric' });
  const named = (state) => s.services.filter((x) => x.state === state).map((x) => SERVICES[x.key][0]);
  const down = named('down');
  const slow = named('slow');
  const unknown = named('unknown');
  if (s.server.state !== 'ok') slow.push('서버 컴퓨터');
  if (down.length) overall('down', '일부 기능이 안 됩니다', `지금 안 되는 것: ${down.join(', ')}`);
  else if (slow.length) overall('slow', '되지만 평소보다 느립니다', `느리거나 여유가 없는 것: ${slow.join(', ')}`);
  else if (unknown.length) overall('unknown', '일부를 확인하고 있습니다', `확인 중: ${unknown.join(', ')}. 나머지는 정상입니다.`);
  else overall('ok', '모두 정상입니다', '지금 확인하는 기능이 모두 잘 됩니다.');
  $('checked').textContent = `${clock(s.now)} 기준 · 지금 보는 기기에서 응답까지 ${took(myMs)} · 30초마다 새로 고침`;

  $('line').innerHTML = s.services.map((x, i) => {
    const extra = x.queue ? (x.queue.waiting + x.queue.working ? `처리 중 ${x.queue.working} · 대기 ${x.queue.waiting}` : '밀린 녹음 없음') : took(x.ms);
    return `<li data-state="${x.state}"><div class="wave" aria-hidden="true">${wave(x.state, i)}</div>
      <div><span class="name">${SERVICES[x.key][0]}</span><span class="state">${icon(x.state)}${WORD[x.state]}</span><span class="took">${extra}</span></div></li>`;
  }).join('');

  $('rows').innerHTML = s.services.filter((x) => x.state !== 'off').map((x) => {
    const [name, what] = SERVICES[x.key];
    const ok = x.hours.reduce((a, h) => a + h.ok, 0);
    const all = ok + x.hours.reduce((a, h) => a + h.bad, 0);
    const cells = x.hours.map((h, i) => {
      const tip = h.ok + h.bad ? `${hourName(i)}\n${h.ok + h.bad}번 확인, ${h.bad ? `${h.bad}번 실패` : '모두 정상'}${h.ms == null ? '' : `\n평균 ${took(h.ms)}`}` : `${hourName(i)}\n기록 없음`;
      return `<i data-cell="${cellOf(h)}" data-tip="${tip}"></i>`;
    }).join('');
    return `<li><div><span class="name">${name}</span><div class="what">${what}</div></div>
      <div><div class="cells" aria-hidden="true">${cells}</div><div class="count">${all ? `${all.toLocaleString()}번 확인, ${ok === all ? '모두 정상' : `${(all - ok).toLocaleString()}번 실패`}` : '아직 쌓인 기록이 없습니다'}</div></div></li>`;
  }).join('');

  $('serverText').textContent = `${s.server.upSec === null ? '서버 가동 시간은 확인할 수 없습니다.' : `${span(s.server.upSec)}째 켜져 있습니다.`} 쓰는 양이 90%를 넘으면 느려질 수 있습니다.`;
  $('dials').innerHTML = [['CPU', s.server.cpu], ['메모리', s.server.memory], ['저장 공간', s.server.disk]]
    .filter(([, v]) => v != null)
    .map(([n, v]) => `<div class="dial"${v >= 90 ? ' data-high' : ''}><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>${v > 0 ? `<circle cx="50" cy="50" r="44" stroke-dasharray="${((RING * v) / 100).toFixed(1)} ${RING.toFixed(1)}"/>` : ''}</svg><b>${v}%</b><span>${n}</span></div>`).join('');

  const web = s.services.find((x) => x.key === 'web');
  const timed = web.hours.map((h) => h.ms).filter((v) => v != null);
  const max = Math.max(...timed, 1);
  $('speedText').textContent = timed.length ? `한 시간 평균입니다. 24시간 중 가장 느렸던 시간대가 ${took(max)}입니다.` : '첫 확인을 기다리고 있습니다.';
  $('chart').innerHTML = `<div class="echo" role="img" aria-label="최근 24시간 시간별 평균 응답 속도">${web.hours.map((h, i) =>
    `<span data-tip="${hourName(i)}\n${h.ms == null ? '기록 없음' : `평균 ${took(h.ms)}`}">${h.ms == null ? '<i class="no"></i>' : `<i style="height:${Math.max(4, (100 * h.ms) / max)}%"></i>`}</span>`).join('')}</div>
    <div class="axis"><span>${hourName(0)}</span><span>지금</span></div>`;
}

async function refresh() {
  const started = performance.now();
  try {
    const res = await fetch('/api/status', { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(String(res.status));
    const body = await res.json();
    draw(body, Math.round(performance.now() - started));
  } catch {
    overall('down', '아차 서버가 대답하지 않습니다', '인터넷 연결을 먼저 확인해 주세요. 30초 뒤 다시 확인합니다.');
    if ($('rows').children.length) $('checked').textContent = '아래는 마지막으로 확인한 내용입니다.';
  }
}

const tip = $('tip');
document.addEventListener('pointerover', (e) => {
  const at = e.target.closest?.('[data-tip]');
  tip.hidden = !at;
  if (!at) return;
  tip.textContent = at.dataset.tip;
  const r = at.getBoundingClientRect();
  tip.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2), innerWidth - tip.offsetWidth - 8)}px`;
  tip.style.top = `${r.top - tip.offsetHeight - 8}px`;
});
document.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
