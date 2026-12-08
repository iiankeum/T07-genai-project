// 관리자: 암호 로그인 · 체험 신청 보기 · 사용량 · 데모 초기화 · 통화 지우기. 시작할 때 가짜 데모 데이터를 넣는다.
// 로그에는 동작 이름만 남긴다(암호 · 신청 내용 · IP 는 남기지 않는다).
import { config } from '../lib/config.mjs';
import { aiStatus } from '../lib/ai.mjs';
import { db, globalDb, nowIso, newId } from '../lib/db.mjs';
import { accountDb, requestAccess, requireRole } from '../lib/auth.mjs';
import { HttpError, readJson } from '../lib/http.mjs';
import {
  limit, adminLogin, adminCookie, adminLogout, adminLogoutCookie, isAdmin, requireAdmin, kstDay, usageCount,
} from '../lib/security.mjs';
import { seedDemo, placeSeed } from '../lib/seed.mjs';
import { removeAudio } from '../lib/audio.mjs';
import { deleteCall } from './calls.mjs';
import { workerStatus } from './system.mjs';
import { visitStats } from '../lib/visits.mjs';
import { parseJson } from '../lib/db.mjs';

const ROLL_EVERY_MS = 10 * 60_000; // 10분마다(새벽에 미래가 된 시드 통화를 고치려고)
let rollTimer = null;

/** 서버가 뜰 때: 비어 있으면 가짜 데모 데이터를 넣고, 오늘 통화가 없으면 시드 날짜를 오늘로 */
export async function start() {
  try {
    const seeded = await seedDemo({ reset: false });
    if (seeded) console.log(`[seed] 가짜 통화 ${seeded}건을 넣었습니다`);
  } catch (e) {
    // seed 파일이 깨져도 서버와 날짜 굴리기는 돈다
    console.error('[seed] 가짜 데이터 넣기 실패:', e?.message || e);
  }
  const roll = () => {
    try {
      const n = placeSeed();
      if (n) console.log(`[seed] 시드 통화 ${n}건의 날짜 · 시각을 다시 잡았습니다`);
    } catch (e) {
      console.error('[seed] 날짜 옮기기 실패:', e?.message || e);
    }
  };
  roll();
  if (rollTimer) clearInterval(rollTimer);
  rollTimer = setInterval(roll, ROLL_EVERY_MS);
  rollTimer.unref();
}

function countBy(sql) {
  const out = {};
  for (const r of db().prepare(sql).all()) out[r.k ?? 'null'] = r.n;
  return out;
}

export function register(router) {
  router.post('/api/admin/login', async ({ req, res, ip }) => {
    limit('login', ip);
    const body = await readJson(req, 4 * 1024);
    let token;
    try {
      token = adminLogin(body.passcode);
    } catch (e) {
      console.log('[admin] login-failed');
      throw e;
    }
    res.setHeader('Set-Cookie', adminCookie(token, req));
    console.log('[admin] login');
    return { ok: true };
  });

  router.post('/api/admin/logout', ({ req, res }) => {
    adminLogout(req);
    res.setHeader('Set-Cookie', adminLogoutCookie());
    return { ok: true };
  });

  router.get('/api/admin/me', ({ req }) => ({ admin: isAdmin(req) }));

  router.get('/api/admin/trials', ({ req }) => {
    requireAdmin(req);
    const rows = globalDb().prepare('SELECT id, created_at, name, org, contact, role, message, consent_at, extra, processed, processed_at FROM trials ORDER BY created_at DESC, rowid DESC LIMIT 1000').all();
    const trials = rows.map((r) => {
      const x = parseJson(r.extra, {}) || {};
      return {
        id: r.id, processed: Boolean(r.processed), processedAt: r.processed_at, createdAt: r.created_at, name: r.name, org: r.org ?? null, contact: r.contact,
        role: r.role ?? null, message: r.message ?? null, consentAt: r.consent_at,
        source: x.source ?? null, industry: x.industry ?? null, callsPerDay: x.callsPerDay ?? null, region: x.region ?? null,
        recordingSetup: x.recordingSetup ?? null, heardFrom: x.heardFrom ?? null, interviewOk: Boolean(x.interviewOk),
        consentMarketing: Boolean(x.consentMarketing), consentMarketingAt: x.consentMarketingAt ?? null, form: x.form ?? null,
      };
    });
    // 묶음 숫자(연락처 없이): 출처 · 업종 · 날짜별
    const tally = (key) => trials.reduce((m, t) => { const k = (typeof key === 'function' ? key(t) : t[key]) || '(없음)'; m[k] = (m[k] || 0) + 1; return m; }, {});
    return {
      trials,
      total: globalDb().prepare('SELECT COUNT(*) AS n FROM trials').get().n,
      counts: {
        bySource: tally('source'),
        byIndustry: tally('industry'),
        byDay: tally((t) => kstDay(new Date(t.createdAt))),
        consentMarketing: trials.filter((t) => t.consentMarketing).length,
      },
    };
  });

  // v1.6은 상태 이름을 정하지 않았다. 운영자가 수동으로 표시/취소하는 처리 여부만 둔다.
  // 연락 전송 여부를 뜻하지 않으며 외부 연락을 실행하지 않는다.
  router.patch('/api/admin/trials/:id', async ({ req, params }) => {
    requireAdmin(req);
    const body = await readJson(req, 1024);
    if (typeof body.processed !== 'boolean' || Object.keys(body).some((k) => k !== 'processed')) {
      throw new HttpError(400, 'invalid_processed', '처리 여부는 true 또는 false로 보내 주세요.');
    }
    const d = globalDb();
    d.exec('BEGIN IMMEDIATE');
    try {
      const row = d.prepare('SELECT processed, processed_at FROM trials WHERE id = ?').get(params.id);
      if (!row) throw new HttpError(404, 'not_found', '없는 신청입니다.');
      const changed = Boolean(row.processed) !== body.processed;
      const processedAt = changed ? (body.processed ? nowIso() : null) : row.processed_at;
      if (changed) {
        d.prepare('UPDATE trials SET processed = ?, processed_at = ? WHERE id = ?').run(Number(body.processed), processedAt, params.id);
        // 서비스 전체 관리자 감사: 개인정보/신청 본문/쿠키는 기록하지 않는다.
        d.prepare('INSERT INTO audit_log(id, entity, entity_id, action, occurred_at) VALUES(?, ?, ?, ?, ?)')
          .run(newId('audit'), 'trial', params.id, body.processed ? 'mark_processed' : 'unmark_processed', nowIso());
      }
      d.exec('COMMIT');
      return { id: params.id, processed: body.processed, processedAt, changed };
    } catch (err) { d.exec('ROLLBACK'); throw err; }
  });

  // 파기 요청 · 보유 기간 끝에 하나씩 지운다
  router.delete('/api/admin/trials/:id', ({ req, params }) => {
    requireAdmin(req);
    const r = globalDb().prepare('DELETE FROM trials WHERE id = ?').run(params.id);
    if (!r.changes) throw new HttpError(404, 'not_found', '없는 신청입니다.');
    console.log('[admin] delete-trial');
    return { ok: true, id: params.id };
  });

  // 클라우드 웹 Waiting List 대기자 조회(검색·페이지네이션·전체 DB 집계) · 처리 표시 · 단건/일괄 파기
  router.get('/api/admin/waitlist', ({ req, url }) => {
    requireAdmin(req);
    const d = globalDb();
    const q = String(url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 254);
    const rawLimit = Number.parseInt(String(url.searchParams.get('limit') || '200'), 10);
    const limitRows = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 1000) : 200;
    const rawOffset = Number.parseInt(String(url.searchParams.get('offset') || '0'), 10);
    const offsetRows = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

    const where = q ? 'WHERE email LIKE ?' : '';
    const params = q ? [`%${q.replace(/[%_\\]/g, '\\$&')}%`] : [];
    const escapeClause = q ? " ESCAPE '\\'" : '';
    const rows = d.prepare(
      `SELECT id, email, lang, source, consent_at, processed, processed_at, created_at FROM waitlist ${where}${escapeClause} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`,
    ).all(...params, limitRows, offsetRows);
    const filteredTotal = q
      ? d.prepare(`SELECT COUNT(*) AS n FROM waitlist ${where}${escapeClause}`).get(...params).n
      : d.prepare('SELECT COUNT(*) AS n FROM waitlist').get().n;
    const total = d.prepare('SELECT COUNT(*) AS n FROM waitlist').get().n;
    const waitlist = rows.map((r) => ({
      id: r.id,
      email: r.email,
      lang: r.lang,
      source: r.source,
      consentAt: r.consent_at,
      processed: Boolean(r.processed),
      processedAt: r.processed_at,
      createdAt: r.created_at,
    }));
    const countMap = (sql) => {
      const out = {};
      for (const r of d.prepare(sql).all()) out[r.k || '(없음)'] = r.n;
      return out;
    };
    const byDay = {};
    for (const r of d.prepare('SELECT created_at FROM waitlist').all()) {
      const day = kstDay(new Date(r.created_at));
      byDay[day] = (byDay[day] || 0) + 1;
    }
    return {
      waitlist,
      total,
      filteredTotal,
      limit: limitRows,
      offset: offsetRows,
      query: q,
      counts: {
        byLang: countMap('SELECT lang AS k, COUNT(*) AS n FROM waitlist GROUP BY lang'),
        bySource: countMap('SELECT source AS k, COUNT(*) AS n FROM waitlist GROUP BY source'),
        byDay,
      },
    };
  });

  router.patch('/api/admin/waitlist/:id', async ({ req, params }) => {
    requireAdmin(req);
    const body = await readJson(req, 1024);
    if (typeof body.processed !== 'boolean' || Object.keys(body).some((k) => k !== 'processed')) {
      throw new HttpError(400, 'invalid_processed', '처리 여부는 true 또는 false로 보내 주세요.');
    }
    const d = globalDb();
    d.exec('BEGIN IMMEDIATE');
    try {
      const row = d.prepare('SELECT processed, processed_at FROM waitlist WHERE id = ?').get(params.id);
      if (!row) throw new HttpError(404, 'not_found', '없는 대기자입니다.');
      const changed = Boolean(row.processed) !== body.processed;
      const processedAt = changed ? (body.processed ? nowIso() : null) : row.processed_at;
      if (changed) {
        d.prepare('UPDATE waitlist SET processed = ?, processed_at = ? WHERE id = ?').run(Number(body.processed), processedAt, params.id);
        d.prepare('INSERT INTO audit_log(id, entity, entity_id, action, occurred_at) VALUES(?, ?, ?, ?, ?)')
          .run(newId('audit'), 'waitlist', params.id, body.processed ? 'mark_processed' : 'unmark_processed', nowIso());
      }
      d.exec('COMMIT');
      return { id: params.id, processed: body.processed, processedAt, changed };
    } catch (err) { d.exec('ROLLBACK'); throw err; }
  });

  router.delete('/api/admin/waitlist/:id', ({ req, params }) => {
    requireAdmin(req);
    const r = globalDb().prepare('DELETE FROM waitlist WHERE id = ?').run(params.id);
    if (!r.changes) throw new HttpError(404, 'not_found', '없는 대기자입니다.');
    console.log('[admin] delete-waitlist');
    return { ok: true, id: params.id };
  });

  // 보관 기간 만료 시 Waiting List 전체 일괄 파기
  router.post('/api/admin/waitlist/purge', async ({ req }) => {
    requireAdmin(req);
    const body = await readJson(req, 1024);
    if (body.confirm !== '전체파기') {
      throw new HttpError(400, 'confirm_required', '확인 칸에 「전체파기」라고 적어야 일괄 파기합니다.');
    }
    const d = globalDb();
    d.exec('BEGIN IMMEDIATE');
    try {
      const r = d.prepare('DELETE FROM waitlist').run();
      d.prepare('INSERT INTO audit_log(id, entity, entity_id, action, occurred_at) VALUES(?, ?, ?, ?, ?)')
        .run(newId('audit'), 'waitlist', 'all', 'purge_all', nowIso());
      d.exec('COMMIT');
      console.log('[admin] purge-waitlist');
      return { ok: true, deleted: r.changes };
    } catch (err) { d.exec('ROLLBACK'); throw err; }
  });

  router.get('/api/admin/stats', ({ req }) => {
    requireAdmin(req);
    const d = db();
    const day = kstDay();
    const dayStartMs = Date.parse(`${day}T00:00:00.000Z`) - 9 * 3600_000;
    const today = d.prepare('SELECT COUNT(*) AS n FROM calls WHERE recorded_at >= ? AND recorded_at < ?')
      .get(new Date(dayStartMs).toISOString(), new Date(dayStartMs + 86_400_000).toISOString()).n;
    // 숫자는 묶음 { 이름: 숫자 } 꼴로 둔다(관리자 화면이 묶음별 숫자 칸으로 그대로 그린다)
    return {
      day,
      serverTime: nowIso(),
      ...aiStatus(),
      usage: { ai: usageCount('ai', day), upload: usageCount('upload', day) },
      limits: { ai: config.dailyAiLimit, upload: config.dailyUploadLimit },
      calls: {
        total: d.prepare('SELECT COUNT(*) AS n FROM calls').get().n,
        today,
        bySource: countBy('SELECT source AS k, COUNT(*) AS n FROM calls GROUP BY source'),
        byStatus: countBy('SELECT status AS k, COUNT(*) AS n FROM calls GROUP BY status'),
      },
      cards: {
        total: d.prepare('SELECT COUNT(*) AS n FROM cards').get().n,
        byStatus: countBy('SELECT status AS k, COUNT(*) AS n FROM cards GROUP BY status'),
      },
      glossary: d.prepare('SELECT COUNT(*) AS n FROM glossary').get().n,
      trials: globalDb().prepare('SELECT COUNT(*) AS n FROM trials').get().n,
      waitlist: globalDb().prepare('SELECT COUNT(*) AS n FROM waitlist').get().n,
      workspaces: accountDb().prepare('SELECT COUNT(*) AS n FROM workspaces').get().n,
      visits: visitStats(14),
      worker: workerStatus(),
    };
  });

  router.post('/api/admin/reset', async ({ req }) => {
    requireAdmin(req);
    const body = await readJson(req, 4 * 1024);
    if (body.confirm !== '초기화') throw new HttpError(400, 'confirm_required', '확인 칸에 「초기화」라고 적어야 초기화합니다.');
    // 올린 · 보낸 · 실시간 통화의 녹음 파일은 행이 지워지면 지울 길이 없으므로 먼저 모아 두었다가 지운다(시드 음성은 남김)
    const files = db().prepare("SELECT DISTINCT audio_file FROM calls WHERE (source IS NULL OR source <> 'seed') AND audio_file IS NOT NULL")
      .all().map((r) => r.audio_file);
    const seeded = await seedDemo({ reset: true });
    const stillUsed = db().prepare('SELECT 1 AS x FROM calls WHERE audio_file = ? LIMIT 1');
    for (const f of files) {
      if (!stillUsed.get(f)) removeAudio(f); // 다시 넣은 시드 통화가 같은 파일을 쓰면 남긴다 · DATA_DIR/audio 밖은 removeAudio 가 막음
    }
    console.log('[admin] reset');
    return { ok: true, seeded };
  });

  // 통화 지우기(카드 · 일감은 함께 지워짐). 녹음 파일도 지운다.
  router.delete('/api/calls/:id', ({ req, params }) => {
    if (requestAccess().demo) requireAdmin(req);
    else requireRole('admin');
    const { id } = deleteCall(params.id);
    console.log('[admin] delete-call');
    return { ok: true, id };
  });
}
