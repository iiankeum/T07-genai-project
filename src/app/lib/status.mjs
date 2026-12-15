// 공개 상태 페이지(/status/)의 자료. 1분마다 스스로 확인해 시간 단위로 모으고, 화면은 모아 둔 것만 읽는다
// (화면을 여러 명이 열어도 바깥 서비스를 더 부르지 않는다).
// 공개 응답에는 서버 주소 · 일꾼 이름 · 바깥 서비스 주소 · 오류 원문을 넣지 않는다.
import os from 'node:os';
import { statfsSync } from 'node:fs';
import { config, secret } from './config.mjs';
import { externalAiConfigured } from './ai.mjs';
import { nvidiaPing } from './ai-nvidia.mjs';
import { globalDb, db, withWorkspace } from './db.mjs';
import { demoAccess } from './auth.mjs';
import { partsExpertConfigured, partsExpertPing } from './parts-expert.mjs';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const KEEP_HOURS = 24 * 30;
const PROBE_TIMEOUT_MS = 10_000;
// 이보다 오래된 확인 결과로는 「정상」이라고 말하지 않는다. 엔비디아는 일꾼이 10분마다 확인한다.
const STALE_MS = { web: 4 * MINUTE, worker: 4 * MINUTE, nvidia: 25 * MINUTE, ai: 15 * MINUTE, parts: 15 * MINUTE };
const SLOW_MS = { web: 1500, nvidia: 8000, ai: 10_000, parts: 5000 };
export const STATUS_KEYS = Object.keys(STALE_MS);

let last = null; // { key: { ok, ms, at } } — 서버를 다시 띄워도 이어지게 meta 에도 둔다

function lastChecks() {
  if (!last) {
    try { last = JSON.parse(globalDb().prepare("SELECT value FROM meta WHERE key = 'status:last'").get()?.value || '{}'); } catch { last = {}; }
  }
  return last;
}

export function resetStatusForTest() { last = null; }

const hourOf = (ms) => new Date(Math.floor(ms / HOUR) * HOUR).toISOString();

/** 확인 한 번을 남긴다. 같은 시각(at)의 결과가 다시 오면(일꾼 신호는 같은 결과를 되풀이한다) 세지 않는다. */
export function recordCheck(key, ok, ms = null, at = new Date().toISOString()) {
  if (!STATUS_KEYS.includes(key)) return false;
  const checks = lastChecks();
  if (checks[key] && Date.parse(checks[key].at) >= Date.parse(at)) return false;
  const took = ok && Number.isFinite(ms) ? Math.round(ms) : null;
  checks[key] = { ok: Boolean(ok), ms: took, at };
  const d = globalDb();
  d.prepare(`INSERT INTO status_hours(hour, key, ok, bad, timed, ms_sum) VALUES(?, ?, ?, ?, ?, ?)
    ON CONFLICT(hour, key) DO UPDATE SET ok = ok + excluded.ok, bad = bad + excluded.bad,
      timed = timed + excluded.timed, ms_sum = ms_sum + excluded.ms_sum`)
    .run(hourOf(Date.parse(at)), key, ok ? 1 : 0, ok ? 0 : 1, took === null ? 0 : 1, took ?? 0);
  d.prepare("INSERT INTO meta(key, value) VALUES('status:last', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(JSON.stringify(checks));
  return true;
}

/** 일꾼 신호에 실려 온 엔비디아 확인 결과 { ok, ms, at }. 모양이 다르면 버린다. */
export function recordWorkerProbe(probe, now = Date.now()) {
  if (!probe || typeof probe !== 'object' || typeof probe.ok !== 'boolean' || typeof probe.at !== 'string') return false;
  const at = Date.parse(probe.at);
  if (!Number.isFinite(at) || at > now + MINUTE || now - at > STALE_MS.nvidia) return false;
  const ms = typeof probe.ms === 'number' && probe.ms >= 0 && probe.ms < 600_000 ? probe.ms : null;
  return recordCheck('nvidia', probe.ok, ms, new Date(at).toISOString());
}

// ── 서버 컴퓨터 ─────────────────────────────────────────────────
let cpuBefore = null;
let cpuPercent = null;
function sampleCpu() {
  const sum = os.cpus().reduce((a, c) => {
    const total = Object.values(c.times).reduce((x, y) => x + y, 0);
    return { idle: a.idle + c.times.idle, total: a.total + total };
  }, { idle: 0, total: 0 });
  if (cpuBefore && sum.total > cpuBefore.total) {
    cpuPercent = Math.round(100 * (1 - (sum.idle - cpuBefore.idle) / (sum.total - cpuBefore.total)));
  }
  cpuBefore = sum;
}

function instance() {
  let disk = null;
  try { const s = statfsSync(config.dataDir); disk = Math.round(100 * (1 - s.bavail / s.blocks)); } catch { /* 못 읽으면 비운다 */ }
  const memory = os.totalmem() > 0 ? Math.round(100 * (1 - os.freemem() / os.totalmem())) : null;
  const tight = [cpuPercent, memory, disk].some((v) => v !== null && v >= 90);
  let upSec = null;
  try {
    const seconds = os.uptime();
    if (Number.isFinite(seconds) && seconds >= 0) upSec = Math.round(seconds);
  } catch { /* OS 가동 시간을 읽을 수 없는 환경에서도 나머지 상태는 제공한다. */ }
  return { state: tight ? 'slow' : 'ok', cpu: cpuPercent, memory, disk, upSec, appUpSec: Math.round(process.uptime()) };
}

// ── 확인 ────────────────────────────────────────────────────────
const aiConfigured = externalAiConfigured;

async function timed(key, run) {
  const started = performance.now();
  let ok = false;
  try { ok = await run(); } catch { ok = false; }
  recordCheck(key, ok, performance.now() - started);
}

const get = (url, headers = {}) => fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(PROBE_TIMEOUT_MS) });

/** 사람들이 쓰는 공개 주소로 한 바퀴(https · 앞단 포함) 돌아 본다. 주소가 없으면(로컬) 앱만 본다. */
const checkWeb = () => timed('web', async () => {
  const res = await get((config.publicBaseUrl || `http://127.0.0.1:${config.port}`) + '/healthz');
  return res.ok && (await res.json()).ok === true;
});

/** 엔비디아는 한 글자를 실제로 받아 본다. Claude 는 모델 정보만 묻는다(돈이 들지 않는다). */
const checkAi = () => timed('ai', async () => {
  if (config.aiProvider === 'nvidia') return nvidiaPing(20_000);
  const res = await get('https://api.anthropic.com/v1/models/' + encodeURIComponent(config.model),
    { 'x-api-key': secret('ANTHROPIC_API_KEY'), 'anthropic-version': '2023-06-01' });
  await res.body?.cancel();
  return res.ok;
});

const checkParts = () => timed('parts', () => partsExpertPing(PROBE_TIMEOUT_MS));

function workerNow() {
  if (!config.demoMode) return null;
  return withWorkspace(demoAccess(), () => {
    const seen = db().prepare('SELECT MAX(last_seen) AS at FROM workers').get().at;
    const n = (state) => db().prepare('SELECT COUNT(*) AS n FROM jobs WHERE state = ?').get(state).n;
    return { seen, online: Boolean(seen && Date.now() - Date.parse(seen) < config.workerOnlineSec * 1000), waiting: n('queued'), working: n('leased') };
  });
}

export function startStatusChecks() {
  let minute = 0;
  const tick = async () => {
    sampleCpu();
    const jobs = [checkWeb()];
    const worker = workerNow();
    if (worker) recordCheck('worker', worker.online);
    if (minute % 5 === 0) {
      if (aiConfigured()) jobs.push(checkAi());
      if (partsExpertConfigured()) jobs.push(checkParts());
    }
    if (minute % 60 === 0) globalDb().prepare('DELETE FROM status_hours WHERE hour < ?').run(hourOf(Date.now() - KEEP_HOURS * HOUR));
    minute += 1;
    await Promise.all(jobs);
  };
  const run = () => tick().catch((e) => console.error('[status] 확인 실패:', e?.message || e));
  sampleCpu();
  // 켜지자마자 재면 앱이 아직 문을 열기 전이라 실패로 남는다. 일꾼의 첫 신호(20초)도 기다린다.
  setTimeout(() => { run(); setInterval(run, MINUTE).unref(); }, 30_000).unref();
}

// ── 공개 응답 ───────────────────────────────────────────────────
function stateOf(key, now) {
  const c = lastChecks()[key];
  if (!c || now - Date.parse(c.at) > STALE_MS[key]) return { state: 'unknown', ms: null, checkedAt: c?.at ?? null };
  const state = !c.ok ? 'down' : c.ms !== null && c.ms > SLOW_MS[key] ? 'slow' : 'ok';
  return { state, ms: c.ms, checkedAt: c.at };
}

export function publicStatus(now = Date.now()) {
  const from = Math.floor(now / HOUR) * HOUR - 23 * HOUR;
  const rows = globalDb().prepare('SELECT * FROM status_hours WHERE hour >= ?').all(hourOf(from));
  const worker = workerNow();
  const on = { web: true, worker: Boolean(worker), nvidia: Boolean(worker), ai: aiConfigured(), parts: partsExpertConfigured() };
  const services = STATUS_KEYS.map((key) => ({
    key,
    ...(on[key] ? stateOf(key, now) : { state: 'off', ms: null, checkedAt: null }),
    hours: Array.from({ length: 24 }, (_, i) => {
      const r = rows.find((x) => x.key === key && x.hour === hourOf(from + i * HOUR));
      return { ok: r?.ok ?? 0, bad: r?.bad ?? 0, ms: r?.timed ? Math.round(r.ms_sum / r.timed) : null };
    }),
  }));
  if (worker) {
    const s = services.find((x) => x.key === 'worker');
    s.state = worker.online ? 'ok' : 'down';
    s.checkedAt = worker.seen;
    s.queue = { waiting: worker.waiting, working: worker.working };
  }
  return { now: new Date(now).toISOString(), from: new Date(from).toISOString(), server: instance(), services };
}
