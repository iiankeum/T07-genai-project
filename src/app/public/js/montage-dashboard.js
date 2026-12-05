import { html, render } from './ui.js';

function formatWon(amount) {
  const n = Number(amount) || 0;
  if (n === 0) return '0원';
  return `${n.toLocaleString('ko-KR')}원`;
}

function formatElapsed(min) {
  const m = Math.max(0, Math.round(Number(min) || 0));
  if (m < 60) return `${m}분 경과`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h < 24) return rem ? `${h}시간 ${rem}분` : `${h}시간 경과`;
  return `${Math.floor(h / 24)}일 경과`;
}

function formatShortDate(iso) {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const kst = new Date(ms + 9 * 3600_000).toISOString();
  return `${kst.slice(5, 10).replace('-', '.')} ${kst.slice(11, 16)}`;
}

let refreshSeq = 0;

export async function renderDashboard(ctx, root) {
  const seq = ++refreshSeq;
  const data = await ctx.api.get('/api/operations/dashboard');
  if (seq !== refreshSeq || !root.isConnected) return;
  const alertEl = document.getElementById('lnbAlertCount');
  if (alertEl) {
    const overdue = data.summary?.overdueCallbackCount ?? 0;
    alertEl.textContent = overdue;
    alertEl.hidden = overdue <= 0;
  }
  const { summary, callbackSla, shippingProgress, disputeAndReturns, quotePipeline, topCustomers, hourlyPeaks } = data;
  const maxHourCount = Math.max(1, ...hourlyPeaks.buckets.map((b) => b.count));
  const maxCustomerCalls = Math.max(1, ...topCustomers.map((c) => c.callCount));

  render(
    root,
    html`<div class="canvas-inner wide dash-page">
      <header class="page-header">
        <div>
          <h1 class="typo-title-2">운영 현황</h1>
          <p class="page-desc">콜백 지연 경보, 당일 출고 진행률, 반품·오출고 위험을 한눈에 점검합니다.</p>
        </div>
        <div class="dash-head-actions">
          <span class="wds-badge wds-badge-primary tnum">주간 ${summary.weeklyCalls}건 · 약 ${summary.savedMinutes}분 절감</span>
          <button type="button" class="wds-btn wds-btn-outlined wds-btn-sm" data-dash-refresh>새로고침</button>
        </div>
      </header>

      <section class="dash-kpi-grid" aria-label="핵심 운영 지표">
        <article class="wds-card dash-kpi">
          <span class="typo-caption-1 dash-kpi-label">오늘 통화</span>
          <strong class="typo-title-2 tnum">${summary.todayCalls}건</strong>
          <span class="typo-caption-1 dash-kpi-sub">미처리 할일 ${summary.openTasks}건</span>
        </article>
        <article class="wds-card dash-kpi ${summary.overdueCallbackCount > 0 ? 'is-alert' : ''}">
          <span class="typo-caption-1 dash-kpi-label">콜백 지연 (${data.slaThresholdMin}분+)</span>
          <strong class="typo-title-2 tnum">${summary.overdueCallbackCount}건</strong>
          <span class="typo-caption-1 dash-kpi-sub">전체 확인 대기 ${callbackSla.totalCount}건</span>
        </article>
        <article class="wds-card dash-kpi">
          <span class="typo-caption-1 dash-kpi-label">당일 출고 완료</span>
          <strong class="typo-title-2 tnum">${shippingProgress.shippedToday}건</strong>
          <span class="typo-caption-1 dash-kpi-sub">출고 대기 ${shippingProgress.confirmedPending}건 · 긴급 ${shippingProgress.urgentPending}건</span>
        </article>
        <article class="wds-card dash-kpi">
          <span class="typo-caption-1 dash-kpi-label">미확정 견적 합계</span>
          <strong class="typo-title-2 tnum">${formatWon(quotePipeline.draftQuoteTotal)}</strong>
          <span class="typo-caption-1 dash-kpi-sub">확정 대기 ${quotePipeline.draftQuoteCount}건</span>
        </article>
      </section>

      <div class="dash-grid-2">
        <section class="wds-card dash-card">
          <div class="dash-card-head">
            <div>
              <h2 class="typo-headline-2">콜백 · 확인 지연 경보</h2>
              <p class="typo-caption-1 dash-muted">접수 후 ${data.slaThresholdMin}분 이상 미확정 또는 회신 대기 건</p>
            </div>
            <span class="wds-badge ${callbackSla.overdueCount > 0 ? 'wds-badge-cautionary' : 'wds-badge-positive'} tnum">
              ${callbackSla.overdueCount > 0 ? `지연 ${callbackSla.overdueCount}건` : '정상'}
            </span>
          </div>
          ${callbackSla.items.length
            ? html`<ul class="dash-list">
                ${callbackSla.items.map(
                  (item) => html`<li>
                    <button type="button" class="dash-row" data-open-call="${item.callId}">
                      <div class="dash-row-main">
                        <div class="dash-row-title">
                          <strong>${item.customer}</strong>
                          <span>${item.title}</span>
                        </div>
                        <div class="typo-caption-1 dash-muted">
                          ${[item.carModel, item.plate, item.phone, item.callbackReason].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <div class="dash-row-meta">
                        ${item.urgent ? html`<span class="wds-badge wds-badge-cautionary">긴급</span>` : ''}
                        <span class="wds-badge ${item.overdue ? 'wds-badge-cautionary' : 'wds-badge-neutral'} tnum">
                          ${formatElapsed(item.elapsedMin)}
                        </span>
                      </div>
                    </button>
                  </li>`,
                )}
              </ul>`
            : html`<p class="dash-empty typo-label-2">지연된 콜백이나 미확정 주문이 없습니다.</p>`}
        </section>

        <section class="wds-card dash-card">
          <div class="dash-card-head">
            <div>
              <h2 class="typo-headline-2">당일 출고 진행률</h2>
              <p class="typo-caption-1 dash-muted">확정 주문 대비 오늘 출고 완료 비율</p>
            </div>
            <strong class="typo-headline-1 tnum dash-primary-num">${shippingProgress.completionRate}%</strong>
          </div>
          <div class="dash-progress-track" role="progressbar" aria-valuenow="${shippingProgress.completionRate}" aria-valuemin="0" aria-valuemax="100">
            <div class="dash-progress-fill" style="width:${shippingProgress.completionRate}%"></div>
          </div>
          <div class="dash-stat-strip tnum">
            <div><span>출고 완료</span><strong>${shippingProgress.shippedToday}건</strong></div>
            <div><span>확정·출고 대기</span><strong>${shippingProgress.confirmedPending}건</strong></div>
            <div><span>미확정 초안</span><strong>${shippingProgress.draftCount}건</strong></div>
          </div>
          <div class="dash-subhead typo-label-2">긴급 납기 우선 확인 (${shippingProgress.urgentPending}건)</div>
          ${shippingProgress.urgentList.length
            ? html`<ul class="dash-list">
                ${shippingProgress.urgentList.map(
                  (u) => html`<li>
                    <button type="button" class="dash-row" data-open-call="${u.callId}">
                      <div class="dash-row-main">
                        <div class="dash-row-title">
                          <strong>${u.customer}</strong>
                          <span>${u.title}</span>
                        </div>
                        <div class="typo-caption-1 dash-muted">${[u.carModel, u.plate, u.due ? `납기 ${u.due}` : ''].filter(Boolean).join(' · ')}</div>
                      </div>
                      <span class="wds-badge wds-badge-cautionary">${u.status === 'confirmed' ? '출고 대기' : '확인 필요'}</span>
                    </button>
                  </li>`,
                )}
              </ul>`
            : html`<p class="dash-empty typo-label-2">미출고 긴급 주문이 없습니다.</p>`}
        </section>
      </div>

      <div class="dash-grid-2">
        <section class="wds-card dash-card">
          <div class="dash-card-head">
            <div>
              <h2 class="typo-headline-2">반품 · 오출고 · 분쟁 추적</h2>
              <p class="typo-caption-1 dash-muted">반품·교환 및 오출고 언급 통화를 모아 원음 근거로 바로 이동합니다</p>
            </div>
            <span class="wds-badge ${disputeAndReturns.totalCount > 0 ? 'wds-badge-cautionary' : 'wds-badge-neutral'} tnum">
              ${disputeAndReturns.totalCount}건
            </span>
          </div>
          ${disputeAndReturns.recent.length
            ? html`<ul class="dash-list">
                ${disputeAndReturns.recent.map(
                  (item) => html`<li>
                    <button type="button" class="dash-row" data-open-evidence="${item.callId}">
                      <div class="dash-row-main">
                        <div class="dash-row-title">
                          <strong>${item.customer}</strong>
                          <span>${item.title}</span>
                        </div>
                        <div class="typo-caption-1 dash-muted">
                          ${[item.carModel, item.callType, formatShortDate(item.recordedAt)].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                      <div class="dash-row-meta">
                        <span class="wds-badge wds-badge-cautionary">${item.reason}</span>
                        <span class="typo-caption-1 dash-link-hint">근거 듣기 ›</span>
                      </div>
                    </button>
                  </li>`,
                )}
              </ul>`
            : html`<p class="dash-empty typo-label-2">감지된 반품·오출고 분쟁 통화가 없습니다.</p>`}
        </section>

        <section class="wds-card dash-card">
          <div class="dash-card-head">
            <div>
              <h2 class="typo-headline-2">단골 거래처 TOP 5</h2>
              <p class="typo-caption-1 dash-muted">최근 통화 빈도와 누적 견적 금액 기준</p>
            </div>
            <span class="typo-caption-1 dash-muted tnum">확정 견적 ${formatWon(quotePipeline.confirmedQuoteTotal)}</span>
          </div>
          ${topCustomers.length
            ? html`<ul class="dash-rank-list">
                ${topCustomers.map(
                  (c, idx) => html`<li>
                    <button type="button" class="dash-rank-row" data-open-call="${c.latestCallId}">
                      <span class="dash-rank-num tnum">${idx + 1}</span>
                      <div class="dash-rank-body">
                        <div class="dash-rank-top">
                          <strong>${c.customer}</strong>
                          <span class="typo-caption-1 dash-muted tnum">${c.callCount}건${c.quoteTotal ? ` · ${formatWon(c.quoteTotal)}` : ''}</span>
                        </div>
                        <div class="dash-rank-bar">
                          <div class="dash-rank-fill" style="width:${Math.max(8, Math.round((c.callCount / maxCustomerCalls) * 100))}%"></div>
                        </div>
                      </div>
                    </button>
                  </li>`,
                )}
              </ul>`
            : html`<p class="dash-empty typo-label-2">거래처별 누적 통화 데이터가 아직 없습니다.</p>`}
        </section>
      </div>

      <section class="wds-card dash-card">
        <div class="dash-card-head">
          <div>
            <h2 class="typo-headline-2">시간대별 전화 몰림 (08~19시)</h2>
            <p class="typo-caption-1 dash-muted">통화가 집중되는 시간대를 파악해 접수·출고 인력을 배치합니다</p>
          </div>
          <span class="wds-badge wds-badge-primary tnum">
            ${hourlyPeaks.peakHour.count > 0 ? `피크 ${hourlyPeaks.peakHour.label} · ${hourlyPeaks.peakHour.count}건` : '집계 대기'}
          </span>
        </div>
        <div class="dash-bars" role="img" aria-label="시간대별 통화 건수 분포">
          ${hourlyPeaks.buckets.map((b) => {
            const pct = b.count > 0 ? Math.max(12, Math.round((b.count / maxHourCount) * 100)) : 4;
            const isPeak = hourlyPeaks.peakHour.count > 0 && b.hour === hourlyPeaks.peakHour.hour;
            return html`<div class="dash-bar-col ${isPeak ? 'is-peak' : ''}">
              <span class="dash-bar-val tnum">${b.count > 0 ? b.count : ''}</span>
              <div class="dash-bar-track"><div class="dash-bar-stick" style="height:${pct}%"></div></div>
              <span class="dash-bar-lbl tnum">${b.label.replace('시', '')}</span>
            </div>`;
          })}
        </div>
      </section>
    </div>`,
  );

  const refreshBtn = root.querySelector('[data-dash-refresh]');
  refreshBtn?.addEventListener('click', async () => {
    refreshBtn.disabled = true;
    try {
      await renderDashboard(ctx, root);
    } catch (err) {
      refreshBtn.disabled = false;
      ctx.notify?.(err.message || '운영 현황을 불러오지 못했습니다.');
    }
  });
  root.querySelectorAll('[data-open-call]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openCall(btn.dataset.openCall));
  });
  root.querySelectorAll('[data-open-evidence]').forEach((btn) => {
    btn.addEventListener('click', () => ctx.openCall(btn.dataset.openEvidence, 'transcript'));
  });
}
