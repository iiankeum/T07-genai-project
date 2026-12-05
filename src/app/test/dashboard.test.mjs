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

test('GET /api/dashboard returns clean zeroed structure on empty workspace', async () => {
  clearDemoDb();
  const res = await fetch(base + '/api/dashboard');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.summary.todayCalls, 0);
  assert.equal(data.summary.overdueCallbackCount, 0);
  assert.equal(data.shippingProgress.completionRate, 0);
  assert.equal(data.disputeAndReturns.totalCount, 0);
  assert.equal(data.topCustomers.length, 0);
  assert.equal(data.hourlyPeaks.buckets.length, 12);
});

test('dashboard computes SLA overdue alerts, shipping progress, dispute tracker, top customers, and hourly peaks', async () => {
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
      INSERT INTO cards(call_id, status, call_type, customer, car_model, plate, items, urgent, due, quote_amount, callback, callback_reason, note, created_at, updated_at, shipped_at)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    // 1) Overdue urgent draft (10:00 KST -> 270 min elapsed, overdue!)
    const t1 = isoAtKst('2026-12-05', '10:00');
    insertCall.run('c-overdue', t1, t1, '한빛공업사 · 앞범퍼', '한빛공업사', '010-1234-5678', '제네시스 앞범퍼 주문합니다', );
    insertCard.run('c-overdue', 'draft', '주문', '한빛공업사', 'G80', '12가3456', JSON.stringify([{ part: '앞범퍼', qty: 1 }]), 1, '오늘 오후', 420000, 1, '재고 회신 필요', null, t1, t1, null);

    // 2) Recent draft (14:20 KST -> 10 min elapsed, NOT overdue)
    const t2 = isoAtKst('2026-12-05', '14:20');
    insertCall.run('c-recent', t2, t2, '성수모터스 · 오일필터', '성수모터스', '010-2222-3333', '오일필터 두 개 견적 주세요');
    insertCard.run('c-recent', 'draft', '재고·단가 문의', '성수모터스', '쏘렌토', '34나5678', JSON.stringify([{ part: '오일필터', qty: 2 }]), 0, null, 80000, 0, null, null, t2, t2, null);

    // 3) Confirmed ready-to-ship (10:30 KST) + dispute mention in transcript!
    const t3 = isoAtKst('2026-12-05', '10:30');
    insertCall.run('c-dispute', t3, t3, '한빛공업사 · 뒷범퍼 교환', '한빛공업사', '010-1234-5678', '어제 오출고로 반대쪽 부품이 왔어요 교환해주세요');
    insertCard.run('c-dispute', 'confirmed', '반품·교환', '한빛공업사', 'G80', '12가3456', JSON.stringify([{ part: '뒷범퍼', qty: 1 }]), 1, '오늘 긴급', 350000, 0, null, '오출고 회수 필요', t3, t3, null);

    // 4) Shipped today (09:15 KST)
    const t4 = isoAtKst('2026-12-05', '09:15');
    const ship4 = isoAtKst('2026-12-05', '11:00');
    insertCall.run('c-shipped', t4, t4, '대광카센터 · 브레이크 패드', '대광카센터', '010-9999-0000', '패드 발송 완료');
    insertCard.run('c-shipped', 'shipped', '주문', '대광카센터', '카니발', '56다7890', JSON.stringify([{ part: '브레이크 패드', qty: 1 }]), 0, '오늘 오전', 150000, 0, null, null, t4, ship4, ship4);

    // 5) Open task
    d.prepare('INSERT INTO operation_tasks(id, title, call_id, done, created_at) VALUES(?, ?, ?, 0, ?)').run('t-1', '앞범퍼 재고 확인', 'c-overdue', t1);
  });

  const data = withWorkspace(demoAccess(), () => buildDashboard(nowMs));

  // Summary
  assert.equal(data.summary.todayCalls, 4);
  assert.equal(data.summary.weeklyCalls, 4);
  assert.equal(data.summary.savedMinutes, 12);
  assert.equal(data.summary.pendingConfirm, 2);
  assert.equal(data.summary.overdueCallbackCount, 1);
  assert.equal(data.summary.openTasks, 1);

  // Callback SLA: c-overdue first (270m, overdue=true), c-recent second (10m, overdue=false)
  assert.equal(data.callbackSla.totalCount, 2);
  assert.equal(data.callbackSla.overdueCount, 1);
  assert.equal(data.callbackSla.items[0].callId, 'c-overdue');
  assert.equal(data.callbackSla.items[0].overdue, true);
  assert.equal(data.callbackSla.items[0].elapsedMin, 270);
  assert.equal(data.callbackSla.items[1].callId, 'c-recent');
  assert.equal(data.callbackSla.items[1].overdue, false);

  // Shipping progress: 1 shipped today, 1 confirmed pending -> 50%
  assert.equal(data.shippingProgress.shippedToday, 1);
  assert.equal(data.shippingProgress.confirmedPending, 1);
  assert.equal(data.shippingProgress.urgentPending, 2);
  assert.equal(data.shippingProgress.completionRate, 50);

  // Dispute & returns
  assert.equal(data.disputeAndReturns.totalCount, 1);
  assert.equal(data.disputeAndReturns.recent[0].callId, 'c-dispute');

  // Quote pipeline & top customers
  assert.equal(data.quotePipeline.draftQuoteTotal, 500000);
  assert.equal(data.quotePipeline.draftQuoteCount, 2);
  assert.equal(data.quotePipeline.confirmedQuoteTotal, 350000);
  assert.equal(data.topCustomers[0].customer, '한빛공업사');
  assert.equal(data.topCustomers[0].callCount, 2);
  assert.equal(data.topCustomers[0].quoteTotal, 770000);

  // Hourly peaks: 10시 has 2 calls (10:00 and 10:30)
  assert.equal(data.hourlyPeaks.peakHour.hour, 10);
  assert.equal(data.hourlyPeaks.peakHour.count, 2);

  // Live HTTP check too
  const res = await fetch(base + '/api/dashboard');
  assert.equal(res.status, 200);
  const live = await res.json();
  assert.equal(live.disputeAndReturns.totalCount, 1);
});
