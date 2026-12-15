import { speakerIdentity, SPEAKER_LABELS } from './transcript-speakers.js';
import { orderReviewCopy } from './card-review-copy.js';
import { orderQuestions, remainingQuestions } from './order-questions.js';
import { html, render, copyText, esc, fmtSec, fmtWhen, highlight } from './ui.js';
import { orderList } from './montage-orders-template.js';
import { changedTerm } from './transcript-correction.js';
import { orderTranscriptMarks } from './montage-order-highlights.js';
import {
  createLoopState,
  clearLoop,
  clampSeek,
  nextPlaybackSpeed,
  setLoopStart,
  setLoopEnd,
  setSegmentLoop,
  shouldWrapLoop,
  loopPercentRange,
} from './audio-loop.js';

const labels = { draft: '검토 대기', confirmed: '주문 확정', shipped: '출고 완료', cancelled: '취소' };
const fields = {
  customer: '거래처',
  contact: '연락처',
  carModel: '차종',
  plate: '차량번호',
  due: '납기',
  delivery: '배송 요청',
  note: '메모',
  quoteAmount: '안내 견적 (원)',
};
const priceLabel = (c) =>
  c?.quoteAmount == null ? '견적 미정' : c.quoteAmount.toLocaleString('ko-KR') + '원';
const listSize = 40;
const itemTitle = (item) => [item.part || item.partNo, item.side].filter(Boolean).join(' ');
function displayRow(call) {
  const c = call.card;
  const row = {
    id: call.id,
    title: call.title,
    carModel: c?.carModel,
    plate: c?.plate,
    phone: call.callerNumber || c?.contact || call.customer || '발신번호 미확인',
    itemTitle: c?.items?.map(itemTitle).filter(Boolean).join(', ') || call.title,
    itemSpec: call.summary || c?.note,
    date: fmtWhen(call.recordedAt),
    status: labels[c?.status] || call.statusLabel,
    delivery: c?.due || c?.delivery,
    priceLabel: priceLabel(c),
  };
  return {
    ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, esc(v)])),
    aiReviewed: c?.status !== 'draft',
    price: c?.quoteAmount,
  };
}
const toolbar = (params, total, offset) =>
  html`<form class="orders-toolbar" data-search>
    <input
      aria-label="통화 검색"
      name="q"
      value="${params.get('q')}"
      placeholder="거래처, 부품, 통화 내용 검색"
    /><button class="wds-btn wds-btn-outlined wds-btn-sm">검색</button
    ><span class="typo-caption-1">${total}건</span
    ><button
      type="button"
      data-page="${Math.max(0, offset - listSize)}"
      class="wds-chip"
      ${offset ? '' : 'disabled'}
    >
      이전</button
    ><button
      type="button"
      data-page="${offset + listSize}"
      class="wds-chip"
      ${offset + listSize < total ? '' : 'disabled'}
    >
      다음
    </button>
  </form>`;
const detailLink = (id) => '/workspace-tools.html#/calls/' + encodeURIComponent(id);
function itemInputs(item) {
  return html`<fieldset class="edit-item" data-item-id="${item.id}">
    <legend>품목</legend>
    ${[
      ['part', '부품명'],
      ['partNo', '품번'],
      ['side', '방향'],
      ['qty', '수량'],
    ].map(
      ([key, label]) =>
        html`<label
          >${label}<input
            data-item-field="${key}"
            value="${item[key]}"
            type="${key === 'qty' ? 'number' : 'text'}"
            min="1"
        /></label>`,
    )}
    <button type="button" class="wds-chip" data-action="removeItem">품목 삭제</button>
  </fieldset>`;
}
function questionPanel(questions, active, editing) {
  if (!questions.length) return '';
  return html`<section class="order-questions" aria-label="다시 물어볼 내용">
    <div class="order-actions">
      <h3>다시 물어볼 내용 · ${questions.length}건</h3>
      ${active && !editing ? html`<button type="button" data-action="copyQuestions" class="wds-btn wds-btn-outlined wds-btn-sm">질문만 복사</button>` : ''}
    </div>
    ${active ? html`<p class="typo-caption-1">${editing
      ? '답변을 주문에 반영하고 체크하세요. 저장하면 체크한 질문이 목록에서 빠집니다.'
      : '답변을 받으면 편집에서 주문 내용과 함께 저장하세요.'}</p>` : ''}
    ${editing ? questions.map(({ text }, index) => html`<label>
      <input type="checkbox" data-answered="${index}" /><span>${text}</span>
    </label>`) : html`<ul>${questions.map(({ text }) => html`<li>${text}</li>`)}</ul>`}
    ${active && !editing ? html`<button type="button" data-action="answerQuestions" class="wds-chip">답변 반영</button>` : ''}
  </section>`;
}
function cardPanel(call, canEdit, canShip, editing, workerOnline) {
  const c = call.card;
  if (!c)
    return html`<div class="workspace-empty">
      <h2>${call.statusLabel}</h2>
      <p>
        ${call.error || (call.status === 'queued' && !workerOnline
          ? '녹음을 접수했습니다. 받아쓰기 PC가 연결되면 자동으로 시작합니다.'
          : call.status === 'ready' ? '주문카드가 없습니다.' : '처리가 끝나면 이 통화에 주문카드가 표시됩니다.')}
      </p>
      ${call.status === 'queued' && !workerOnline ? html`<a class="wds-btn wds-btn-outlined wds-btn-sm" href="/workspace-tools.html#/settings">받아쓰기 연결 확인</a>` : ''}
      ${canEdit && call.status === 'failed' ? html`<button class="wds-btn wds-btn-outlined" data-action="retry">다시 처리</button>` : ''}
    </div>`;
  const active = canEdit && c.status === 'draft';
  const questions = orderQuestions(c.askBack);
  const editForm =
    editing && active
      ? html`<form data-edit class="card-edit-grid">
          ${Object.entries(fields).map(([key, label]) => html`<label>${label}<input name="${key}" value="${c[key]}" type="${key === 'quoteAmount' ? 'number' : 'text'}" min="0" step="1" /></label>`)}
          <div class="edit-items" data-items>${c.items.map(itemInputs)}</div>
          ${questionPanel(questions, active, true)}
          <div class="order-actions">
            <button type="button" data-action="addItem" class="wds-chip">품목 추가</button
            ><button class="wds-btn wds-btn-primary wds-btn-sm">저장</button
            ><button type="button" data-action="cancelEdit" class="wds-btn wds-btn-ghost wds-btn-sm">
              닫기
            </button>
          </div>
        </form>`
      : '';
  return html`<div class="order-document">
    <div class="order-heading">
      <div>
        <h2 class="typo-title-3 tnum">${c.carModel || call.customer || call.callerNumber || call.title}
          ${c.plate ? html`<span class="wds-badge wds-badge-neutral vehicle-plate">${c.plate}</span>` : ''}
        </h2>
        <p>${[c.customer, call.callerNumber, c.callType].filter(Boolean).join(' · ')}</p>
      </div>
      <label class="typo-caption-1"
        >상태
        <select class="status-select" aria-label="주문 상태 변경" data-status ${editing ? 'disabled' : ''}>
          <option value="">${labels[c.status] || c.statusLabel}</option>
          ${(
            {
              draft: canEdit
                ? [
                    ['confirm', '주문 확정'],
                    ['cancel', '주문 취소'],
                  ]
                : [],
              confirmed: [
                ...(canShip ? [['ship', '출고 완료']] : []),
                ...(canEdit
                  ? [
                      ['reopen', '확정 취소'],
                      ['cancel', '주문 취소'],
                    ]
                  : []),
              ],
              shipped: canShip ? [['unship', '출고 되돌리기']] : [],
              cancelled: canEdit ? [['reopen', '검토 다시 열기']] : [],
            }[c.status] || []
          ).map(([value, label]) => html`<option value="${value}">${label}</option>`)}
        </select></label
      >${active && !editing ? html`<button type="button" data-action="edit" class="wds-chip">편집</button>` : ''}
    </div>
    ${editForm}
    <div class="summary-grid">
      ${[
    ['문의 품목', c.items.map(itemTitle).filter(Boolean).join(', ') || '품목 미확인', c.note],
    ['안내 견적', priceLabel(c), c.quoteAmount == null ? '금액 확인 후 입력' : c.edited.includes('quoteAmount') ? '담당자가 입력한 금액' : c.evidence?.quoteAmount?.quote || '저장된 안내 금액'],
    ['예상 납기 · 일정', c.due || '일정 미정', c.delivery],
  ].map(
    ([title, value, note]) =>
      html`<div>
        <div class="typo-caption-1">${title}</div>
        <strong>${value}</strong>
        <p class="typo-caption-1">${note}</p>
      </div>`,
  )}
    </div>
    <div class="ai-review-banner ${c.status === 'confirmed' || c.status === 'shipped' ? 'confirmed' : ''}">
      <div>
        <strong>${c.status === 'draft' ? '주문카드 검토가 필요합니다' : labels[c.status]}</strong>
        <div class="typo-caption-1">
          ${c.aiError || (c.status === 'draft'
            ? c.unsure.length || questions.length
              ? `담당자 확인 ${c.unsure.length}건 · 답변 대기 ${questions.length}건`
              : '통화 원음과 주문 내용을 살펴본 뒤 확정하세요.'
            : '')}
        </div>
      </div>
      <div class="order-actions">
        ${active && !editing ? html`<button class="wds-btn wds-btn-outlined wds-btn-sm" data-tab="transcript">전사 확인</button><button class="wds-btn wds-btn-primary wds-btn-sm" data-action="confirm">주문카드 확정</button>` : ''}${canShip && c.status === 'confirmed' ? html`<button class="wds-btn wds-btn-primary wds-btn-sm" data-action="ship">출고 완료</button>` : ''}
      </div>
    </div>
    ${
    c.unsure.length
      ? html`<section>
          <h3>확인할 항목</h3>
          ${c.unsure.map((w) => html`<div class="detail-row"><span>${orderReviewCopy(w)}</span>${active && !editing ? html`<button class="wds-chip" data-review="${w.id}">확인했어요</button>` : ''}</div>`)}
        </section>`
      : ''
  }
    ${editing ? '' : questionPanel(questions, active, false)}
    <section>
      <h3>통화 추출 내역</h3>
      ${
    c.items.length
      ? c.items.map(
          (item, i) =>
            html`<div class="detail-row">
              <div>
                <strong>${itemTitle(item) || '품목 ' + (i + 1)}</strong>
                <p class="typo-label-2">${item.quote || item.partNo}</p>
              </div>
              <span>${item.qty == null ? '수량 미확인' : item.qty + '개'}</span
              >${item.at != null && call.hasAudio ? html`<button class="ts-chip" data-seek="${item.at}">▶ ${fmtSec(item.at)}</button>` : ''}
            </div>`,
        )
      : html`<p class="typo-label-2">추출된 품목이 없습니다.</p>`
  }
    </section>
    <div class="order-actions">
      <a class="wds-btn wds-btn-outlined wds-btn-sm" href="${detailLink(call.id)}">근거 · 변경 기록 상세</a
      >${active && !editing ? html`<button class="wds-btn wds-btn-ghost wds-btn-sm" data-action="reextract">AI로 다시 정리</button>` : ''}
    </div>
  </div>`;
}
function transcriptPanel(call, canEdit) {
  const marked = text => highlight(text, orderTranscriptMarks(text, call.card));
  if (!call.segments.length)
    return html`<div class="workspace-empty">${call.transcript ? marked(call.transcript) : '아직 받아쓴 내용이 없습니다.'}</div>`;
  return html`<div class="transcript-panel">
    <p class="transcript-help">시간을 누르면 원음을 들을 수 있어요. 낱말 하나를 고치면 공유 지식에 제안할 수 있고, 승인된 용어는 다음 통화의 AI 정리에 쓰입니다.</p>
    <p class="transcript-help">‘추정’은 말의 내용으로 구분한 표시예요. 애매한 문장은 화자 미확인으로 남고, 화자 버튼에서 바로 고칠 수 있어요.</p>
    ${call.segments.map((s, i) => {
      const speaker = speakerIdentity(s);
      return html`<div class="transcript-item transcript-role-${speaker.role}" data-line="${i}">
          <button
            class="ts-chip"
            data-seek="${s.start}"
            ${call.hasAudio && Number.isFinite(s.start) ? '' : 'disabled'}
          >
            ${fmtSec(s.start)}
          </button>
          <div class="line-copy">
            ${canEdit && !['queued','transcribing','extracting'].includes(call.status)
              ? html`<button type="button" class="transcript-speaker" data-edit-speaker="${i}" aria-label="${i+1}번째 문장 화자 변경: ${speaker.label}">${speaker.label}${speaker.basis === 'estimate' ? ' · 추정' : ''}</button>`
              : html`<span class="transcript-speaker">${speaker.label}${speaker.basis === 'estimate' ? ' · 추정' : ''}</span>`}
            <p>${marked(s.text)}</p>
          </div>
          <div class="transcript-line-actions">
            ${call.hasAudio && Number.isFinite(s.start) ? html`<button type="button" class="wds-chip" data-loop-seg="${i}" aria-pressed="false">반복</button>` : ''}
            ${canEdit ? html`<button class="wds-chip" data-edit-line="${i}">수정</button>` : ''}
          </div>
        </div>`;
    })}
  </div>`;
}
export function createOrders({ api, meta, openCall, notify, operations, refreshCounts }) {
  const audio = document.getElementById('realAudio');
  const canEdit = ['admin', 'reception'].includes(meta.access.role);
  const canShip = ['admin', 'shipping'].includes(meta.access.role);
  let playingCall,
    poll,
    active,
    recentIds = [];
  const loop = createLoopState();
  const pathFor = (id) => '/api/calls/' + encodeURIComponent(id);
  function durationOf() {
    return Number.isFinite(audio.duration) ? audio.duration : active?.call?.durationSec || 0;
  }
  function leave(id) {
    clearTimeout(poll);
    active = null;
    if (playingCall === id) return;
    clearLoop(loop);
    audio.pause();
    audio.playbackRate = 1;
    loop.rate = 1;
    audio.removeAttribute('src');
    audio.load();
    playingCall = null;
  }
  function syncLoopUi(root, length) {
    const badge = root.querySelector('[data-loop-status]');
    const clearBtn = root.querySelector('[data-action="loopClear"]');
    const startBtn = root.querySelector('[data-action="loopStart"]');
    const endBtn = root.querySelector('[data-action="loopEnd"]');
    const speedBtn = root.querySelector('[data-action="speed"]');
    const bar = root.querySelector('[data-loop-bar]');
    if (speedBtn) {
      speedBtn.textContent = (loop.rate === 1 ? '1.0' : String(loop.rate)) + 'x';
      speedBtn.classList.toggle('active', loop.rate !== 1);
    }
    if (startBtn) startBtn.classList.toggle('active', loop.start != null);
    if (endBtn) endBtn.classList.toggle('active', loop.active);
    if (clearBtn) clearBtn.hidden = loop.start == null && !loop.active;
    if (badge) {
      if (loop.active) {
        badge.textContent = `반복 ${fmtSec(loop.start)}–${fmtSec(loop.end)}`;
        badge.hidden = false;
      } else if (loop.start != null) {
        badge.textContent = `A ${fmtSec(loop.start)} 설정됨`;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }
    if (bar) {
      const range = loopPercentRange(loop, length);
      if (range) {
        bar.hidden = false;
        bar.style.left = range.left + '%';
        bar.style.width = range.width + '%';
      } else {
        bar.hidden = true;
      }
    }
    root.querySelectorAll('[data-loop-seg]').forEach((btn) => {
      const on = loop.active && loop.segmentIndex === Number(btn.dataset.loopSeg);
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? '반복 중' : '반복';
    });
  }
  function clearLoopIfOutside(t) {
    if (loop.active && loop.start != null && loop.end != null && (t < loop.start - 0.05 || t >= loop.end)) {
      clearLoop(loop);
    }
  }
  function sync() {
    if (!active?.root.isConnected) return;
    const { root, call } = active;
    if (!audio.paused && shouldWrapLoop(loop, audio.currentTime)) {
      audio.currentTime = loop.start;
    }
    const time = audio.currentTime || 0;
    const length = durationOf();
    const slider = root.querySelector('[data-slider]');
    if (!slider) return;
    slider.max = length;
    slider.value = time;
    root.querySelector('[data-clock]').textContent = fmtSec(time) + ' / ' + fmtSec(length);
    const play = root.querySelector('[data-action="play"]');
    play.textContent = audio.paused ? '▶' : 'Ⅱ';
    play.setAttribute('aria-label', audio.paused ? '재생' : '일시정지');
    syncLoopUi(root, length);
    const idx = call.segments.findLastIndex((s) => Number.isFinite(s.start) && s.start <= time);
    const line = call.segments[idx];
    root.querySelector('[data-caption]').textContent =
      line?.text || (call.hasAudio ? '재생해 통화 내용을 확인하세요.' : '저장된 녹음이 없습니다.');
    root.querySelector('[data-speaker]').textContent = line ? speakerIdentity(line).label + (speakerIdentity(line).basis === 'estimate' ? ' · 추정' : '') : '전사';
    root
      .querySelectorAll('[data-line]')
      .forEach((row) => row.classList.toggle('is-current', Number(row.dataset.line) === idx));
  }
  ['loadedmetadata', 'timeupdate', 'play', 'pause', 'ended'].forEach((ev) =>
    audio.addEventListener(ev, () => {
      if (ev === 'ended' && loop.active && loop.start != null) {
        audio.currentTime = loop.start;
        void audio.play().catch(() => {});
      }
      sync();
    }),
  );
  async function seek(t) {
    if (!Number.isFinite(t) || !active?.call.hasAudio) return;
    const targetCallId = active.call.id;
    const target = Math.max(0, t);
    clearLoopIfOutside(target);
    audio.currentTime = target;
    await audio.play().catch(() => {
      if (active?.call.id === targetCallId && active?.root.isConnected) {
        notify('재생 버튼을 눌러 원음을 들어 주세요.');
      }
    });
    if (active?.call.id === targetCallId && active?.root.isConnected) sync();
  }
  function evidenceResultsHtml(evidence, hint, batch, pollError = false) {
    if (!evidence && !pollError) return '';
    return html`<div class="evidence-results">
      ${evidence ? html`<div class="evidence-meta typo-caption-1">
        <span>${batch ? `올린 파일 ${evidence.totalScanned}건 중 검색` : `전체 ${evidence.totalScanned}건 검색`} · 일치 ${evidence.matches.length}건</span>
        ${evidence.pendingCount ? html`<span class="wds-badge wds-badge-primary">전사 진행 중 ${evidence.pendingCount}건 (자동 갱신)</span>` : ''}
      </div>
      ${pollError ? html`<p class="typo-caption-1" style="color:var(--status-cautionary-text);">전사 상태 갱신에 잠시 실패했습니다. 자동으로 다시 확인합니다.</p>` : ''}
      ${!hint && batch ? html`<p class="typo-caption-1" style="color:var(--label-alternative);">위 입력칸에 찾을 힌트(차종·부품명)를 넣고 「힌트로 찾기」를 누르세요.</p>` : ''}
      ${hint && !evidence.matches.length ? html`<p class="typo-label-2" style="color:var(--label-alternative);">${evidence.pendingCount ? '전사가 끝나는 대로 일치하는 녹음을 바로 표시합니다.' : '입력한 힌트와 일치하는 통화를 찾지 못했습니다.'}</p>` : ''}
      ${evidence.matches.map((m) => html`<article class="evidence-match">
        <div class="evidence-match-top">
          <div>
            <strong class="typo-label-1">${m.carModel || m.customer || m.title} ${m.plate ? html`<span class="tnum" style="color:var(--label-alternative);">${m.plate}</span>` : ''}</strong>
            <span class="typo-caption-1 tnum" style="color:var(--label-alternative); margin-left:6px;">${fmtWhen(m.recordedAt)} · ${m.phone}</span>
          </div>
          <div class="order-actions">
            ${m.conflicts.map((c) => html`<span class="wds-badge wds-badge-cautionary">반대 방향 발화: 주장 '${c.claimed}' ↔ 원음 '${c.recorded}'</span>`)}
            ${m.matchedTerms.map((t) => html`<span class="wds-badge wds-badge-primary">${t}</span>`)}
          </div>
        </div>
        ${m.bestSegment ? html`<p class="evidence-quote">“${m.bestSegment.text}”</p>` : ''}
        <div class="order-actions">
          <button type="button" class="wds-btn wds-btn-primary-soft wds-btn-sm" data-evidence-open="${m.callId}" data-evidence-time="${m.hasAudio && m.bestSegment?.start != null ? m.bestSegment.start : ''}">
            ${m.hasAudio && m.bestSegment?.start != null ? `▶ ${fmtSec(m.bestSegment.start)} 원음 바로 듣기` : '통화 기록 열기'}
          </button>
          ${m.proofCopy ? html`<button type="button" class="wds-btn wds-btn-outlined wds-btn-sm" data-copy-proof="${m.proofCopy}">증거 문구 복사</button>` : ''}
        </div>
      </article>`)}` : html`<p class="typo-caption-1" style="color:var(--status-cautionary-text);">증거 검색을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>`}
    </div>`;
  }
  async function list(next, root) {
    const offset = Math.max(0, Number.parseInt(next.params.get('offset')) || 0);
    const q = next.params.get('q') || '';
    const hint = next.params.get('hint') || '';
    const batch = next.params.get('batch') || '';
    const filters = Object.fromEntries(
      [...next.params].filter(([key]) =>
        ['status', 'cardStatus', 'customer', 'callType', 'callback', 'from', 'to', 'sort'].includes(key),
      ),
    );
    let lastEvidence = null;
    let initialEvidenceError = false;
    const [result, evidence] = await Promise.all([
      api.get('/api/calls', { ...filters, q, limit: listSize, offset }),
      hint || batch
        ? api.get('/api/evidence/find', { hint, ...(batch ? { callIds: batch } : {}) }).catch(() => {
            initialEvidenceError = true;
            return null;
          })
        : Promise.resolve(null),
    ]);
    if (!root.isConnected) return;
    lastEvidence = evidence;
    recentIds = result.calls.map((c) => c.id);
    const evidenceBar = html`<section class="wds-card evidence-finder-card" aria-label="분쟁 · 증거 통화 찾기">
      <form class="evidence-finder-form" data-evidence-form>
        <div class="evidence-finder-head">
          <strong class="typo-label-1">분쟁 · 증거 녹음 찾기</strong>
          <span class="typo-caption-1" style="color:var(--label-alternative);">대량 업로드한 파일이나 전체 통화에서 힌트(예: 제네시스 뒷범퍼, HG 7001)로 원음 증거를 찾습니다</span>
        </div>
        <div class="evidence-finder-row">
          <input name="hint" value="${hint}" maxlength="120" placeholder="힌트 입력: 차종 · 부품 · 고객 주장 (예: 제네시스 뒷범퍼)" aria-label="증거 찾기 힌트" />
          <button type="submit" class="wds-btn wds-btn-primary wds-btn-sm">힌트로 찾기</button>
          <button type="button" class="wds-btn wds-btn-outlined wds-btn-sm" data-open-batch-upload>녹음 대량 업로드</button>
          ${hint || batch ? html`<button type="button" class="wds-btn wds-btn-ghost wds-btn-sm" data-clear-evidence>초기화</button>` : ''}
        </div>
      </form>
      <div data-evidence-results>${evidenceResultsHtml(lastEvidence, hint, batch, initialEvidenceError)}</div>
    </section>`;
    root.innerHTML = orderList(
      result.calls.map(displayRow),
      next.view || 'list',
      String(evidenceBar) + String(toolbar(next.params, result.total, offset)),
    );
    function go(view, search, start, extra = {}) {
      const p = new URLSearchParams(filters);
      if (search) p.set('q', search);
      if (start) p.set('offset', start);
      const nextHint = extra.hint !== undefined ? extra.hint : hint;
      const nextBatch = extra.batch !== undefined ? extra.batch : batch;
      if (nextHint) p.set('hint', nextHint);
      if (nextBatch) p.set('batch', nextBatch);
      location.hash = (view === 'board' ? '/board' : '/calls') + (p.size ? '?' + p : '');
    }
    root.onsubmit = (event) => {
      event.preventDefault();
      if (event.target.matches('[data-evidence-form]')) {
        go(next.view, q, 0, { hint: new FormData(event.target).get('hint').trim() });
        return;
      }
      go(next.view, new FormData(event.target).get('q').trim(), 0);
    };
    root.onclick = (event) => {
      const item = event.target.closest('[data-open-order],[data-orders-view],[data-page],[data-open-batch-upload],[data-clear-evidence],[data-evidence-open],[data-copy-proof]');
      if (!item) return;
      if (item.dataset.openBatchUpload !== undefined) {
        document.getElementById('openUploadBtn')?.click();
      } else if (item.dataset.clearEvidence !== undefined) {
        go(next.view, q, 0, { hint: '', batch: '' });
      } else if (item.dataset.evidenceOpen) {
        const sec = item.dataset.evidenceTime === '' ? undefined : Number(item.dataset.evidenceTime);
        openCall(item.dataset.evidenceOpen, 'transcript', Number.isFinite(sec) ? sec : undefined);
      } else if (item.dataset.copyProof) {
        navigator.clipboard?.writeText(item.dataset.copyProof).then(
          () => notify('고객 응대용 증거 문구를 복사했습니다.'),
          () => notify('클립보드 복사에 실패했습니다.'),
        );
      } else if (item.dataset.openOrder) openCall(item.dataset.openOrder);
      else if (item.dataset.ordersView) go(item.dataset.ordersView, q, offset);
      else go(next.view, q, Number(item.dataset.page));
    };
    function scheduleEvidencePoll() {
      clearTimeout(poll);
      if (!(lastEvidence?.pendingCount > 0 || (initialEvidenceError && (hint || batch)))) return;
      poll = setTimeout(async () => {
        if (!root.isConnected) return;
        const slot = root.querySelector('[data-evidence-results]');
        if (!slot) return;
        try {
          const fresh = await api.get('/api/evidence/find', { hint, ...(batch ? { callIds: batch } : {}) });
          if (!root.isConnected) return;
          lastEvidence = fresh;
          initialEvidenceError = false;
          render(slot, evidenceResultsHtml(lastEvidence, hint, batch, false));
          if (fresh.pendingCount > 0) scheduleEvidencePoll();
        } catch {
          if (!root.isConnected) return;
          render(slot, evidenceResultsHtml(lastEvidence, hint, batch, true));
          scheduleEvidencePoll();
        }
      }, 3500);
    }
    scheduleEvidencePoll();
    root.onkeydown = (e) => {
      if (e.target.matches('[data-open-order]') && ['Enter', ' '].includes(e.key)) {
        e.preventDefault();
        e.target.click();
      }
    };
  }
  async function detail(next, root) {
    const call = await api.get(pathFor(next.callId));
    if (!root.isConnected) return;
    active = { call, root };
    if (call.hasAudio && playingCall !== call.id) {
      playingCall = call.id;
      audio.src = api.url(pathFor(call.id) + '/audio');
    }
    const q = next.params;
    const tab = q.get('tab') || (q.has('t') || q.has('seg') ? 'transcript' : 'card');
    const index = recentIds.indexOf(call.id);
    let editing = false,
      pending = false;
    async function paint() {
      render(
        root,
        html`<div class="canvas-inner">
          <div class="breadcrumb-bar">
            <a class="back-link" href="#/calls">‹ 통화 · 주문 목록</a>
            <div class="order-actions">
              ${index >= 0 ? html`<button data-neighbor="-1" class="wds-chip" ${index ? '' : 'disabled'}>← 이전</button><small>${index + 1} / ${recentIds.length}</small><button data-neighbor="1" class="wds-chip" ${index < recentIds.length - 1 ? '' : 'disabled'}>다음 →</button>` : ''}
            </div>
          </div>
          <section class="wds-card audio-card">
            <div class="audio-top">
              <button
                class="play-fab"
                data-action="play"
                aria-label="재생"
                ${call.hasAudio ? '' : 'disabled'}
              >
                ▶
              </button>
              <div class="audio-info">
                <div class="audio-line">
                  <strong>${call.callerNumber || call.customer || '발신번호 미확인'}</strong
                  ><span class="wds-badge wds-badge-neutral">${fmtWhen(call.recordedAt)}</span
                  ><span data-clock></span>
                </div>
                <div class="scrubber-box">
                  <div class="scrubber-loop-range" data-loop-bar hidden></div>
                  <input
                    type="range"
                    class="scrubber"
                    data-slider
                    min="0"
                    value="0"
                    step=".1"
                    aria-label="녹음 위치"
                    ${call.hasAudio ? '' : 'disabled'}
                  />
                </div>
                ${call.hasAudio ? html`<div class="audio-precision-bar" role="group" aria-label="구간 반복 및 재생 속도">
                  <button type="button" class="wds-chip audio-mini-chip" data-step="-3" title="3초 뒤로">↺ 3초</button>
                  <button type="button" class="wds-chip audio-mini-chip" data-step="-5" title="5초 뒤로">↺ 5초</button>
                  <button type="button" class="wds-chip audio-mini-chip" data-step="5" title="5초 앞으로">↻ 5초</button>
                  <button type="button" class="wds-chip audio-mini-chip tnum" data-action="speed" title="재생 배속 변경 (0.75x ~ 1.5x)">1.0x</button>
                  <span class="audio-bar-sep" aria-hidden="true"></span>
                  <button type="button" class="wds-chip audio-mini-chip" data-action="loopStart" title="현재 위치를 반복 시작(A)으로 지정">A 시작</button>
                  <button type="button" class="wds-chip audio-mini-chip" data-action="loopEnd" title="현재 위치를 반복 끝(B)으로 지정 후 반복">B 끝</button>
                  <span class="wds-badge wds-badge-primary tnum" data-loop-status hidden></span>
                  <button type="button" class="wds-btn wds-btn-ghost wds-btn-sm audio-loop-clear" data-action="loopClear" hidden>해제</button>
                </div>` : ''}
              </div>
            </div>
            <button class="live-caption" data-tab="transcript">
              <span class="speaker-pill" data-speaker></span><span data-caption></span
              ><small>전사 전문 →</small>
            </button>
          </section>
          <section class="wds-card">
            <div class="wds-tabs">
              ${[
        ['card', '주문카드'],
        ['transcript', '전사 전문'],
        ['tasks', '연결된 할일'],
      ].map(
        ([id, label]) =>
          html`<button type="button" class="wds-tab ${tab === id ? 'active' : ''}" data-tab="${id}">
            ${label}
          </button>`,
      )}
            </div>
            ${tab === 'transcript' ? transcriptPanel(call, canEdit) : tab === 'tasks' ? html`<div data-tasks></div>` : cardPanel(call, canEdit, canShip, editing, meta.worker?.online)}
          </section>
        </div>`,
      );
      sync();
      if (tab === 'tasks') await operations.tasks(call.id, root.querySelector('[data-tasks]'));
    }
    async function save(fn, message, focusSpeaker) {
      if (pending) return;
      pending = true;
      try {
        const result = await fn();
        if (root.isConnected) {
          notify(typeof message === 'function' ? message(result) : message);
          const previousScroll = focusSpeaker === undefined ? null : root.querySelector('[data-line="'+focusSpeaker+'"]')?.getBoundingClientRect().top;
          await detail(next, root);
          if (focusSpeaker !== undefined) {
            const focus = root.querySelector('[data-edit-speaker="'+focusSpeaker+'"]');
            // Restore the edited dialogue even if rendering reset the scroll.
            if (previousScroll != null) focus?.scrollIntoView({block:'nearest'});
            focus?.focus({preventScroll:true});
          }
          void refreshCounts();
        }
      } catch (e) {
        if (root.isConnected) notify(e.message);
      } finally {
        pending = false;
      }
    }
    root.onchange = (e) => {
      if (!e.target.matches('[data-status]')) return;
      const action = e.target.value;
      e.target.value = '';
      if (!action) return;
      const reasonRequired = action === 'cancel' || (action === 'reopen' && call.card.status === 'confirmed');
      const reason = reasonRequired ? window.prompt('변경 사유를 입력해 주세요.')?.trim() : null;
      if (reasonRequired && !reason) return;
      void save(
        () =>
          api.post('/api/cards/' + encodeURIComponent(call.id) + '/' + action, {
            reason,
            expectedRevision: call.card.revision,
          }),
        '주문 상태를 저장했습니다.',
      );
    };
    root.oninput = (e) => {
      if (e.target.matches('[data-slider]')) {
        const target = Number(e.target.value);
        clearLoopIfOutside(target);
        audio.currentTime = target;
        sync();
      }
      if (e.target.matches('[data-line-form] textarea')) {
        const form = e.target.form;
        const original = call.segments[Number(form.dataset.lineForm)].text;
        const term = changedTerm(original, e.target.value);
        form.querySelector('[data-term-option]').hidden = !term;
        if (term) form.querySelector('[data-term-label]').textContent = term.term + ' → ' + term.standard + ' 공유 지식에 제안';
      }
    };
    root.onclick = (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      const d = el.dataset,
        action = d.action;
      if (d.tab) {
        openCall(call.id, d.tab);
        return;
      }
      if (d.neighbor) {
        openCall(recentIds[index + Number(d.neighbor)]);
        return;
      }
      if (d.seek != null) {
        void seek(Number(d.seek));
        return;
      }
      if (d.step != null) {
        const target = clampSeek(audio.currentTime, Number(d.step), durationOf());
        clearLoopIfOutside(target);
        audio.currentTime = target;
        sync();
        return;
      }
      if (action === 'speed') {
        loop.rate = nextPlaybackSpeed(loop.rate);
        audio.playbackRate = loop.rate;
        sync();
        notify(`재생 속도를 ${loop.rate}배속으로 바꿨습니다.`);
        return;
      }
      if (action === 'loopStart') {
        setLoopStart(loop, audio.currentTime, durationOf());
        sync();
        notify(`구간 반복 시작(A): ${fmtSec(loop.start)}`);
        return;
      }
      if (action === 'loopEnd') {
        setLoopEnd(loop, audio.currentTime, durationOf());
        if (loop.active) void seek(loop.start);
        else sync();
        notify(loop.active ? `구간 반복 켜짐 (${fmtSec(loop.start)}–${fmtSec(loop.end)})` : '구간 길이를 조금 더 길게 잡아 주세요.');
        return;
      }
      if (action === 'loopClear') {
        clearLoop(loop);
        sync();
        notify('구간 반복을 해제했습니다.');
        return;
      }
      if (d.loopSeg != null) {
        setSegmentLoop(loop, call.segments, Number(d.loopSeg), durationOf());
        if (loop.active) {
          void seek(loop.start);
          notify(`선택한 문장을 반복 재생합니다 (${fmtSec(loop.start)}–${fmtSec(loop.end)})`);
        } else {
          sync();
          notify('문장 반복을 해제했습니다.');
        }
        return;
      }
      if (action === 'play') {
        if (audio.paused) void seek(loop.active && audio.currentTime >= loop.end ? loop.start : audio.currentTime);
        else audio.pause();
        return;
      }
      if (action === 'addItem') {
        root
          .querySelector('[data-items]')
          .insertAdjacentHTML('beforeend', String(itemInputs({ id: 'item_' + crypto.randomUUID() })));
        root.querySelector('[data-items] fieldset:last-child input').focus();
        return;
      }
      if (action === 'removeItem') {
        el.closest('fieldset').remove();
        return;
      }
      if (action === 'copyQuestions' && canEdit && call.card?.status === 'draft' && !editing) {
        const text = orderQuestions(call.card.askBack).map(q => q.text).join('\n');
        if (text) void copyText(text).then(ok => {
          if (el.isConnected) notify(ok ? '질문만 복사했습니다.' : '복사하지 못했습니다. 질문을 직접 선택해 주세요.');
        });
        return;
      }
      if (action === 'answerQuestions' && canEdit && call.card?.status === 'draft') {
        editing = true;
        void paint().then(() => root.querySelector('[data-answered]')?.focus());
        return;
      }
      if (action === 'edit' || action === 'cancelEdit') {
        editing = action === 'edit';
        void paint();
        return;
      }
      if (action === 'cancelSpeaker') {
        const i = Number(el.closest('[data-speaker-form]').dataset.speakerForm);
        void paint().then(()=>root.querySelector('[data-edit-speaker="'+i+'"]')?.focus());
        return;
      }
      if (d.editSpeaker != null) {
        const i = Number(d.editSpeaker), line = call.segments[i];
        const speaker = speakerIdentity(line);
        const row = el.closest('[data-line]');
        render(row.querySelector('.line-copy'), html`<form data-speaker-form="${i}" class="transcript-speaker-form">
          <label>화자 <select name="speakerRole">${Object.entries(SPEAKER_LABELS).map(([key,label])=>html`<option value="${key}" ${key===speaker.role?'selected':''}>${label}</option>`)}</select></label>
          ${line.speaker && call.segments.filter(s=>s.speaker===line.speaker).length>1 ? html`<label><input type="checkbox" name="allForSpeaker"> 미확정인 같은 화자 구간에도 적용</label>` : ''}
          <div><button class="wds-btn wds-btn-primary wds-btn-sm">저장</button> <button type="button" class="wds-chip" data-action="cancelSpeaker">닫기</button></div>
          <p>${highlight(line.text, orderTranscriptMarks(line.text, call.card))}</p>
        </form>`);
        row.querySelector('select').focus();
        return;
      }
      if (d.editLine != null) {
        const i = Number(d.editLine),
          row = el.closest('[data-line]');
        render(
          row,
          html`<form data-line-form="${i}">
            <label
              >전사 문장 수정<textarea name="line" required maxlength="1000">
${call.segments[i].text}</textarea></label
            ><label data-term-option hidden><input type="checkbox" name="proposeTerm" checked /><span data-term-label></span></label>
            <button class="wds-btn wds-btn-primary wds-btn-sm">저장</button
            ><button class="wds-chip" type="button" data-action="cancelEdit">닫기</button>
          </form>`,
        );
        row.querySelector('textarea').focus();
        return;
      }
      const cardPath = '/api/cards/' + encodeURIComponent(call.id);
      const revision = { expectedRevision: call.card?.revision };
      if (d.review)
        void save(
          () => api.post(cardPath + '/review', { ...revision, id: d.review }),
          '확인 기록을 저장했습니다.',
        );
      if (['confirm', 'ship'].includes(action))
        void save(() => api.post(cardPath + '/' + action, revision), '주문 상태를 저장했습니다.');
      if (action === 'reextract' && window.confirm('현재 통화를 AI로 다시 정리할까요?'))
        void save(() => api.post(pathFor(call.id) + '/reextract', {}), '카드를 다시 정리했습니다.');
      if (action === 'retry')
        void save(
          () => api.post(pathFor(call.id) + '/retry-transcription', {}),
          '다시 처리하도록 요청했습니다.',
        );
    };
    root.onsubmit = (e) => {
      if (!e.target.matches('[data-edit],[data-line-form],[data-speaker-form]')) return;
      e.preventDefault();
      const data = new FormData(e.target);
      if (e.target.matches('[data-speaker-form]')) {
        const i = Number(e.target.dataset.speakerForm), line = call.segments[i];
        void save(()=>api.patch(pathFor(call.id)+'/transcript/speaker',{
          index:i, expectedText:line.text, expectedRole:line.speakerRole ?? null,
          speakerRole:data.get('speakerRole'), allForSpeaker:data.has('allForSpeaker'),
        }), result=>`화자 표시 ${result.updated}개를 저장했습니다.`, i);
        return;
      }
      if (e.target.matches('[data-edit]')) {
        const patch = Object.fromEntries(data);
        const answered = new Set([...e.target.querySelectorAll('[data-answered]:checked')]
          .map(input => Number(input.dataset.answered)));
        if (answered.size) patch.askBack = remainingQuestions(call.card.askBack, answered);
        const originals = new Map(call.card.items.map((item) => [item.id, item]));
        patch.items = [...e.target.querySelectorAll('[data-item-id]')].map((group) => {
          const id = group.dataset.itemId;
          const item = { ...originals.get(id), id };
          for (const input of group.querySelectorAll('[data-item-field]'))
            item[input.dataset.itemField] = input.value;
          return item;
        });
        const unchangedItems =
          patch.items.length === call.card.items.length &&
          patch.items.every((item, index) => {
            const old = call.card.items[index];
            return (
              item.id === old.id &&
              ['part', 'partNo', 'side', 'qty'].every(
                (key) => String(item[key] ?? '') === String(old[key] ?? ''),
              )
            );
          });
        if (unchangedItems) delete patch.items;
        for (const key of Object.keys(fields)) {
          if (String(patch[key] ?? '') === String(call.card[key] ?? '')) delete patch[key];
        }
        if (Object.hasOwn(patch, 'quoteAmount'))
          patch.quoteAmount = patch.quoteAmount === '' ? null : Number(patch.quoteAmount);
        if (!Object.keys(patch).length) {
          editing = false;
          void paint();
          return;
        }
        void save(
          () =>
            api.patch('/api/cards/' + encodeURIComponent(call.id), {
              ...patch,
              expectedRevision: call.card.revision,
            }),
          '카드를 저장했습니다.',
        );
      } else {
        const i = Number(e.target.dataset.lineForm);
        void save(
          () =>
            api.patch(pathFor(call.id) + '/transcript', {
              index: i,
              text: data.get('line'),
              expectedText: call.segments[i].text,
              proposeTerm: !e.target.querySelector('[data-term-option]').hidden && data.has('proposeTerm'),
            }),
          result => ({
            pending: '전사를 저장하고 공유 지식에 교정을 제안했습니다.',
            exists: '전사를 저장했습니다. 이 낱말은 공유 지식에 이미 있습니다.',
            full: '전사를 저장했습니다. 용어집이 가득 차서 제안은 추가되지 않았습니다.',
          }[result.knowledgeStatus] || '전사 문장을 저장했습니다.'),
        );
      }
    };
    await paint();
    if (!root.isConnected) return;
    if (q.has('seg'))
      root
        .querySelector('[data-line="' + (Number(q.get('seg')) || 0) + '"]')
        ?.scrollIntoView({ block: 'nearest' });
    if (q.has('t')) {
      const t = Number(q.get('t'));
      q.delete('t');
      await seek(t);
    }
    clearTimeout(poll);
    if (['queued', 'transcribing', 'extracting'].includes(call.status))
      poll = setTimeout(() => {
        if (root.isConnected) detail(next, root).catch((e) => notify(e.message));
      }, 3500);
  }
  return { leave, render: (next, root) => (next.callId ? detail(next, root) : list(next, root)) };
}
