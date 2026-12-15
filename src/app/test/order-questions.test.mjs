// 가짜 주문만 사용한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { orderQuestions, remainingQuestions } from '../public/js/order-questions.js';
import { confirmationIssues } from '../public/js/domain.js';

test('표시와 복사에서 중복만 묶고 방향·수량·품번·단어 경계를 지킨다', () => {
  const lines = [' 왼쪽  2개?', '왼쪽 2개 ？', '오른쪽 2개?', '왼쪽 12개?', 'A-1', 'A1', 'A 1'];
  const groups = orderQuestions(lines);
  assert.deepEqual(groups.map(g => g.text), ['왼쪽 2개?', ...lines.slice(2)]);
  assert.deepEqual(groups[0].indices, [0, 1]);
  assert.deepEqual(remainingQuestions(lines, new Set([0, 2])), [lines[2], ...lines.slice(4)]);
  assert.deepEqual(remainingQuestions(lines, new Set([1])), [...lines.slice(0, 2), ...lines.slice(3)]);
  assert.deepEqual(orderQuestions([null, ' ', {}]), []);
  assert.deepEqual(orderQuestions(null), []);
});

test('중복을 표시에서만 묶어도 답변 전에는 주문 확정을 차단한다', () => {
  const askBack = ['수량은요?', '수량은요？'];
  const issue = confirmationIssues({ askBack }).find(i => i.code === 'ask_back_left');
  assert.match(issue.message, /1개/);
  assert.equal(askBack.length, 2);
});
