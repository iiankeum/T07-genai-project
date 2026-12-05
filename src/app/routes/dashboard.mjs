// 자동차 부품·정비 실무 운영 현황 대시보드 API (GET /api/operations/dashboard)
import { createHash } from 'node:crypto';
import { db, parseJson } from '../lib/db.mjs';
import { isShipTarget, maskPhone } from '../lib/repo.mjs';

const KST_OFFSET_MS = 9 * 3600_000;
const OVERDUE_MIN = 30;
const DISPUTE_RE = /(오출고|잘못\s*(왔|보냈|출고|주문|시킴|시켰)|반품|회수|반대쪽|반대편|좌우\s*바|앞뒤\s*바|클레임|부품\s*교환|교환\s*(요청|해\s*주|해야|접수|처리))/;

function toKstIso(iso) {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + KST_OFFSET_MS).toISOString();
}

function kstDay(ms = Date.now()) {
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function itemSummary(items, fallbackTitle) {
  if (Array.isArray(items) && items.length) {
    const parts = items.map((it) => it?.part).filter(Boolean);
    if (parts.length) return parts.join(', ');
  }
  return fallbackTitle || '통화 기록';
}

function countOpenTasks(d) {
  const saved = d.prepare('SELECT id, done FROM operation_tasks').all();
  const byId = new Map(saved.map((t) => [t.id, Number(t.done)]));
  for (const card of d.prepare("SELECT call_id, ask_back FROM cards WHERE status = 'draft' OR callback = 1").iterate()) {
    const questions = parseJson(card.ask_back, []);
    if (!Array.isArray(questions)) continue;
    for (const q of questions) {
      if (typeof q !== 'string' || !q.trim()) continue;
      const id = 'follow_' + createHash('sha256').update(JSON.stringify([card.call_id, q.trim()])).digest('hex');
      if (!byId.has(id)) byId.set(id, 0);
    }
  }
  let open = 0;
  for (const done of byId.values()) if (!done) open++;
  return open;
}

export function countOverdueCallbacks(nowMs = Date.now()) {
  const d = db();
  const cutoffIso = new Date(nowMs - OVERDUE_MIN * 60_000).toISOString();
  const row = d.prepare(`
    SELECT COUNT(*) AS n
    FROM calls c
    JOIN cards k ON k.call_id = c.id
    WHERE k.status NOT IN ('cancelled', 'shipped')
      AND (k.status = 'draft' OR k.callback = 1)
      AND c.recorded_at <= ?
  `).get(cutoffIso);
  return row?.n ?? 0;
}

export function buildDashboard(nowMs = Date.now()) {
  const d = db();
  const todayKst = kstDay(nowMs);
  const weekCutoffMs = nowMs - 7 * 86_400_000;

  const stmt = d.prepare(`
    SELECT
      c.id, c.recorded_at, c.title, c.customer AS call_customer, c.caller_number,
      c.status AS call_status, c.summary, c.transcript,
      k.call_id AS card_call_id, k.status AS card_status, k.call_type, k.customer AS card_customer,
      k.car_model, k.plate, k.items, k.urgent, k.due, k.quote_amount,
      k.callback, k.callback_reason, k.note, k.shipped_at
    FROM calls c
    LEFT JOIN cards k ON k.call_id = c.id
    ORDER BY c.recorded_at DESC, c.id DESC
  `);

  const openTasks = countOpenTasks(d);

  let todayCalls = 0;
  let weeklyCalls = 0;
  let pendingConfirm = 0;
  let shippedToday = 0;
  let confirmedPending = 0;
  let urgentPending = 0;
  let draftQuoteTotal = 0;
  let draftQuoteCount = 0;
  let confirmedQuoteTotal = 0;
  let confirmedQuoteCount = 0;

  const callbackQueue = [];
  const urgentList = [];
  const disputeList = [];
  const customerMap = new Map();
  const hourCounts = new Map();
  for (let h = 8; h <= 19; h++) hourCounts.set(h, 0);

  for (const r of stmt.iterate()) {
    const recMs = Date.parse(r.recorded_at);
    const recKst = toKstIso(r.recorded_at);
    const shippedKst = toKstIso(r.shipped_at);
    const hasCard = Boolean(r.card_call_id);
    const customer = (r.card_customer || r.call_customer || '').trim() || null;
    const cardStatus = hasCard ? r.card_status : null;
    const items = hasCard ? parseJson(r.items, []) : [];
    const quote = hasCard && Number.isFinite(Number(r.quote_amount)) && Number(r.quote_amount) > 0 ? Number(r.quote_amount) : 0;
    const displayTitle = itemSummary(items, r.title);
    const shipTarget = hasCard && isShipTarget({ callType: r.call_type, items });

    if (recKst && recKst.slice(0, 10) === todayKst && recMs <= nowMs) todayCalls++;
    if (Number.isFinite(recMs) && recMs >= weekCutoffMs && recMs <= nowMs) weeklyCalls++;

    if (recKst && recMs <= nowMs) {
      const hour = Number(recKst.slice(11, 13));
      if (hour >= 8 && hour <= 19) hourCounts.set(hour, (hourCounts.get(hour) ?? 0) + 1);
    }

    if (hasCard && shippedKst && shippedKst.slice(0, 10) === todayKst && cardStatus === 'shipped') {
      shippedToday++;
    }

    if (hasCard && cardStatus === 'draft') {
      pendingConfirm++;
      if (quote > 0) {
        draftQuoteTotal += quote;
        draftQuoteCount++;
      }
    } else if (hasCard && cardStatus === 'confirmed') {
      if (shipTarget) confirmedPending++;
      if (quote > 0) {
        confirmedQuoteTotal += quote;
        confirmedQuoteCount++;
      }
    }

    if (hasCard && (cardStatus === 'draft' || cardStatus === 'confirmed') && shipTarget && r.urgent) {
      urgentPending++;
      urgentList.push({
        callId: r.id,
        title: displayTitle,
        customer: customer || '미확인 거래처',
        carModel: r.car_model || null,
        plate: r.plate || null,
        due: r.due || null,
        status: cardStatus,
      });
    }

    // 콜백·확인 지연 SLA 추적 (카드가 생성된 미확정/회신 건만 포함, 취소·출고완료 제외)
    if (hasCard && cardStatus !== 'cancelled' && cardStatus !== 'shipped' && (cardStatus === 'draft' || r.callback === 1)) {
      const elapsedMin = Number.isFinite(recMs) ? Math.max(0, Math.floor((nowMs - recMs) / 60_000)) : 0;
      callbackQueue.push({
        callId: r.id,
        title: displayTitle,
        customer: customer || '미확인 거래처',
        phone: maskPhone(r.caller_number) || '번호 미확인',
        carModel: r.car_model || null,
        plate: r.plate || null,
        urgent: Boolean(r.urgent),
        callback: Boolean(r.callback),
        callbackReason: r.callback_reason || null,
        status: cardStatus,
        recordedAt: r.recorded_at,
        elapsedMin,
        overdue: elapsedMin >= OVERDUE_MIN,
      });
    }

    // 오출고 · 반품 · 분쟁 위험 추적 (일상적 소모품 교환은 제외)
    const haystack = [r.title, r.summary, r.note, r.items, r.transcript].filter(Boolean).join(' ');
    const disputeMatch = hasCard && r.call_type === '반품·교환' ? '반품·교환' : (haystack.match(DISPUTE_RE)?.[0] || null);
    if (disputeMatch) {
      disputeList.push({
        callId: r.id,
        title: displayTitle,
        customer: customer || '미확인 거래처',
        carModel: r.car_model || null,
        callType: r.call_type || '기타',
        reason: disputeMatch,
        recordedAt: r.recorded_at,
      });
    }

    // 단골 거래처 집계
    if (customer) {
      const prev = customerMap.get(customer) || {
        customer,
        callCount: 0,
        quoteTotal: 0,
        latestCallId: r.id,
        latestAt: r.recorded_at,
      };
      prev.callCount += 1;
      prev.quoteTotal += quote;
      customerMap.set(customer, prev);
    }
  }

  callbackQueue.sort((a, b) => Number(b.overdue) - Number(a.overdue) || Number(b.urgent) - Number(a.urgent) || b.elapsedMin - a.elapsedMin);
  const overdueCallbackCount = callbackQueue.filter((item) => item.overdue).length;

  const topCustomers = [...customerMap.values()]
    .sort((a, b) => b.callCount - a.callCount || b.quoteTotal - a.quoteTotal || a.customer.localeCompare(b.customer))
    .slice(0, 5);

  const hourlyBuckets = [...hourCounts.entries()].map(([hour, count]) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}시`,
    count,
  }));
  const peakHour = hourlyBuckets.reduce((best, cur) => (cur.count > best.count ? cur : best), { hour: 9, label: '09시', count: 0 });

  const shipTotal = shippedToday + confirmedPending;
  const completionRate = shipTotal > 0 ? Math.round((shippedToday / shipTotal) * 100) : 0;

  return {
    generatedAt: new Date(nowMs).toISOString(),
    todayKst,
    slaThresholdMin: OVERDUE_MIN,
    summary: {
      todayCalls,
      weeklyCalls,
      savedMinutes: weeklyCalls * 3,
      pendingConfirm,
      overdueCallbackCount,
      openTasks,
    },
    callbackSla: {
      totalCount: callbackQueue.length,
      overdueCount: overdueCallbackCount,
      items: callbackQueue.slice(0, 8),
    },
    shippingProgress: {
      shippedToday,
      confirmedPending,
      draftCount: pendingConfirm,
      urgentPending,
      completionRate,
      urgentList: urgentList.slice(0, 5),
    },
    disputeAndReturns: {
      totalCount: disputeList.length,
      recent: disputeList.slice(0, 6),
    },
    quotePipeline: {
      draftQuoteTotal,
      draftQuoteCount,
      confirmedQuoteTotal,
      confirmedQuoteCount,
    },
    topCustomers,
    hourlyPeaks: {
      buckets: hourlyBuckets,
      peakHour,
    },
  };
}

export function register(router) {
  router.get('/api/operations/dashboard', () => buildDashboard());
  router.get('/api/operations/dashboard/badge', () => ({
    overdueCallbackCount: countOverdueCallbacks(),
  }));
}
