import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'evidence-test-'));
process.env.DATA_DIR = dir;
const { withWorkspace, db } = await import('../lib/db.mjs');
const { Router } = await import('../lib/http.mjs');
const { register } = await import('../routes/evidence.mjs');

const router = new Router();
register(router);
after(() => rmSync(dir, { recursive: true, force: true }));

const access = { workspace: { id: 'ws_eeeeeeeeeeeeeeeeeee' }, user: { id: 'u_ev' }, role: 'admin' };

function findEvidence(query) {
  return withWorkspace(access, () => {
    const match = router.match('GET', '/api/evidence/find');
    return match.route.handler({ query });
  });
}

test('분쟁 힌트 검색: 고객이 뒷범퍼를 주장해도 제네시스 앞범퍼 원음 녹음과 반대 방향 충돌을 찾아낸다', () => {
  withWorkspace(access, () => {
    const d = db();
    d.prepare(
      `INSERT INTO calls(id, created_at, recorded_at, source, status, title, original_name, caller_number, transcript, segments)
       VALUES(?, '2026-12-05T01:12:00Z', '2026-12-05T01:12:00Z', 'upload', 'ready', ?, ?, '01012345678', ?, ?)`,
    ).run(
      'call_genesis_front',
      '제네시스 G80 · 앞범퍼',
      'rec_20261205_1012.m4a',
      '여보세요, 제네시스 G80 앞범퍼 하나 보내주세요.',
      JSON.stringify([
        { start: 0.5, end: 3.0, text: '여보세요 한빛부품입니다.' },
        { start: 18.2, end: 22.4, text: '네, 제네시스 G80 앞범퍼 하나 오늘 오후로 보내주세요.' },
      ]),
    );
    d.prepare(`INSERT INTO cards(call_id, created_at, updated_at, car_model, plate, items) VALUES(?, '2026-12-05T01:12:00Z', '2026-12-05T01:12:00Z', '제네시스 G80', '12가3456', ?)`).run(
      'call_genesis_front',
      JSON.stringify([{ part: '앞범퍼', qty: 1 }]),
    );

    d.prepare(
      `INSERT INTO calls(id, created_at, recorded_at, source, status, title, original_name, caller_number, transcript, segments)
       VALUES(?, '2026-12-05T01:20:00Z', '2026-12-05T01:20:00Z', 'upload', 'ready', ?, ?, '01099998888', ?, ?)`,
    ).run(
      'call_sorento_oil',
      '쏘렌토 · 엔진오일',
      'rec_20261205_1020.m4a',
      '쏘렌토 엔진오일 필터 3개 부탁드려요.',
      JSON.stringify([{ start: 4.0, end: 8.0, text: '쏘렌토 엔진오일 필터 3개 부탁드려요.' }]),
    );

    d.prepare(
      `INSERT INTO calls(id, created_at, recorded_at, source, status, title, original_name, caller_number, transcript, segments)
       VALUES(?, '2026-12-05T01:25:00Z', '2026-12-05T01:25:00Z', 'upload', 'queued', ?, ?, '01011112222', NULL, '[]')`,
    ).run('call_batch_queued', '접수 대기 녹음', 'rec_20261205_1025.m4a');
  });

  // 고객이 "제네시스 뒷범퍼 시켰다"고 우기는 상황
  const res = findEvidence({ hint: '제네시스 뒷범퍼' });
  assert.equal(res.matches.length, 1);
  const top = res.matches[0];
  assert.equal(top.callId, 'call_genesis_front');
  assert.deepEqual(top.matchedTerms, ['제네시스']);
  assert.deepEqual(top.conflicts, [{ claimed: '뒷범퍼', recorded: '앞범퍼' }]);
  assert.equal(top.bestSegment.start, 18.2);
  assert.match(top.proofCopy, /00:18/);
  assert.match(top.proofCopy, /앞범퍼/);

  // 대량 업로드 callIds 범위 제한 및 전사 대기 건수 확인
  const batchRes = findEvidence({ hint: '제네시스 앞범퍼', callIds: 'call_genesis_front,call_batch_queued' });
  assert.equal(batchRes.totalScanned, 2);
  assert.equal(batchRes.pendingCount, 1);
  assert.equal(batchRes.matches[0].callId, 'call_genesis_front');
});
