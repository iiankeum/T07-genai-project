import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { makeWav } from './fixtures/worker-helpers.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'callnote-import-'));
const dataRoot = path.join(root, 'data');
const app = fileURLToPath(new URL('..', import.meta.url));
const bundledHistory = fileURLToPath(new URL('../../demo-data/calls.json', import.meta.url));
const now = '2026-01-16T02:00:00.000Z'; // KST 11:00
Object.assign(process.env, {
  DATA_DIR: dataRoot, DEMO_MODE: '0', AUTH_MAIL_MODE: 'direct', DIRECT_SIGNUP: '1',
  FFMPEG_PATH: path.join(root, 'missing-ffmpeg'), AI_PROVIDER: 'off', ALLOW_PAID_AI: '0',
});
const { accountDb, signup } = await import('../lib/auth.mjs');
const { openDb, newId } = await import('../lib/db.mjs');
const { sha256 } = await import('../lib/audio.mjs');

after(() => {
  accountDb().close();
  fs.rmSync(root, { recursive: true, force: true });
});

let accountNumber = 0;
async function workspace() {
  const { workspaceId } = await signup({
    email: `fake${++accountNumber}@example.invalid`, password: 'fake-only-1234', name: '가짜 관리자',
    workspaceName: '가짜 부품 작업공간', agreeTerms: true, agreePrivacy: true,
  });
  return workspaceId;
}

const directory = (id) => path.join(dataRoot, 'workspaces', id);
function inDb(id, fn) {
  const d = openDb(path.join(directory(id), 'callnote.sqlite'));
  try { return fn(d); } finally { d.close(); }
}

function node(args) {
  const out = spawnSync(process.execPath, args, { cwd: app, encoding: 'utf8' });
  if (out.error) throw out.error;
  return out;
}

function cli(args) {
  return node(['tools/import-workspace-calls.mjs', ...args]);
}

function result(out) {
  assert.equal(out.status, 0, out.stderr);
  return JSON.parse(out.stdout);
}

function run(args, at = now) {
  return node(['--input-type=module', '-e', `
    import { runImport } from './tools/import-workspace-calls.mjs';
    try { console.log(JSON.stringify(await runImport(process.argv.slice(1), { now: new Date('${at}') }))); }
    catch (e) { console.error(e.message); process.exitCode = 1; }
  `, '--', ...args]);
}

function dashboard(id) {
  return result(node(['--input-type=module', '-e', `
    import { withWorkspace } from './lib/db.mjs';
    import { buildDashboard } from './routes/dashboard.mjs';
    console.log(JSON.stringify(withWorkspace({workspace: {id: process.argv[1]}}, () => buildDashboard(Date.parse('${now}')))));
  `, id]));
}

function fixtureQueue(name, count = 10) {
  const folder = fs.mkdtempSync(path.join(root, `${name}-wav-`));
  const calls = [];
  for (let n = 1; n <= count; n++) {
    const id = `p${String(n).padStart(2, '0')}`;
    calls.push({ id, time: n < 6 ? '09:15' : '23:30', phone: '010-0000-0001', customer: '가짜 정비소' });
    fs.writeFileSync(path.join(folder, `${id}.wav`), makeWav(1, { freq: 500 + n }));
  }
  const script = path.join(folder, 'fake-calls.json');
  fs.writeFileSync(script, JSON.stringify({ calls }));
  return { folder, args: ['--queue', folder, '--calls', script] };
}

test('이력 미리보기, 날짜와 카드 상태, WAV 원본 복사, 견적, 반복 실행과 대시보드', async () => {
  const id = await workspace();
  const other = await workspace();
  const folder = fs.mkdtempSync(path.join(root, 'history-wav-'));
  const wav = makeWav(1.5, { rate: 8000 });
  fs.writeFileSync(path.join(folder, 'c49.wav'), wav);
  const args = ['--workspace', id, '--batch', 'fake-history', '--history', bundledHistory,
    '--as-of', '2026-01-16', '--audio-dir', folder, '--exclude', 'c45', '--quotes'];
  const preview = result(cli(args));
  assert.equal(preview.dryRun, true);
  assert.equal(preview.calls, 49);
  assert.equal(preview.recordings, 1);
  assert.deepEqual(preview.excludes, ['c24', 'c27', 'c28', 'c39', 'c45']);
  assert.equal(preview.byDate['2026-01-16'], undefined);
  assert.ok(Object.keys(preview.byDate).every((day) => day >= '2026-01-02' && day < '2026-01-16'));
  const yesterday = result(cli([...args, '--days', '1']));
  assert.deepEqual(yesterday.byDate, { '2026-01-15': 5 });
  assert.equal(fs.existsSync(path.dirname(directory(id))), false);

  const applied = result(run([...args, '--apply']));
  assert.deepEqual(applied, { ...preview, dryRun: false });
  assert.equal(fs.existsSync(directory(other)), false);
  assert.equal(fs.existsSync(directory('demo')), false);
  assert.equal(fs.existsSync(path.join(dataRoot, 'callnote.sqlite')), false);
  assert.equal(accountDb().prepare('SELECT ai_mode FROM workspaces WHERE id = ?').get(id).ai_mode, 'off');

  inDb(id, (d) => {
    assert.equal(d.prepare('SELECT count(*) AS n FROM calls WHERE is_fake = 1 AND source = ?').get('seed').n, 49);
    assert.equal(d.prepare('SELECT count(*) AS n FROM cards').get().n, 49);
    assert.equal(d.prepare('SELECT count(*) AS n FROM jobs').get().n, 0);
    const rows = d.prepare('SELECT status, count(*) AS n FROM cards GROUP BY status').all();
    assert.deepEqual(Object.fromEntries(rows.map(({ status, n }) => [status, n])), preview.byCardStatus);
    assert.ok(rows.some(({ status }) => status === 'cancelled'));
    assert.ok(rows.some(({ status }) => status === 'shipped'));
    const read = (suffix) => d.prepare('SELECT * FROM calls JOIN cards ON cards.call_id = calls.id WHERE calls.id = ?').get(`import_fake-history_history_${suffix}`);
    const call = read('c49');
    assert.equal(call.recorded_at, '2026-01-15T06:20:00.000Z');
    assert.equal(call.status, 'confirmed');
    assert.ok(call.quote_amount >= 10_000 && call.quote_amount <= 400_000);
    assert.equal(JSON.parse(call.evidence).quoteAmount, undefined);
    assert.match(call.note, /시연용 가짜 견적/);
    assert.equal(call.duration_sec, 1.5);
    assert.equal(call.audio_sha256, sha256(wav));
    assert.equal(call.original_name, 'c49.wav');
    assert.deepEqual(fs.readFileSync(path.join(directory(id), call.audio_file)), wav);
    assert.ok(JSON.parse(call.segments).every((segment) => ['정비소', '대리점'].includes(segment.speaker)));
    assert.ok(call.transcript.includes(JSON.parse(call.segments)[0].text));
    assert.equal(read('c04').urgent, 1);
    assert.equal(read('c12').callback, 1);
    assert.ok(JSON.parse(read('c12').ask_back).length);
    assert.ok(read('c58').shipped_at);
    for (const absent of ['c24', 'c27', 'c28', 'c39', 'c45', 'c50']) assert.equal(read(absent), undefined);
  });

  const dbFiles = fs.readdirSync(directory(id)).sort();
  const databaseFile = path.join(directory(id), 'callnote.sqlite');
  const before = sha256(fs.readFileSync(databaseFile));
  assert.equal(result(run(args)).calls, 0);
  assert.equal(sha256(fs.readFileSync(databaseFile)), before);
  assert.deepEqual(fs.readdirSync(directory(id)).sort(), dbFiles);
  const rerun = result(run([...args, '--apply']));
  assert.equal(rerun.calls, 0);
  assert.equal(rerun.skipped, 49);
  assert.deepEqual(fs.readdirSync(directory(id)).sort(), dbFiles);
  assert.equal(fs.readdirSync(path.join(directory(id), 'audio')).length, 1);
  const view = dashboard(id);
  assert.equal(view.summary.todayCalls, 0);
  assert.ok(view.summary.weeklyCalls > 0);
  assert.ok(view.topCustomers.length > 0);
  assert.equal(view.shippingProgress.shippedToday, 1);
  assert.ok(view.shippingProgress.confirmedPending > 0);
  assert.ok(view.quotePipeline.confirmedQuoteTotal > 0);

  const queued = fixtureQueue('history');
  const queueArgs = ['--workspace', id, '--batch', 'fake-history', ...queued.args];
  assert.equal(result(run([...queueArgs, '--apply'])).calls, 10);
  assert.equal(dashboard(id).summary.todayCalls, 10);
});

test('demo, legacy, 없는 공간과 비활성 관리자를 거부하고 새 공간을 만들지 않는다', async () => {
  const inactive = await workspace();
  accountDb().prepare('UPDATE memberships SET active = 0 WHERE workspace_id = ?').run(inactive);
  const missing = newId('ws');
  for (const id of ['demo', 'legacy', missing, inactive]) {
    const args = ['--workspace', id, '--batch', 'fake-rejected', '--history', bundledHistory];
    const out = cli(args);
    assert.equal(out.status, 1);
    assert.match(out.stderr, /작업공간/);
    assert.equal(fs.existsSync(directory(id)), false);
  }
});

test('큐는 오늘 KST에 가짜 10건과 실제 대기 일감만 넣으며 재실행해도 건수가 같다', async () => {
  const id = await workspace();
  const fixture = fixtureQueue('queue');
  const args = ['--workspace', id, '--batch', 'fake-queue', ...fixture.args];
  const preview = result(run([...args, '--dry-run']));
  assert.deepEqual(preview.byDate, { '2026-01-16': 10 });
  assert.deepEqual(preview.byCardStatus, {});
  assert.equal(preview.recordings, 10);
  assert.equal(fs.existsSync(directory(id)), false);

  assert.equal(result(run([...args, '--apply'])).calls, 10);
  inDb(id, (d) => {
    const calls = d.prepare('SELECT * FROM calls JOIN jobs ON jobs.call_id = calls.id ORDER BY calls.id').all();
    assert.equal(calls.length, 10);
    assert.equal(d.prepare('SELECT count(*) AS n FROM cards').get().n, 0);
    for (const [i, row] of calls.entries()) {
      assert.equal(row.call_id, `import_fake-queue_queue_p${String(i + 1).padStart(2, '0')}`);
      assert.equal(row.recorded_at, i < 5 ? '2026-01-16T00:15:00.000Z' : '2026-01-16T01:55:00.000Z');
      assert.equal(row.status, 'queued');
      assert.equal(row.state, 'queued');
      assert.equal(row.is_fake, 1);
      assert.equal(row.source, 'upload');
      assert.equal(row.customer, '가짜 정비소');
      assert.equal(row.caller_number, '01000000001');
      assert.equal(row.transcript, null);
      assert.equal(row.audio_sha256, sha256(fs.readFileSync(path.join(fixture.folder, row.original_name))));
      assert.ok(fs.existsSync(path.join(directory(id), row.audio_file)));
    }
  });
  assert.equal(result(run([...args, '--apply'])).calls, 0);
  const differentBatch = run([...args.slice(0, 3), 'fake-other-batch', ...fixture.args, '--apply']);
  assert.equal(differentBatch.status, 1);
  assert.match(differentBatch.stderr, /같은 원본 녹음/);
  assert.equal(fs.readdirSync(path.join(directory(id), 'audio')).length, 10);
  const leased = result(node(['--input-type=module', '-e', `
    import { withWorkspace } from './lib/db.mjs';
    import { claim } from './lib/jobs.mjs';
    console.log(JSON.stringify(withWorkspace({workspace: {id: process.argv[1]}}, () => claim('fake-worker'))));
  `, id]));
  assert.match(leased.call_id, /^import_fake-queue_queue_p\d{2}$/);
  assert.equal(leased.state, 'leased');
});

test('ID 충돌과 일감 저장 실패는 전체 배치를 되돌리고 이 실행의 녹음을 정리한다', async () => {
  const id = await workspace();
  const fixture = fixtureQueue('rollback');
  const args = ['--workspace', id, '--batch', 'fake-rollback', ...fixture.args, '--apply'];
  const collision = 'import_fake-rollback_queue_p10';
  inDb(id, (d) => d.prepare(`INSERT INTO calls(id, created_at, recorded_at, source, status) VALUES(?, ?, ?, 'upload', 'ready')`).run(collision, now, now));
  const filesBefore = fs.readdirSync(directory(id));
  const rejected = run(args);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /ID가 충돌/);
  assert.deepEqual(fs.readdirSync(directory(id)), filesBefore);
  inDb(id, (d) => {
    assert.equal(d.prepare('SELECT count(*) AS n FROM calls').get().n, 1);
    d.prepare('DELETE FROM calls WHERE id = ?').run(collision);
    d.exec(`CREATE TRIGGER broken_job BEFORE INSERT ON jobs WHEN NEW.call_id = '${collision}'
      BEGIN SELECT RAISE(ABORT, '가짜 일감 저장 실패'); END`);
  });
  const failed = run(args);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /가짜 일감 저장 실패/);
  inDb(id, (d) => {
    assert.equal(d.prepare('SELECT count(*) AS n FROM calls').get().n, 0);
    assert.equal(d.prepare('SELECT count(*) AS n FROM jobs').get().n, 0);
    assert.equal(d.prepare('SELECT count(*) AS n FROM meta').get().n, 0);
    d.exec('DROP TRIGGER broken_job');
  });
  assert.deepEqual(fs.readdirSync(path.join(directory(id), 'audio')), []);
  assert.equal(result(run(args)).calls, 10);
});

test('날짜 이동은 지정한 묶음의 통화·카드·일감과 날짜형 납기를 옮기고 7일 및 오늘 집계에 반영된다', async () => {
  const id = await workspace();
  const base = ['--workspace', id, '--batch', 'fake-rebase'];
  const rebaseArgs = [...base, '--rebase', '--to', '2026-01-16'];
  const yesterday = '2026-01-15T09:00:00.000Z';
  const sheet = path.join(root, 'fake-rebase-history.json');
  const scripted = (callId, days, due) => ({
    id: callId, days_ago: days, time: '12:15', turns: [{ who: 'shop', say: '가짜 정비소입니다. 필터 한 개 주세요.' }],
    gold: { customer: '가짜 정비소', intent: '주문', is_order: true, status: 'shipped', delivery: due,
      items: [{ part: '필터', qty: 1 }] },
  });
  fs.writeFileSync(sheet, JSON.stringify([scripted('f01', 7, '2026-01-20 14:30'), scripted('f02', 1, '내일 10:00')]));
  assert.equal(result(run([...rebaseArgs, '--dry-run'])).matched, 0);
  assert.equal(fs.existsSync(directory(id)), false);
  const history = ['--history', sheet, '--as-of', '2026-01-15', '--apply'];
  assert.equal(result(run([...base, ...history], yesterday)).calls, 2);
  assert.equal(result(run(['--workspace', id, '--batch', 'fake-rebase_history_other', ...history], yesterday)).calls, 2);
  const queue = fixtureQueue('rebase', 1);
  assert.equal(result(run([...base, ...queue.args, '--apply'], yesterday)).calls, 1);

  const old = 'import_fake-rebase_history_f01';
  const recent = 'import_fake-rebase_history_f02';
  const queued = 'import_fake-rebase_queue_p01';
  const other = 'import_fake-rebase_history_other_history_f02';
  const manual = 'import_fake-rebase_history_manual';
  const happened = '2026-01-15T00:30:00.000Z';
  inDb(id, (d) => {
    d.prepare('INSERT INTO calls(id, created_at, recorded_at, source, status, is_fake) VALUES (?, ?, ?, ?, ?, 0)')
      .run(manual, happened, happened, 'upload', 'ready');
    d.prepare("INSERT INTO cards(call_id, status, created_at, updated_at, confirmed_at, due) VALUES (?, 'confirmed', ?, ?, ?, ?)")
      .run(queued, happened, happened, happened, '2026-01-16');
    d.prepare('UPDATE calls SET created_at = ? WHERE id = ?').run(happened, queued);
    d.prepare("UPDATE jobs SET state = 'done', created_at = ?, leased_at = ?, finished_at = ? WHERE call_id = ?")
      .run(happened, '2026-01-15T00:31:00.000Z', '2026-01-15T00:32:00.000Z', queued);
    // 이전 도구에서 쓴 SHA 단독 기록도 두 모드에서 읽을 수 있어야 한다.
    const legacy = d.prepare("UPDATE meta SET value = substr(value, instr(value, ':') + 1) WHERE key = ?");
    for (const callId of [old, queued]) legacy.run(`workspace-import:${callId}`);
  });
  const snapshot = () => inDb(id, (d) => Object.fromEntries(['calls', 'cards', 'jobs', 'meta'].map((table) => [table, d.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all()])));
  const before = snapshot();
  const boardBefore = dashboard(id);
  assert.equal(boardBefore.summary.todayCalls, 0);
  const preview = result(run(rebaseArgs));
  assert.equal(preview.shiftDays, 1);
  assert.equal(preview.matched, 3);
  assert.equal(preview.calls, 3);
  assert.equal(preview.cards, 3);
  assert.equal(preview.jobs, 1);
  assert.deepEqual(preview.byDate, { '2026-01-09': 1, '2026-01-15': 1, '2026-01-16': 1 });
  assert.deepEqual(snapshot(), before);

  inDb(id, (d) => d.exec("CREATE TRIGGER broken_rebase BEFORE UPDATE ON jobs BEGIN SELECT RAISE(ABORT, '가짜 날짜 이동 실패'); END"));
  const rejected = run([...rebaseArgs, '--apply']);
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /가짜 날짜 이동 실패/);
  assert.deepEqual(snapshot(), before);
  inDb(id, (d) => d.exec('DROP TRIGGER broken_rebase'));

  assert.deepEqual(result(run([...rebaseArgs, '--apply'])), { ...preview, dryRun: false });
  const afterState = snapshot();
  const call = (state, callId) => state.calls.find((row) => row.id === callId);
  const card = (state, callId) => state.cards.find((row) => row.call_id === callId);
  for (const unaffected of [manual, other]) assert.deepEqual(call(afterState, unaffected), call(before, unaffected));
  assert.deepEqual(card(afterState, other), card(before, other));
  assert.deepEqual(afterState.meta, before.meta);
  const nextDay = (when) => new Date(Date.parse(when) + 86_400_000).toISOString();
  for (const affected of [old, recent, queued]) {
    assert.equal(call(afterState, affected).recorded_at, nextDay(call(before, affected).recorded_at));
    assert.equal(call(afterState, affected).created_at, nextDay(call(before, affected).created_at));
    assert.equal(call(afterState, affected).title, call(before, affected).title);
    assert.equal(card(afterState, affected).revision, card(before, affected).revision + 1);
    for (const field of ['created_at', 'updated_at', 'confirmed_at', 'shipped_at']) {
      const original = card(before, affected)[field];
      assert.equal(card(afterState, affected)[field], original ? nextDay(original) : null);
    }
  }
  assert.equal(card(afterState, old).due, '2026-01-21 14:30');
  assert.equal(JSON.parse(card(afterState, old).ai_draft).due, '2026-01-21 14:30');
  assert.equal(card(afterState, recent).due, '내일 10:00');
  assert.equal(card(afterState, queued).due, '2026-01-17');
  for (const field of ['created_at', 'leased_at', 'finished_at']) assert.equal(afterState.jobs[0][field], nextDay(before.jobs[0][field]));
  assert.equal(dashboard(id).summary.weeklyCalls, boardBefore.summary.weeklyCalls + 1);
  assert.equal(dashboard(id).summary.todayCalls, 1);
  assert.equal(dashboard(id).shippingProgress.shippedToday, 1);
  const calendar = result(node(['--input-type=module', '-e', `
    import { withWorkspace } from './lib/db.mjs';
    import { Router } from './lib/http.mjs';
    import { register } from './routes/operations.mjs';
    const router = new Router();
    register(router);
    const { route } = router.match('GET', '/api/calendar');
    const query = { from: '2026-01-16', to: '2026-01-21' };
    console.log(JSON.stringify(withWorkspace({workspace: {id: process.argv[1]}}, () => route.handler({query}))));
  `, id]));
  assert.ok(calendar.events.some((e) => e.orderId === old && e.type === 'parts' && e.date === '2026-01-21' && e.time === '14:30'));
  assert.ok(calendar.events.some((e) => e.orderId === recent && e.type === 'release' && e.date === '2026-01-16' && e.time === '09:00'));
  assert.equal(result(run([...base, '--rebase', '--apply'])).calls, 0);
  assert.deepEqual(snapshot(), afterState);
});

test('08시 전에도 미래 녹음을 녹음 순서대로 3분 간격에 넣고 진행 중인 임대를 보존한다', async () => {
  const id = await workspace();
  const base = ['--workspace', id, '--batch', 'fake-early'];
  const queue = fixtureQueue('early');
  const rebaseArgs = [...base, '--rebase'];
  const early = '2026-01-15T21:55:00.000Z'; // 1월 16일 06:55 KST
  assert.equal(result(run([...base, ...queue.args, '--apply'], '2026-01-15T14:59:00.000Z')).calls, 10);
  const callId = 'import_fake-early_queue_p01';
  const leasedAt = '2026-01-15T21:54:30.000Z';
  const leaseUntil = '2026-01-15T22:01:00.000Z';
  inDb(id, (d) => {
    d.exec("UPDATE calls SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', recorded_at, '+1 minute')");
    d.prepare("UPDATE jobs SET state = 'leased', leased_at = ?, lease_until = ? WHERE call_id = ?").run(leasedAt, leaseUntil, callId);
  });
  const preview = result(run([...rebaseArgs, '--dry-run'], early));
  assert.equal(preview.to, '2026-01-16');
  assert.equal(preview.packed, 10);
  assert.equal(preview.retainedLeases, 1);
  assert.deepEqual(result(run([...rebaseArgs, '--apply'], early)), { ...preview, dryRun: false });
  inDb(id, (d) => {
    const calls = d.prepare('SELECT id, recorded_at, created_at, title FROM calls ORDER BY recorded_at, id').all();
    for (const [index, call] of calls.entries()) {
      const expected = new Date(Date.parse('2026-01-15T21:26:00Z') + index * 180_000);
      assert.equal(call.id, `import_fake-early_queue_p${String(index + 1).padStart(2, '0')}`);
      assert.equal(call.recorded_at, expected.toISOString());
      assert.equal(Date.parse(call.created_at) - expected.getTime(), 60_000);
      const kstTime = new Date(expected.getTime() + 9 * 3_600_000).toISOString().slice(11, 16);
      assert.equal(call.title.split(' · ')[2], kstTime);
    }
    const lease = d.prepare('SELECT state, leased_at, lease_until FROM jobs WHERE call_id = ?').get(callId);
    assert.equal(lease.state, 'leased');
    assert.equal(lease.leased_at, leasedAt);
    assert.equal(lease.lease_until, leaseUntil);
  });
  assert.equal(result(run([...rebaseArgs, '--apply'], early)).calls, 0);
});
