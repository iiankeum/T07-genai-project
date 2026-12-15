// 가짜 주문만 사용한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canReadMemo, memoView, memoSources, memoQuestions } from '../public/js/pages/recheck-memo.js';

test('메모는 관리자와 접수 담당자의 초안에서만 사용한다', () => {
  for (const role of ['admin', 'reception', 'shipping', undefined, 'viewer']) {
    for (const status of ['draft', 'confirmed', 'shipped', 'cancelled']) {
      assert.equal(canReadMemo({ status }, role), status === 'draft' && ['admin', 'reception'].includes(role));
    }
  }
  assert.equal(canReadMemo(null, 'admin'), false);
});
test('질문만 순서대로 보존하고 검토한 경고와 불명확한 출처를 제외한다', () => {
  const card = { askBack: ['  왼쪽?', '왼쪽?', '', null, ' <img onerror=1> '],
    unsure: [{ quote: '가짜', seg: 1 }, { quote: '불일치', seg: 2 }, { quote: '완료', reviewedAt: '어제' }],
    items: [{ quote: '가짜' }, { quote: '한 번' }, { quote: '둘째', seg: 1 }] };
  const segments = [{ text: '가짜 첫째', start: 0 }, { text: '가짜 둘째', start: 12 },
    { text: '한 번 <script>' }, { text: '완료' }];
  const before = structuredClone(card);
  assert.deepEqual(memoQuestions(card), ['왼쪽?', '왼쪽?', '<img onerror=1>']);
  assert.deepEqual(memoSources(card, segments).map(s => s.index), [1, 2]);
  const html = String(memoView(card, segments));
  assert.doesNotMatch(html, /<script>|<img|가짜 첫째/);
  assert.match(html, /0:12/);
  assert.deepEqual(card, before);
  assert.doesNotMatch(String(memoView({}, [])), /copy-memo/);
});
