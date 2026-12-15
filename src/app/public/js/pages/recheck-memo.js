import { html, fmtSec } from '../ui.js';

export function canReadMemo(card, role) {
  return card?.status === 'draft' && (role === 'admin' || role === 'reception');
}

// 질문에는 품목 ID가 없다. 순서와 중복을 보존하고 근거를 임의로 연결하지 않는다.
export function memoQuestions(card) {
  return (card?.askBack || []).filter(q => typeof q === 'string' && q.trim()).map(q => q.trim());
}

// 받아쓴 문장과 대조 가능한 발췌만 보여 준다. 비슷한 문장이나 가까운 시각을 추정하지 않는다.
export function memoSources(card, segments) {
  const sources = new Map();
  const warnings = (card.unsure || []).filter(w => !w.reviewedAt);
  for (const entry of [...warnings, ...(card.items || [])]) {
    const quote = typeof entry.quote === 'string' ? entry.quote.trim() : '';
    if (!quote) continue;
    let index = entry.seg;
    if (!Number.isInteger(index)) {
      const matches = segments.flatMap((s, i) => s.text?.includes(quote) ? [i] : []);
      if (matches.length !== 1) continue;
      index = matches[0];
    }
    const line = segments[index];
    if (!line?.text?.includes(quote)) continue;
    const start = Number.isFinite(line.start) && line.start >= 0 ? line.start : null;
    sources.set(index, { index, start, text: line.text });
  }
  return [...sources.values()].sort((a, b) => a.index - b.index);
}

export function memoView(card, segments) {
  const questions = memoQuestions(card);
  const sources = memoSources(card, segments);
  return html`<div class="recheck-body">
    <p>읽기 전용 · 저장이나 주문 변경 없음</p>
    <h3>미답변 질문 · ${questions.length}건</h3>
    ${questions.length ? html`<ol>${questions.map(q => html`<li>${q}</li>`)}</ol>
      <button type="button" class="btn btn-sm btn-primary" data-act="copy-memo">질문만 복사</button>`
      : html`<p>남아 있는 질문이 없습니다.</p>`}
    <h3>다시 들을 곳</h3>
    ${sources.length ? html`<p>카드 근거 · 복사에서 제외</p>
      ${sources.map(s => html`<blockquote>
        <strong>대화 ${s.index + 1}${s.start == null ? '' : ' · ' + fmtSec(s.start)}</strong>
        <div>${s.text}</div>
      </blockquote>`)}` : html`<p>받아쓴 글에서 일치하는 근거를 찾지 못했습니다.</p>`}
  </div>`;
}
