import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';

process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), 'ahmatda-dashboard-'));
process.env.DEMO_MODE = '1';
process.env.AI_PROVIDER = 'off';

const { buildRouter, createApp } = await import('../server.mjs');
const { db, withWorkspace } = await import('../lib/db.mjs');
const { demoAccess } = await import('../lib/auth.mjs');
const { buildDashboard } = await import('../routes/dashboard.mjs');

let srv, base;

before(async () => {
  const { router } = await buildRouter();
  srv = http.createServer(createApp(router));
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${srv.address().port}`;
});

after(async () => {
  await new Promise((resolve) => {
    srv.closeAllConnections();
    srv.close(resolve);
  });
});

function clearDemoDb() {
  withWorkspace(demoAccess(), () => {
    const d = db();
    d.prepare('DELETE FROM operation_tasks').run();
    d.prepare('DELETE FROM cards').run();
    d.prepare('DELETE FROM calls').run();
  });
}

test('GET /api/operations/dashboard coexists with legacy GET /api/dashboard', async () => {
  clearDemoDb();
  const [opsRes, legacyRes, badgeRes] = await Promise.all([
    fetch(base + '/api/operations/dashboard'),
    fetch(base + '/api/dashboard?day=2026-12-05'),
    fetch(base + '/api/operations/dashboard/badge'),
  ]);
  assert.equal(opsRes.status, 200);
  assert.equal(legacyRes.status, 200);
  assert.equal(badgeRes.status, 200);

  const ops = await opsRes.json();
  assert.equal(ops.summary.todayCalls, 0);
  assert.equal(ops.summary.overdueCallbackCount, 0);
  assert.equal(ops.shippingProgress.completionRate, 0);
  assert.equal(ops.hourlyPeaks.buckets.length, 12);

  // Legacy Today dashboard keeps its exact contract
  const legacy = await legacyRes.json();
  assert.equal(legacy.day, '2026-12-05');
  assert.ok(legacy.stats);
  assert.ok(Array.isArray(legacy.todos));

  const badge = await badgeRes.json();
  assert.equal(badge.overdueCallbackCount, 0);
});

test('dashboard computes SLA overdue alerts, shipping target filtering, dispute precision, top customers, and hourly peaks', async () => {
  clearDemoDb();
  // Fixed anchor: 2026-12-05 14:30:00 KST (= 05:30:00Z)
  const nowMs = Date.parse('2026-12-05T05:30:00.000Z');
  const isoAtKst = (dateStr, hm) => new Date(`${dateStr}T${hm}:00+09:00`).toISOString();

  withWorkspace(demoAccess(), () => {
    const d = db();
    const insertCall = d.prepare(`
      INSERT INTO calls(id, created_at, recorded_at, source, status, title, customer, caller_number, transcript, is_fake)
      VALUES(?, ?, ?, 'upload', 'ready', ?, ?, ?, ?, 1)
    `);
    const insertCard = d.prepare(`
      INSERT INTO cards(call_id, status, call_type, customer, car_model, plate, items, urgent, due, quote_amount, ask_back, callback, callback_reason, note, created_at, updated_at, shipped_at)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1) Overdue urgent draft (10:00 KST -> 270 min elapsed, overdue!) + follow-up question
    const t1 = isoAtKst('2026-12-05', '10:00');
    insertCall.run('c-overdue', t1, t1, '한빛공업사 · 앞범퍼', '한빛공업사', '010-1234-5678', '제네시스 앞범퍼 주문합니다');
    insertCard.run('c-overdue', 'draft', '주문', '한빛공업사', 'G80', '12가3456', JSON.stringify([{ part: '앞범퍼', qty: 1 }]), 1, '오늘 오후', 420000, JSON.stringify(['도색 포함 여부 확인']), 1, '재고 회신 필요', null, t1, t1, null);

    // 2) Recent draft (14:20 KST -> 10 min elapsed, NOT overdue) mentioning routine '오일 교환 견적' (must NOT trigger dispute!)
    const t2 = isoAtKst('2026-12-05', '14:20');
    insertCall.run('c-recent', t2, t2, '성수모터스 · 오일 교환', '성수모터스', '010-2222-3333', '엔진오일 교환 견적 문의드립니다');
    insertCard.run('c-recent', 'draft', '재고·단가 문의', '성수모터스', '쏘렌토', '34나5678', JSON.stringify([]), 0, null, 80000, '[]', 0, null, null, t2, t2, null);

    // 3) Confirmed ship-target order (10:30 KST) + real dispute
    const t3 = isoAtKst('2026-12-05', '10:30');
    insertCall.run('c-dispute', t3, t3, '한빛공업사 · 뒷범퍼 교환', '한빛공업사', '010-1234-5678', '어제 오출고로 반대쪽 부품이 왔어요');
    insertCard.run('c-dispute', 'confirmed', '반품·교환', '한빛공업사', 'G80', '12가3456', JSON.stringify([{ part: '뒷범퍼', qty: 1 }]), 1, '오늘 긴급', 350000, '[]', 0, null, '오출고 회수 필요', t3, t3, null);

    // 4) Confirmed non-ship inquiry (no items, 재고·단가 문의) -> must NOT inflate confirmedPending or urgentPending
    const tInquiry = isoAtKst('2026-12-05', '11:00');
    insertCall.run('c-inquiry', tInquiry, tInquiry, '강남정비 · 재고 문의', '강남정비', '010-3333-4444', '재고만 확인했습니다');
    insertCard.run('c-inquiry', 'confirmed', '재고·단가 문의', '강남정비', '아반떼', null, '[]', 1, null, 0, '[]', 0, null, null, tInquiry, tInquiry, null);

    // 5) Shipped today (09:15 KST)
    const t4 = isoAtKst('2026-12-05', '09:15');
    const ship4 = isoAtKst('2026-12-05', '11:00');
    insertCall.run('c-shipped', t4, t4, '대광카센터 · 브레이크 패드', '대광카센터', '010-9999-0000', '패드 발송 완료');
    insertCard.run('c-shipped', 'shipped', '주문', '대광카센터', '카니발', '56다7890', JSON.stringify([{ part: '브레이크 패드', qty: 1 }]), 0, '오늘 오전', 150000, '[]', 0, null, null, t4, ship4, ship4);

    // 6) Queued recording without card -> must NOT count as draft or overdue callback
    d.prepare(`INSERT INTO calls(id, created_at, recorded_at, source, status, title, is_fake)
      VALUES('c-queued-nocard', ?, ?, 'upload', 'queued', '전사 대기 녹음', 1)`).run(t1, t1);

    // 7) Future-dated ingest call -> must NOT inflate todayCalls or weeklyCalls
    const tFuture = isoAtKst('2026-12-06', '09:00');
    insertCall.run('c-future', tFuture, tFuture, '미래 시각 통화', '미래정비', '010-7777-8888', '내일 예약');

    // Manual open task
    d.prepare('INSERT INTO operation_tasks(id, title, call_id, done, created_at) VALUES(?, ?, ?, 0, ?)').run('t-1', '앞범퍼 재고 확인', 'c-overdue', t1);
  });

  const data = withWorkspace(demoAccess(), () => buildDashboard(nowMs));

  // Summary: 6 past/today calls (c-future excluded), 2 open tasks (1 manual + 1 ask_back follow-up)
  assert.equal(data.summary.todayCalls, 6);
  assert.equal(data.summary.weeklyCalls, 6);
  assert.equal(data.summary.savedMinutes, 18);
  assert.equal(data.summary.pendingConfirm, 2);
  assert.equal(data.summary.overdueCallbackCount, 1);
  assert.equal(data.summary.openTasks, 2);

  // Callback SLA: c-overdue first (270m), c-recent second (10m); c-queued-nocard excluded
  assert.equal(data.callbackSla.totalCount, 2);
  assert.equal(data.callbackSla.overdueCount, 1);
  assert.equal(data.callbackSla.items[0].callId, 'c-overdue');

  // Shipping progress: 1 shipped today, 1 confirmed ship-target (c-inquiry excluded!) -> 50%
  assert.equal(data.shippingProgress.shippedToday, 1);
  assert.equal(data.shippingProgress.confirmedPending, 1);
  assert.equal(data.shippingProgress.urgentPending, 2);
  assert.equal(data.shippingProgress.completionRate, 50);

  // Dispute & returns: only c-dispute (routine '오일 교환' excluded!)
  assert.equal(data.disputeAndReturns.totalCount, 1);
  assert.equal(data.disputeAndReturns.recent[0].callId, 'c-dispute');

  // Quote pipeline & top customers
  assert.equal(data.quotePipeline.draftQuoteTotal, 500000);
  assert.equal(data.topCustomers[0].customer, '한빛공업사');
  assert.equal(data.topCustomers[0].callCount, 2);

  // Hourly peaks: 10시 has 3 calls (c-overdue, c-dispute, c-queued-nocard)
  assert.equal(data.hourlyPeaks.peakHour.hour, 10);
  assert.equal(data.hourlyPeaks.peakHour.count, 3);
});
