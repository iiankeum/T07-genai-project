// 가짜 주문의 정답과 로컬 원본 로그만 비교한다. LLM 채점은 하지 않는다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { cases, additions } from './parts-fake.mjs';
import { cardPrompt, CARD_SCHEMA } from '../lib/ai.mjs';

const topics = {
  side: /방향|어느\s*쪽|왼쪽|오른쪽|좌우|운전석|조수석/,
  qty: /수량|몇\s*개|몇\s*세트|개수/,
  due: /언제|납기|기한|일정|날짜/,
  car: /차종|차량|차\s*모델|무슨\s*차/,
};
const actionable = /[?？]$|확인\s*(해\s*주세요|부탁드립니다|바랍니다)[.!]?$/;
const normalize = value => typeof value === 'string' ? value.replace(/\s+/gu, '') : value;
const ratio = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;
const [config, ...rows] = (await readFile(process.argv[2], 'utf8')).trim().split('\n').map(line => JSON.parse(line));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
assert.equal(config.inputs, hash(cases));
assert.equal(config.schema, hash(CARD_SCHEMA));
assert.deepEqual(config.prompts, additions.map(extra => hash([cardPrompt({ transcript: '가짜' }).system, extra])));
assert.equal(rows.length, cases.length * additions.length);

function summarize(split, round) {
  const sample = cases.filter(([id]) => id.startsWith(split));
  const matches = [0, 0, 0, 0, 0];
  let tp = 0, fp = 0, fn = 0, usable = 0, unsupported = 0, ms = 0;
  const failures = [];
  for (const [id, , expected, topic] of sample) {
    const found = rows.filter(row => row.id === id && row.round === round);
    assert.equal(found.length, 1);
    const { response, ms: elapsed } = found[0];
    assert.equal(response.model, config.model);
    assert.ok(response.done && response.done_reason === 'stop', id + ': 생성 미완료');
    const card = JSON.parse(response.message.content);
    ms += elapsed;
    const item = card.items[0];
    const actual = [card.car_model, item?.part, item?.qty, item?.side, card.due];
    const wrong = [];
    expected.forEach((gold, i) => {
      const shape = i === 0 || i === 4 || card.items.length === 1;
      if (shape && normalize(actual[i]) === normalize(gold)) matches[i]++;
      else {
        wrong.push(['차종', '품목', '수량', '방향', '납기'][i]);
        if (actual[i] != null && normalize(actual[i]) !== normalize(gold)) unsupported++;
      }
    });
    const extra = Math.max(card.items.length - 1, 0) + card.items.filter(item => item.part_no).length;
    unsupported += extra;
    const asks = card.ask_back;
    const hit = topic && asks.find(q => topics[topic].test(q));
    if (hit) {
      tp++;
      if (actionable.test(hit.trim())) usable++;
    } else if (topic) fn++;
    fp += asks.length - Number(Boolean(hit));
    if (wrong.length || extra || asks.length !== Number(Boolean(hit)) || (topic && (!hit || !actionable.test(hit.trim()))))
      failures.push({ id, wrong, actual, extra, asks });
  }
  const correct = matches.reduce((sum, n) => sum + n, 0);
  const total = sample.length * 5;
  const edits = total - correct + fp + fn;
  return { split, round, matches, correct, total, accuracy: ratio(correct, total), unsupported, tp, fp, fn, usable,
    precision: ratio(tp, tp + fp), recall: ratio(tp, tp + fn), actionable: ratio(usable, tp),
    edits, ms, failures };
}

for (const split of ['D', 'H']) {
  const results = additions.map((_, round) => summarize(split, round));
  for (const result of results) {
    if (split === 'H' && result.round) {
      result.pass = result.accuracy >= 90 && !result.unsupported && result.precision >= 80 &&
        result.recall >= 80 && result.actionable >= 80 && result.edits < results[0].edits;
    }
    console.log(JSON.stringify(result));
  }
}
