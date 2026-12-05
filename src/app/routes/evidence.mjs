// 대량 업로드 통화·기존 통화에서 힌트(차종·부품·거래처·반대 방향 주장)로 분쟁 증거 녹음과 발화 시점을 찾는다.
import { db, parseJson } from '../lib/db.mjs';
import { maskPhone } from '../lib/repo.mjs';

const STANDALONE_OPPOSITES = [
  ['운전석', '조수석'],
  ['좌측', '우측'],
  ['왼쪽', '오른쪽'],
  ['프론트', '리어'],
  ['전륜', '후륜'],
  ['lh', 'rh'],
];

const DIRECTION_PREFIX_PAIRS = [
  ['앞', '뒷'],
  ['앞', '뒤'],
  ['전륜', '후륜'],
  ['프론트', '리어'],
  ['좌측', '우측'],
  ['왼쪽', '오른쪽'],
  ['운전석', '조수석'],
  ['좌', '우'],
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

function splitDirectionCompound(lower) {
  for (const [a, b] of DIRECTION_PREFIX_PAIRS) {
    if (lower.startsWith(a) && lower.length > a.length) {
      return { prefix: a, oppositePrefix: b, rest: lower.slice(a.length) };
    }
    if (lower.startsWith(b) && lower.length > b.length) {
      return { prefix: b, oppositePrefix: a, rest: lower.slice(b.length) };
    }
  }
  return null;
}

function exactPartSynonyms(partNorm) {
  const out = new Set([partNorm]);
  for (const group of SYNONYM_GROUPS) {
    const norms = group.map(norm);
    if (norms.includes(partNorm)) {
      for (const n of norms) out.add(n);
    }
  }
  return [...out];
}

function synonymsFor(token) {
  const lower = norm(token);
  const out = new Set([lower]);
  // 방향+부품 복합어(예: 앞패드, 좌측미러)는 방향을 절대 제거하지 않고 같은 방향의 동의어만 확장한다.
  const compound = splitDirectionCompound(lower);
  if (compound) {
    for (const partSyn of exactPartSynonyms(compound.rest)) {
      out.add(compound.prefix + partSyn);
    }
    return [...out];
  }
  for (const syn of exactPartSynonyms(lower)) out.add(syn);
  return [...out];
}

function oppositesFor(token) {
  const lower = norm(token);
  const seen = new Set();
  const out = [];
  const push = (opposite) => {
    if (!opposite || opposite === lower || seen.has(opposite)) return;
    seen.add(opposite);
    out.push({ claimed: token, opposite });
  };
  // 복합어(예: 앞범퍼 ↔ 뒷범퍼, 좌측미러 ↔ 우측미러): 동일 부품군 + 반대 방향만 모순으로 인정한다.
  const compound = splitDirectionCompound(lower);
  if (compound) {
    const altPrefixes = new Set([compound.oppositePrefix]);
    if (compound.prefix === '앞') altPrefixes.add('뒷');
    if (compound.prefix === '뒤' || compound.prefix === '뒷') altPrefixes.add('앞');
    for (const oppPrefix of altPrefixes) {
      for (const partSyn of exactPartSynonyms(compound.rest)) {
        push(oppPrefix + partSyn);
      }
    }
    return out;
  }
  // 단독 방향어(예: 운전석 ↔ 조수석, 좌측 ↔ 우측)
  for (const [a, b] of STANDALONE_OPPOSITES) {
    if (lower === a) push(b);
    else if (lower === b) push(a);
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

  // 다중 힌트(예: '제네시스 뒷범퍼')에서 차종·거래처 등 다른 단어가 하나도 안 맞으면
  // 반대 방향 충돌로 오탐지하지 않는다. (단일 방향/부품 힌트 검색일 때만 단독 충돌 허용)
  if (tokens.length > 1 && matchedTerms.length === 0) {
    conflicts.length = 0;
    score = 0;
  }

  if (score === 0) return null;

  // 가장 근거가 뚜렷한 발화 세그먼트 찾기
  let bestSeg = null;
  let bestSegScore = 0;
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

  const hasAudio = Boolean(row.audio_file);
  const matchedSegment = bestSegScore > 0 ? bestSeg : null;
  const clockLabel = matchedSegment?.start != null ? formatClock(matchedSegment.start) : null;
  // 원음 파일과 타임스탬프가 있는 일치 발화 구간이 실제로 존재할 때만 '원음 확인' 증거 문구를 생성한다.
  let proofCopy = null;
  if (hasAudio && matchedSegment && clockLabel) {
    const whenLabel = formatKstDate(row.recorded_at);
    const conflictNote = conflicts.length
      ? ` (주장하신 '${conflicts[0].claimed}'와 달리 원음에 '${conflicts[0].recorded}' 발화 확인)`
      : '';
    proofCopy = `${whenLabel ? whenLabel + ' ' : ''}통화 ${clockLabel} 기준 원음 확인: "${matchedSegment.text}"${conflictNote}`;
  }

  return {
    callId: row.id,
    title: row.title || row.original_name || '통화',
    originalName: row.original_name || null,
    recordedAt: row.recorded_at,
    status: row.status,
    hasAudio,
    phone: maskPhone(row.caller_number) || '번호 미확인',
    customer: row.customer || null,
    carModel: row.car_model || null,
    plate: row.plate || null,
    score,
    matchedTerms,
    conflicts,
    bestSegment: matchedSegment,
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

    const d = db();
    let stmt;
    let params = [];
    if (callIds.length) {
      const placeholders = callIds.map(() => '?').join(', ');
      stmt = d.prepare(`SELECT c.id, c.title, c.original_name, c.recorded_at, c.status, c.audio_file, c.caller_number,
        COALESCE(k.customer, c.customer) AS customer, c.transcript, c.segments, c.summary,
        k.car_model, k.plate, k.items
        FROM calls c LEFT JOIN cards k ON k.call_id = c.id
        WHERE c.id IN (${placeholders}) ORDER BY c.recorded_at DESC`);
      params = callIds;
    } else {
      stmt = d.prepare(`SELECT c.id, c.title, c.original_name, c.recorded_at, c.status, c.audio_file, c.caller_number,
        COALESCE(k.customer, c.customer) AS customer, c.transcript, c.segments, c.summary,
        k.car_model, k.plate, k.items
        FROM calls c LEFT JOIN cards k ON k.call_id = c.id
        ORDER BY c.recorded_at DESC`);
    }

    let totalScanned = 0;
    let pendingCount = 0;
    const matches = [];

    for (const row of stmt.iterate(...params)) {
      totalScanned += 1;
      if (['queued', 'transcribing', 'extracting'].includes(row.status)) pendingCount += 1;
      if (!tokens.length) continue;
      const scored = scoreCallForHint(row, tokens);
      if (scored) matches.push(scored);
    }

    if (!tokens.length) {
      return { hint: '', tokens: [], totalScanned, pendingCount, matches: [] };
    }

    matches.sort((a, b) => b.score - a.score || String(b.recordedAt || '').localeCompare(String(a.recordedAt || '')));
    return {
      hint: String(query.hint || '').trim(),
      tokens,
      totalScanned,
      pendingCount,
      matches: matches.slice(0, 20),
    };
  });
}
