// 시연용 가짜 통화만 로그인 작업공간 한 곳에 넣는다.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { config } from '../lib/config.mjs';
import { dataDir, DEMO_WORKSPACE_ID, LEGACY_WORKSPACE_ID, newId, parseJson, setMeta, tx, withWorkspace } from '../lib/db.mjs';
import { audioPath, convertToWav, removeAudio, sha256, wavInfo } from '../lib/audio.mjs';
import { acceptConvertedRecording, findCallBySha, normalizePhone } from '../lib/jobs.mjs';
import { buildSeedCall, loadSeedFiles, prepareSeedInsert } from '../lib/seed.mjs';
import { dueSortKey } from '../lib/due-sort.mjs';
import { cleanText } from '../lib/http.mjs';
import { fmtDuration, kstTime } from '../lib/repo.mjs';
import { kstDay } from '../lib/security.mjs';
import { DatabaseSync } from 'node:sqlite';

const DAY = 86_400_000;
const MINUTE = 60_000;
const DEFAULT_EXCLUDES = ['c24', 'c27', 'c28', 'c39'];
const ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,29}$/;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const CALL_TYPES = {
  배송독촉: '배송 문의', 반품: '반품·교환', 교환: '반품·교환', 재고문의: '재고·단가 문의',
  결제: '기타', 외상: '기타', 잘못건전화: '기타',
};
const USAGE = [
  '--workspace <id> --batch <이름> [--dry-run | --apply]',
  '  --history <calls.json> [--days 14] [--as-of YYYY-MM-DD] [--exclude cNN,...] [--audio-dir <폴더>] [--quotes]',
  '  --queue <WAV 폴더> --calls <parts-consult-10.json>',
  '  --rebase [--to YYYY-MM-DD]',
].join('\n');

function kstMidnight(day, option) {
  const ms = Date.parse(`${day}T00:00:00+09:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(ms) || kstDay(new Date(ms)) !== day) {
    throw new Error(`${option}는 유효한 KST 날짜(YYYY-MM-DD)여야 합니다.`);
  }
  return ms;
}

function options(argv, now) {
  const { values: v } = parseArgs({ args: argv, options: {
    workspace: { type: 'string' }, batch: { type: 'string' }, history: { type: 'string' },
    days: { type: 'string' }, 'as-of': { type: 'string' }, exclude: { type: 'string' },
    'audio-dir': { type: 'string' }, quotes: { type: 'boolean' },
    queue: { type: 'string' }, calls: { type: 'string' },
    rebase: { type: 'boolean' }, to: { type: 'string' },
    'dry-run': { type: 'boolean' }, apply: { type: 'boolean' },
  } });
  if ([DEMO_WORKSPACE_ID, LEGACY_WORKSPACE_ID].includes(v.workspace) || !/^ws_[a-z0-9]{19}$/.test(v.workspace ?? '')) {
    throw new Error('--workspace에 로그인 작업공간 ID를 지정하세요. demo와 legacy는 거부합니다.');
  }
  if (!ID.test(v.batch ?? '')) throw new Error('--batch에 영문, 숫자, 하이픈, 밑줄로 된 이름을 지정하세요(최대 30자).');
  if (v.apply && v['dry-run']) throw new Error('--dry-run과 --apply 중 하나만 지정하세요.');
  if ([v.history, v.queue, v.rebase].filter(Boolean).length !== 1) throw new Error('--history, --queue, --rebase 중 하나를 지정하세요.');
  if (!v.queue && v.calls !== undefined) throw new Error('--calls는 --queue와 함께 지정하세요.');
  if (v.queue && !v.calls) throw new Error('--queue에는 --calls가 필요합니다.');
  if (!v.rebase && v.to !== undefined) throw new Error('--to는 --rebase와 함께 지정하세요.');
  if (!v.history && ['days', 'as-of', 'exclude', 'audio-dir', 'quotes'].some((key) => v[key] !== undefined)) {
    throw new Error('이력 옵션은 --history와 함께 지정하세요.');
  }
  const today = kstDay(now);
  if (v.rebase) {
    const to = v.to ?? today;
    return { ...v, to, target: kstMidnight(to, '--to') };
  }
  const days = Number(v.days ?? 14);
  if (!Number.isSafeInteger(days) || days < 1) throw new Error('--days는 양의 정수여야 합니다.');
  const asOf = v['as-of'] ?? today;
  const anchor = kstMidnight(asOf, '--as-of') + 9 * 60 * MINUTE; // 09:00 KST
  const extra = v.exclude === undefined ? [] : v.exclude.split(',').map((id) => id.trim());
  if (extra.some((id) => !ID.test(id))) throw new Error('--exclude에는 쉼표로 구분한 통화 ID를 지정하세요.');
  return { ...v, days, anchor, asOf, excludes: new Set([...DEFAULT_EXCLUDES, ...extra]) };
}

function regularFile(file) {
  const info = fs.lstatSync(file, { throwIfNoEntry: false });
  if (info && (!info.isFile() || info.nlink !== 1)) throw new Error('SQLite 파일 경로가 일반 파일이 아닙니다.');
  return info;
}

function readDatabase(file, read) {
  if (!regularFile(file)) return null;
  const wal = regularFile(`${file}-wal`);
  const shm = regularFile(`${file}-shm`);
  const uri = pathToFileURL(file);
  // 연결이 닫힌 WAL DB를 읽을 때 SQLite가 보조 파일을 새로 만들지 않게 한다.
  if (!wal?.size) uri.search = '?immutable=1';
  else if (!shm) throw new Error('SQLite WAL에 공유 메모리 파일이 없습니다. 앱 연결을 확인하고 다시 시도하세요.');
  const d = new DatabaseSync(uri, { readOnly: true });
  try {
    d.exec('BEGIN');
    return read(d);
  } finally { d.close(); }
}

function requireAdminWorkspace(id) {
  const allowed = readDatabase(path.join(config.dataDir, 'accounts.sqlite'), (d) => d.prepare(`
    SELECT 1 FROM workspaces w WHERE w.id = ? AND EXISTS (
      SELECT 1 FROM memberships m JOIN users u ON u.id = m.user_id
      WHERE m.workspace_id = w.id AND m.role = 'admin' AND m.active = 1
    )`).get(id));
  if (!allowed) throw new Error('활성 관리자가 있는 로그인 작업공간을 찾을 수 없습니다.');
}

function checkWorkspacePaths() {
  for (const dir of [path.dirname(dataDir()), dataDir(), path.join(dataDir(), 'audio'), path.join(dataDir(), 'tmp')]) {
    const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
    if (stat && !stat.isDirectory()) throw new Error('작업공간 경로에 일반 디렉터리가 아닌 항목이 있습니다.');
  }
}

function scripts(file) {
  const input = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  const calls = Array.isArray(input) ? input : input?.calls;
  if (!Array.isArray(calls)) throw new Error('JSON에 통화 배열이 필요합니다.');
  const byId = new Map();
  for (const entry of calls) {
    if (typeof entry?.id !== 'string' || !ID.test(entry.id)) throw new Error('대본에 올바른 통화 ID가 필요합니다.');
    if (byId.has(entry.id)) throw new Error(`대본 ID가 중복됩니다 (${entry.id}).`);
    byId.set(entry.id, entry);
  }
  return byId;
}

function timeMinutes(entry) {
  if (typeof entry.time !== 'string' || !TIME.test(entry.time)) throw new Error(`시각은 HH:MM KST여야 합니다 (${entry.id}).`);
  const [hours, minutes] = entry.time.split(':').map(Number);
  return hours * 60 + minutes;
}

function inspectWav(file, id, queue = false) {
  const stat = fs.statSync(file, { throwIfNoEntry: false });
  if (!stat && !queue) return null;
  if (!stat?.isFile() || (queue && stat.size > config.maxUploadBytes)) throw new Error(`녹음 파일의 종류 또는 크기를 확인하세요 (${id}).`);
  const buf = fs.readFileSync(file);
  const info = wavInfo(buf);
  if (!info?.dataBytes || !info.durationSec) throw new Error(`WAV 녹음을 읽을 수 없습니다 (${id}).`);
  return { file, sha256: sha256(buf), durationSec: info.durationSec };
}

function importEntry(v, mode, script, audio) {
  const id = `import_${v.batch}_${mode}_${script.id}`;
  const receipt = sha256(JSON.stringify([mode, script, audio?.sha256 ?? null]));
  return { id, audio, receipt, receiptValue: `${v.batch}:${receipt}`, receiptKey: `workspace-import:${id}` };
}

function fakeQuote(id, items) {
  const subtotal = items.reduce((sum, { part, qty }) => {
    const name = part ?? '';
    let unit = 26_000;
    if (/범퍼|라디에이터|헤드램프|헤드라이트|컴프레서|미션|휀다/.test(name)) unit = 95_000;
    else if (/패드|디스크|베어링|센서|미러|벨트|펌프/.test(name)) unit = 42_000;
    else if (/필터|전구|클립|가스켓/.test(name)) unit = 12_000;
    else if (/오일|워셔|부동액/.test(name)) unit = 18_000;
    return sum + unit * Math.max(1, Math.floor(qty ?? 1));
  }, 0);
  const adjustment = (Number.parseInt(sha256(id).slice(0, 4), 16) % 21 - 10) * 1000;
  return Math.min(400_000, Math.max(10_000, subtotal + adjustment));
}

function historyEntries(v, now) {
  const source = [...scripts(v.history).values()];
  const cancelled = new Set(source.filter((c) => c.gold?.intent === '주문취소').flatMap((c) => c.refs ?? []));
  const annotations = new Map(loadSeedFiles().calls.map((c) => [c.id, c]));
  const prepared = [];
  let shippedToday = null;
  for (const script of source) {
    const { id, days_ago: days, gold, turns, speakers } = script;
    if (!Number.isInteger(days) || days < 0) throw new Error(`days_ago는 0 이상의 정수여야 합니다 (${id}).`);
    if (days === 0 || days > v.days || v.excludes.has(id)) continue;
    if (!gold || !Array.isArray(gold.items) || !Array.isArray(turns) || !turns.length || turns.some((t) => typeof t?.say !== 'string' || !t.say.trim())) {
      throw new Error(`정답 카드와 화자별 대본을 확인하세요 (${id}).`);
    }
    const minutes = timeMinutes(script);
    const curated = annotations.get(`fx-${id}`);
    // 기존 시드의 번호별 주석은 같은 대본에만 적용한다.
    const sameTurns = curated?.turns?.length === turns.length && turns.every((t, i) => t.who === curated.turns[i].who && t.say === curated.turns[i].say);
    const annotation = sameTurns ? curated : null;
    const status = script.status ?? gold.status ?? (cancelled.has(id) ? 'cancelled'
      : gold.is_order && (days >= 2 || minutes < 12 * 60) ? 'shipped' : 'confirmed');
    if (!['draft', 'confirmed', 'shipped', 'cancelled'].includes(status)) throw new Error(`지원하지 않는 카드 상태입니다 (${id}).`);
    const callback = script.callback ?? gold.callback ?? annotation?.callback ?? false;
    const ask = gold.ask ?? [];
    const askBack = gold.askBack ?? (status === 'draft' || callback ? ask : []);
    const delivery = gold.delivery ?? null;
    const customer = gold.customer ?? script.customer ?? null;
    const audio = v['audio-dir'] ? inspectWav(path.join(v['audio-dir'], `${id}.wav`), id) : null;
    const entry = importEntry(v, 'history', script, audio);
    const seed = {
      id: entry.id, turns, durationSec: audio?.durationSec, audio: Boolean(audio),
      offsetMin: -days * 1440 + minutes - 540, status,
      callType: gold.callType ?? (gold.intent === '주문다툼' && !gold.is_order ? '반품·교환' : CALL_TYPES[gold.intent] ?? '주문'),
      callerNumber: script.phone ?? null, summary: gold.summary, callback,
      callbackReason: script.callbackReason ?? gold.callbackReason ?? ask[0],
      card: {
        customer, contact: customer ? speakers?.shop : null, carModel: gold.car, modelYear: gold.year, plate: gold.plate,
        items: gold.items.map((item) => ({ ...item, partNo: item.partNo ?? item.part_no })), urgent: gold.urgent,
        due: delivery === '퀵' ? null : delivery, delivery: delivery?.includes('퀵') ? '퀵' : null,
        askBack, unsure: gold.unsure ?? annotation?.card?.unsure,
        note: gold.note ?? (!askBack.length && ask.length ? `확인했던 것: ${ask.join(' / ')}` : null),
      },
    };
    if (days === 1 && status === 'shipped' && seed.callType === '주문'
      && gold.items.some((item) => !item.action || item.action === '주문')
      && (!shippedToday || seed.offsetMin > shippedToday.offsetMin)) shippedToday = seed;
    prepared.push({ entry, seed, id });
  }
  // 전날 주문 한 건을 기준일 오전에 출고한 것으로 둔다. 통화 자체는 전날 그대로다.
  if (shippedToday && now.getTime() >= v.anchor - 9 * 60 * MINUTE) {
    shippedToday.shippedOffsetMin = (Math.min(v.anchor, now.getTime()) - v.anchor) / MINUTE;
  }
  return prepared.map(({ entry, seed, id }) => {
    const { call, card } = buildSeedCall(seed, { anchorMs: v.anchor });
    const items = JSON.parse(card.items);
    if (v.quotes && card.call_type === '주문' && ['confirmed', 'shipped'].includes(card.status) && items.length) {
      card.quote_amount = fakeQuote(id, items);
      card.note = [card.note, '시연용 가짜 견적'].filter(Boolean).join(' / ');
    }
    call.audio_file = null;
    return { ...entry, recordedAt: call.recorded_at, call, card };
  });
}

function queueEntries(v, now) {
  const byId = scripts(v.calls);
  const files = fs.readdirSync(v.queue).filter((name) => /^p\d{2}\.wav$/i.test(name)).sort();
  if (!files.length) throw new Error('대기열 폴더에 pNN.wav 녹음이 없습니다.');
  const dayStart = Date.parse(`${kstDay(now)}T00:00:00+09:00`);
  const earlyTime = Math.max(dayStart, now.getTime() - 5 * MINUTE);
  const ids = new Set();
  return files.map((name) => {
    const id = path.basename(name, path.extname(name)).toLowerCase();
    const script = byId.get(id);
    if (!script || ids.has(id)) throw new Error(`녹음마다 대본 ID가 한 개씩 필요합니다 (${id}).`);
    ids.add(id);
    const scheduled = dayStart + timeMinutes(script) * MINUTE;
    const audio = inspectWav(path.join(v.queue, name), id, true);
    return { ...importEntry(v, 'queue', script, audio), recordedAt: new Date(scheduled > now.getTime() ? earlyTime : scheduled).toISOString(),
      customer: cleanText(script.customer ?? script.gold?.customer, 80) || null,
      callerNumber: normalizePhone(script.phone ?? script.callerNumber ?? script.caller_number) };
  });
}

function pendingEntries(d, entries) {
  const existing = d?.prepare(`SELECT m.value AS receipt FROM calls c LEFT JOIN meta m ON m.key = ? WHERE c.id = ?`);
  const pending = entries.filter((entry) => {
    const row = existing?.get(entry.receiptKey, entry.id);
    if (row && row.receipt !== entry.receiptValue && row.receipt !== entry.receipt) throw new Error(`통화 ID가 충돌합니다 (${entry.id}).`);
    return !row;
  });
  const queueHashes = new Set();
  for (const entry of pending) {
    if (entry.card) continue;
    const hash = entry.audio.sha256;
    if (queueHashes.has(hash) || (d && findCallBySha(hash, d))) throw new Error(`같은 원본 녹음이 있습니다 (${entry.id}).`);
    queueHashes.add(hash);
  }
  return pending;
}

function summary(v, total, pending) {
  const byDate = {}, byCardStatus = {};
  for (const { recordedAt, card } of pending) {
    const date = kstDay(new Date(recordedAt));
    byDate[date] = (byDate[date] ?? 0) + 1;
    if (card) byCardStatus[card.status] = (byCardStatus[card.status] ?? 0) + 1;
  }
  return { mode: v.history ? 'history' : 'queue', batch: v.batch, dryRun: !v.apply, calls: pending.length, skipped: total - pending.length,
    byDate: Object.fromEntries(Object.entries(byDate).sort()), byCardStatus, recordings: pending.filter((e) => e.audio).length,
    ...(v.history ? { asOf: v.asOf, excludes: [...v.excludes] } : {}) };
}

async function applyEntries(v, entries, pending) {
  const staged = new Map();
  const files = new Set();
  const planned = new Set(pending.map(({ id }) => id));
  try {
    // 변환이 끝난 뒤에만 DB 쓰기 잠금을 잡는다. 실패하거나 다른 실행이 먼저 넣으면 이 실행의 파일만 정리한다.
    for (const entry of pending) {
      if (!entry.audio) continue;
      const buf = fs.readFileSync(entry.audio.file);
      if (sha256(buf) !== entry.audio.sha256) throw new Error(`미리 읽은 녹음이 변경되었습니다 (${entry.id}).`);
      const fileId = newId('importaudio');
      const audioFile = `audio/${fileId}.wav`;
      if (entry.card) {
        const dest = audioPath(audioFile);
        fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
        const fd = fs.openSync(dest, 'wx', 0o600);
        files.add(audioFile);
        try { fs.writeFileSync(fd, buf); } finally { fs.closeSync(fd); }
        staged.set(entry.id, { audioFile, sha256: entry.audio.sha256 });
      } else {
        files.add(audioFile);
        staged.set(entry.id, await convertToWav(buf, fileId));
      }
    }
    requireAdminWorkspace(v.workspace);
    checkWorkspacePaths();
    const added = tx((d) => {
      const stillPending = pendingEntries(d, entries);
      if (stillPending.some(({ id }) => !planned.has(id))) throw new Error('가져오는 동안 이전 통화가 삭제되었습니다. 다시 실행하세요.');
      const insert = v.history ? prepareSeedInsert(d) : null;
      for (const entry of stillPending) {
        const audio = staged.get(entry.id);
        const originalName = audio ? path.basename(entry.audio.file) : null;
        if (entry.card) {
          insert({ call: { ...entry.call, audio_file: audio?.audioFile, audio_sha256: audio?.sha256, original_name: originalName }, card: entry.card });
        } else {
          const result = acceptConvertedRecording({ ...entry, source: 'upload', originalName, isFake: true }, entry.id, audio);
          if (result.duplicate) throw new Error(`같은 원본 녹음이 있습니다 (${entry.id}).`);
        }
        setMeta(entry.receiptKey, entry.receiptValue);
      }
      return stillPending;
    }, { immediate: true });
    for (const { id } of added) files.delete(staged.get(id)?.audioFile);
    return summary(v, entries.length, added);
  } finally {
    for (const file of files) removeAudio(file);
  }
}

function ownsImportedCall(call, batch) {
  const mode = call.source === 'seed' ? 'history' : 'queue';
  const delimiter = `_${mode}_`;
  const prefix = `import_${batch}${delimiter}`;
  if (!call.id.startsWith(prefix)) return false;
  const [owner, fingerprint] = call.receipt.split(':');
  if (fingerprint !== undefined) return owner === batch && /^[a-f0-9]{64}$/.test(fingerprint);
  if (!/^[a-f0-9]{64}$/.test(owner)) return false;
  // 첫 버전은 해시만 저장했다. 그때의 ID에서 묶음을 유일하게 읽을 수 있는 경우만 다룬다.
  if (mode === 'queue') return /^p\d{2}$/.test(call.id.slice(prefix.length));
  if (call.id.indexOf(delimiter, 'import_'.length) !== call.id.lastIndexOf(delimiter)) {
    throw new Error(`이전 이력 ID에서 묶음을 구분할 수 없습니다 (${call.id}).`);
  }
  return true;
}

function shiftDue(due, delta) {
  if (!delta || typeof due !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(due.trim()) || !dueSortKey(due)) return due;
  const date = due.trim().slice(0, 10);
  const shifted = new Date(Date.parse(`${date}T00:00:00Z`) + delta).toISOString().slice(0, 10);
  return due.replace(date, shifted);
}

function shiftTitle(call, recordedAt) {
  if (!call.title || call.recorded_at === recordedAt) return call.title;
  const parts = call.title.split(' · ');
  const index = parts.length - (fmtDuration(call.duration_sec) ? 2 : 1);
  if (index >= 2 && parts[index] === kstTime(call.recorded_at)) parts[index] = kstTime(recordedAt);
  return parts.join(' · ');
}

function addChange(changes, id, row, values) {
  if (Object.entries(values).some(([key, value]) => row[key] !== value)) changes.push({ id, values });
}

function planRebase(d, v, now) {
  const prefix = `import_${v.batch}_`;
  const calls = d?.prepare(`
    SELECT c.id, c.source, c.recorded_at, c.created_at, c.title, c.duration_sec, m.value AS receipt
    FROM calls c JOIN meta m ON m.key = 'workspace-import:' || c.id
    WHERE c.is_fake = 1 AND c.source IN ('seed', 'upload') AND substr(c.id, 1, length(?)) = ?
  `).all(prefix, prefix).filter((c) => ownsImportedCall(c, v.batch)) ?? [];
  const changes = { calls: [], cards: [], jobs: [] };
  const report = { mode: 'rebase', batch: v.batch, dryRun: !v.apply, from: null, to: v.to, shiftDays: 0,
    matched: calls.length, calls: 0, cards: 0, jobs: 0, packed: 0, retainedLeases: 0,
    byDate: {}, byCardStatus: {}, recordings: 0 };
  if (!calls.length) return { changes, report };

  const timed = calls.map((call) => {
    const ms = Date.parse(call.recorded_at);
    if (!Number.isFinite(ms)) throw new Error(`통화 시각을 읽을 수 없습니다 (${call.id}).`);
    return { call, ms };
  }).sort((a, b) => a.ms - b.ms || a.call.id.localeCompare(b.call.id));
  report.from = kstDay(new Date(timed.at(-1).ms));
  const delta = v.target - kstMidnight(report.from, '기존 기준일');
  report.shiftDays = delta / DAY;

  const present = now.getTime();
  const today = kstMidnight(kstDay(now), '오늘');
  const futureToday = (ms) => ms > present && ms < today + DAY;
  const last = Math.max(today, Math.floor(present / MINUTE) * MINUTE - 2 * MINUTE);
  const future = timed.filter(({ ms }) => futureToday(ms + delta));
  const packed = new Map(future.map(({ call }, i) => [call.id, last - (future.length - 1 - i) * 3 * MINUTE]));
  report.packed = packed.size;
  const readCard = d.prepare('SELECT status, created_at, updated_at, confirmed_at, shipped_at, due, ai_draft FROM cards WHERE call_id = ?');
  const readJobs = d.prepare('SELECT id, state, created_at, leased_at, lease_until, finished_at FROM jobs WHERE call_id = ?');

  for (const { call, ms } of timed) {
    const shifted = ms + delta;
    const correction = packed.has(call.id) ? packed.get(call.id) - shifted : 0;
    const move = (value) => {
      if (!value) return value;
      const before = Date.parse(value);
      if (!Number.isFinite(before)) throw new Error(`기록 시각을 읽을 수 없습니다 (${call.id}).`);
      let after = before + delta;
      if (after >= today && after < today + DAY) after = Math.min(after + correction, present);
      return after === before ? value : new Date(after).toISOString();
    };
    const recordedAt = move(call.recorded_at);
    addChange(changes.calls, call.id, call, {
      recorded_at: recordedAt, created_at: move(call.created_at), title: shiftTitle(call, recordedAt),
    });
    const day = kstDay(new Date(recordedAt));
    report.byDate[day] = (report.byDate[day] ?? 0) + 1;

    const card = readCard.get(call.id);
    if (card) {
      const draft = parseJson(card.ai_draft, null);
      const draftDue = shiftDue(draft?.due, delta);
      addChange(changes.cards, call.id, card, {
        created_at: move(card.created_at), updated_at: move(card.updated_at),
        confirmed_at: move(card.confirmed_at), shipped_at: move(card.shipped_at), due: shiftDue(card.due, delta),
        ai_draft: draftDue === draft?.due ? card.ai_draft : JSON.stringify({ ...draft, due: draftDue }),
      });
      report.byCardStatus[card.status] = (report.byCardStatus[card.status] ?? 0) + 1;
    }
    for (const job of readJobs.all(call.id)) {
      // 임대 중인 일감의 실제 만료 시각은 일꾼이 계속 사용할 수 있어야 한다.
      const leased = job.state === 'leased';
      if (leased) report.retainedLeases++;
      addChange(changes.jobs, job.id, job, {
        created_at: move(job.created_at), finished_at: move(job.finished_at),
        leased_at: leased ? job.leased_at : move(job.leased_at), lease_until: leased ? job.lease_until : move(job.lease_until),
      });
    }
  }
  for (const table of Object.keys(changes)) report[table] = changes[table].length;
  report.byDate = Object.fromEntries(Object.entries(report.byDate).sort());
  return { changes, report };
}

function rebase(v, now) {
  const preview = readDatabase(path.join(dataDir(), 'callnote.sqlite'), (d) => planRebase(d, v, now)) ?? planRebase(null, v, now);
  if (!v.apply || !Object.values(preview.changes).some((rows) => rows.length)) return preview.report;
  return tx((d) => {
    const { changes, report } = planRebase(d, v, now);
    for (const [table, rows] of Object.entries(changes)) {
      if (!rows.length) continue;
      const key = table === 'cards' ? 'call_id' : 'id';
      const fields = Object.keys(rows[0].values).map((name) => `${name} = ?`).join(', ');
      const revision = table === 'cards' ? ', revision = revision + 1' : '';
      const update = d.prepare(`UPDATE ${table} SET ${fields}${revision} WHERE ${key} = ?`);
      for (const { id, values } of rows) update.run(...Object.values(values), id);
    }
    return report;
  }, { immediate: true });
}

export async function runImport(argv, { now = new Date() } = {}) {
  const v = options(argv, now);
  requireAdminWorkspace(v.workspace);
  return withWorkspace({ workspace: { id: v.workspace } }, async () => {
    checkWorkspacePaths();
    if (v.rebase) return rebase(v, now);
    const entries = v.history ? historyEntries(v, now) : queueEntries(v, now);
    const pending = readDatabase(path.join(dataDir(), 'callnote.sqlite'), (d) => pendingEntries(d, entries)) ?? pendingEntries(null, entries);
    if (!v.apply || !pending.length) return summary(v, entries.length, pending);
    return applyEntries(v, entries, pending);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  if (argv.length === 1 && argv[0] === '--help') console.log(USAGE);
  else {
    try { console.log(JSON.stringify(await runImport(argv), null, 2)); }
    catch (error) {
      console.error(`가져오기 실패 · ${error.message}`);
      process.exitCode = 1;
    }
  }
}
