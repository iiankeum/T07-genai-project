// 가짜 개발 세트의 별도 텍스트 비교. 형식 실패를 제외하지 않는다.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lines = name => readFileSync(name, 'utf8').trim().split('\n').map(line => JSON.parse(line));
const dev = JSON.parse(readFileSync('가짜-개발.json', 'utf8'));
const normalize = v => JSON.stringify(v, (_, value) =>
  typeof value === 'string' ? value.replace(/\s+/gu, '') : value);
const topics = {
  side: /방향|어느\s*쪽|왼쪽|오른쪽|좌우|운전석|조수석/,
  qty: /수량|몇\s*개|개수/,
  due: /언제|납기|기한|일정|날짜|몇\s*시/,
};
const percent = (n, d) => d ? Math.round(1000 * n / d) / 10 : null;
for (const path of process.argv.slice(2)) {
  const [meta, ...rows] = lines(path);
  for (const model of rows.filter(r => r.model)) {
    const start = rows.indexOf(model) + 1;
    const hits = Array(6).fill(0);
    let invalid = 0, ms = 0, tp = 0, fp = 0, fn = 0;
    for (const [i, [id, , gold, keys]] of dev.entries()) {
      const row = rows[start + i];
      assert.equal(row.id, id);
      ms += row.ms;
      const card = row.invalid ? null : JSON.parse(row.text);
      if (!Array.isArray(card?.items) || !Array.isArray(card.ask_back)) {
        invalid++;
        fn += keys.length;
        continue;
      }
      const actual = [card.customer, card.car_model, ...['part', 'qty', 'side'].map(k => card.items.map(it => it[k])), card.due];
      gold.forEach((v, k) => { if (normalize(v) === normalize(actual[k])) hits[k]++; });
      const todo = new Set(keys);
      for (const q of card.ask_back) {
        const key = [...todo].find(k => topics[k].test(q));
        if (key) { tp++; todo.delete(key); }
        else fp++;
      }
      fn += todo.size;
    }
    const correct = hits.reduce((a, b) => a + b);
    console.log(JSON.stringify({ prefix: meta.prefix, model: model.model, hits, correct, total: dev.length * 6,
      invalid, ms, tp, fp, fn, precision: percent(tp, tp + fp), recall: percent(tp, tp + fn),
      edits: dev.length * 6 - correct + fp + fn }));
  }
  if (!meta.prefix) {
    const score = lines('가짜-최종-채점.jsonl').find(r => r.round === 2);
    const judge = rows.filter(r => r.id?.startsWith('T'));
    assert.equal(judge.length, score.n);
    const agree = judge.filter(row => {
      const risk = score.failures.find(f => f.id === row.id)?.risks.length;
      return row.text.trim() === (risk ? '0' : '1');
    });
    console.log(JSON.stringify({ judgeN: judge.length, agree: agree.length }));
  }
}
