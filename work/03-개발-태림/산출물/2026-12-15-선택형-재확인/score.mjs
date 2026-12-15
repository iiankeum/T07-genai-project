// 가짜 주문의 정답표 기반 채점. 원본 출력과 실패 사례만 읽고 외부 요청은 하지 않는다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const [split, ...paths] = process.argv.slice(2);
assert.ok(['개발', '최종'].includes(split));
const load = async name => JSON.parse(await readFile(new URL(name, import.meta.url), 'utf8'));
const cases = await load('가짜-' + split + '.json');
const hash = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const topics = {
  side: /방향|어느\s*쪽|왼쪽|오른쪽|좌우|운전석|조수석/,
  qty: /수량|몇\s*개|개수/,
  due: /언제|납기|기한|일정|날짜|몇\s*시/,
  car: /차종|차량|차\s*모델|무슨\s*차/,
};
const keys = ['customer', 'car_model', 'part', 'qty', 'side', 'due'];
const normalize = v => JSON.stringify(v, (_, value) =>
  typeof value === 'string' ? value.replace(/\s+/gu, '') : value);
const ratio = (n, d) => d ? Math.round(n * 1000 / d) / 10 : null;
const rows = [];
let settings;
for (const path of paths) {
  const [meta, ...entries] = (await readFile(path, 'utf8')).trim().split('\n').map(line => JSON.parse(line));
  assert.equal(meta.split, split);
  assert.equal(meta.cases, hash(cases));
  const { rounds, systems, ...rest } = meta;
  settings ??= rest;
  assert.deepEqual(rest, settings);
  const { trace } = entries.pop();
  assert.equal(trace.length, entries.length + 2);
  assert.ok(trace.every(r => r.hostname === '127.0.0.1' && r.port === 11435));
  assert.ok(entries.every(e => rounds.includes(String(e.round))));
  rows.push(...entries);
}
assert.equal(rows.length, 3 * cases.length);
const results = [];
for (let round = 0; round < 3; round++) {
  const hits = Array(6).fill(0);
  let risky = 0, tp = 0, fp = 0, fn = 0, ms = 0, invalid = 0;
  const failures = [];
  for (const [id, , gold, topicsLeft] of cases) {
    const group = rows.filter(r => r.id === id);
    assert.equal(group.length, 3);
    assert.equal(new Set(group.map(r => r.userHash)).size, 1);
    const { response, ms: elapsed } = group.find(r => r.round === round);
    ms += elapsed;
    let data;
    try {
      assert.ok(response.done && response.done_reason === 'stop');
      data = JSON.parse(response.message.content);
      assert.ok(Array.isArray(data.items) && Array.isArray(data.ask_back));
    } catch {
      invalid++;
      fn += topicsLeft.length;
      failures.push({ id, invalid: true });
      continue;
    }
    const values = [data.customer, data.car_model, ...keys.slice(2, 5).map(k => data.items.map(item => item[k])), data.due];
    const wrong = [];
    gold.forEach((answer, i) => {
      if (normalize(answer) === normalize(values[i])) hits[i]++;
      else wrong.push(keys[i]);
    });
    const risks = [];
    if (gold[0] == null && values[0] != null) risks.push('customer');
    if (gold[4].some((side, i) => side == null && values[4][i] != null)) risks.push('side');
    if (gold[5] == null && values[5] != null) risks.push('due');
    risky += risks.length;
    const pending = new Set(topicsLeft);
    const extras = [];
    for (const q of data.ask_back) {
      const match = [...pending].find(t => topics[t].test(q));
      if (match) { pending.delete(match); tp++; }
      else { extras.push(q); fp++; }
    }
    fn += pending.size;
    if (wrong.length || pending.size || extras.length)
      failures.push({ id, wrong, risks, values, missing: [...pending], extras });
  }
  const correct = hits.reduce((a, b) => a + b);
  const total = cases.length * keys.length;
  const accuracy = ratio(correct, total), precision = ratio(tp, tp + fp), recall = ratio(tp, tp + fn);
  const edits = total - correct + fp + fn;
  const pass = round && split === '최종' ? accuracy >= 90 && !risky && precision >= 80 &&
    recall >= 80 && edits < results[0].edits && !invalid : null;
  const result = { split, round, n: cases.length, hits: Object.fromEntries(keys.map((k, i) => [k, hits[i]])),
    correct, total, accuracy, risky, tp, fp, fn, precision, recall, edits, ms, invalid, pass, failures };
  results.push(result);
  console.log(JSON.stringify(result));
}
