// 대량 업로드 통화·기존 통화에서 힌트(차종·부품·거래처·반대 방향 주장)로 분쟁 증거 녹음과 발화 시점을 찾는다.
import { db, parseJson } from '../lib/db.mjs';
import { maskPhone } from '../lib/repo.mjs';

const OPPOSITE_PAIRS = [
  ['앞범퍼', '뒷범퍼'],
  ['앞쇼바', '뒷쇼바'],
  ['앞패드', '뒷패드'],
  ['앞라이트', '뒷라이트'],
  ['운전석', '조수석'],
  ['좌측', '우측'],
  ['왼쪽', '오른쪽'],
  ['프론트', '리어'],
  ['전륜', '후륜'],
  ['앞', '뒤'],
  ['좌', '우'],
  ['lh', 'rh'],
];

const SYNONYM_GROUPS = [
  ['사이드미러', '백미러', '도어미러'],
  ['헤드램프', '헤드라이트', '라이트', '전조등'],
  ['테일램프', '데루등', '후미등', '리어램프'],
  ['쇼크업소버', '쇼바'],
  ['브레이크패드', '브레이크 패드', '패드'],
  ['하우징', '껍데기'],
  ['안정기', '발라스트'],
  ['엔진마운트', '미미'],
];

function norm(value) {
  return String(value ?? '').toLowerCase().replace(/\s+/g, '');
}

export function tokenizeHint(hint) {
  const raw = String(hint ?? '').trim();
  if (!raw) return [];
  return [...new Set(raw.split(/[\s,·/|]+/).map((t) => t.trim()).filter((t) => t.length >= 1))].slice(0, 12);
}

function synonymsFor(token) {
  const lower = norm(token);
  const out = new Set([lower]);
  for (const group of SYNONYM_GROUPS) {
    const norms = group.map(norm);
    if (norms.some((n) => n === lower || lower.includes(n) || n.includes(lower))) {
      for (const n of norms) out.add(n);
    }
  }
  return [...out];
}

function oppositesFor(token) {
  const lower = norm(token);
  const out = [];
  for (const [a, b] of OPPOSITE_PAIRS) {
    if (lower === a || lower.includes(a)) out.push({ claimed: token, opposite: b });
    else if (lower === b || lower.includes(b)) out.push({ claimed: token, opposite: a });
  }
  return out;
}

function formatClock(sec) {
  if (!Number.isFinite(sec)) return null;
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function formatKstDate(iso) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return '';
  const k = new Date(Date.parse(iso) + 9 * 3600_000).toISOString();
  return `${k.slice(0, 10).replaceAll('-', '.')} ${k.slice(11, 16)}`;
}

export function scoreCallForHint(row, tokens) {
  const segments = parseJson(row.segments, []);
  const items = parseJson(row.items, []);
  const itemText = items.map((i) => [i.part, i.side, i.partNo, i.quote].filter(Boolean).join(' ')).join(' ');
  const metaBlob = norm([row.title, row.customer, row.car_model, row.plate, row.original_name, row.summary, itemText].filter(Boolean).join(' '));
  const fullBlob = norm([metaBlob, row.transcript, ...segments.map((s) => s.text)].filter(Boolean).join(' '));

  let score = 0;
  const matchedTerms = [];
  const conflicts = [];

  for (const token of tokens) {
    const syns = synonymsFor(token);
    const directHit = syns.find((s) => fullBlob.includes(s));
    if (directHit) {
      matchedTerms.push(token);
      score += metaBlob.includes(directHit) ? 14 : 10;
      continue;
    }
    // 고객이 반대 방향을 주장하는 분쟁 케이스 탐지 (예: 힌트 '뒷범퍼' ↔ 실제 녹음 '앞범퍼')
    for (const opp of oppositesFor(token)) {
      if (fullBlob.includes(opp.opposite)) {
        conflicts.push({ claimed: opp.claimed, recorded: opp.opposite });
        score += 12;
        break;
      }
    }
  }

  if (score === 0) return null;

  // 가장 근거가 뚜렷한 발화 세그먼트 찾기
  let bestSeg = null;
  let bestSegScore = -1;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const segNorm = norm(seg.text);
    let sScore = 0;
    for (const token of tokens) {
      if (synonymsFor(token).some((s) => segNorm.includes(s))) sScore += 3;
      else if (oppositesFor(token).some((o) => segNorm.includes(o.opposite))) sScore += 4;
    }
    if (sScore > bestSegScore) {
      bestSegScore = sScore;
      bestSeg = { index: i, start: seg.start ?? null, end: seg.end ?? null, text: seg.text || '' };
    }
  }

  const whenLabel = formatKstDate(row.recorded_at);
  const clockLabel = bestSeg?.start != null ? formatClock(bestSeg.start) : null;
  const quote = bestSeg?.text || row.summary || row.title || '';
  const conflictNote = conflicts.length
    ? ` (주장하신 '${conflicts[0].claimed}'와 달리 원음에 '${conflicts[0].recorded}' 발화 확인)`
    : '';
  const proofCopy = `${whenLabel ? whenLabel + ' ' : ''}통화${clockLabel ? ' ' + clockLabel : ''} 기준 원음 확인: "${quote}"${conflictNote}`;

  return {
    callId: row.id,
    title: row.title || row.original_name || '통화',
    originalName: row.original_name || null,
    recordedAt: row.recorded_at,
    status: row.status,
    hasAudio: Boolean(row.audio_file),
    phone: maskPhone(row.caller_number) || '번호 미확인',
    customer: row.customer || null,
    carModel: row.car_model || null,
    plate: row.plate || null,
    score,
    matchedTerms,
    conflicts,
    bestSegment: bestSegScore > 0 ? bestSeg : null,
    proofCopy,
  };
}

export function register(router) {
  router.get('/api/evidence/find', ({ query }) => {
    const tokens = tokenizeHint(query.hint);
    const callIds = String(query.callIds || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);

    let rows;
    if (callIds.length) {
      const placeholders = callIds.map(() => '?').join(', ');
      rows = db()
        .prepare(`SELECT c.id, c.title, c.original_name, c.recorded_at, c.status, c.audio_file, c.caller_number,
          COALESCE(k.customer, c.customer) AS customer, c.transcript, c.segments, c.summary,
          k.car_model, k.plate, k.items
          FROM calls c LEFT JOIN cards k ON k.call_id = c.id
          WHERE c.id IN (${placeholders}) ORDER BY c.recorded_at DESC`)
        .all(...callIds);
    } else {
      rows = db()
        .prepare(`SELECT c.id, c.title, c.original_name, c.recorded_at, c.status, c.audio_file, c.caller_number,
          COALESCE(k.customer, c.customer) AS customer, c.transcript, c.segments, c.summary,
          k.car_model, k.plate, k.items
          FROM calls c LEFT JOIN cards k ON k.call_id = c.id
          ORDER BY c.recorded_at DESC LIMIT 300`)
        .all();
    }

    const pendingCount = rows.filter((r) => ['queued', 'transcribing', 'extracting'].includes(r.status)).length;
    if (!tokens.length) {
      return { hint: '', tokens: [], totalScanned: rows.length, pendingCount, matches: [] };
    }

    const matches = rows
      .map((row) => scoreCallForHint(row, tokens))
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')))
      .slice(0, 20);

    return {
      hint: String(query.hint || '').trim(),
      tokens,
      totalScanned: rows.length,
      pendingCount,
      matches,
    };
  });
}
