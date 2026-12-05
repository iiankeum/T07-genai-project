import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PLAYBACK_SPEEDS,
  createLoopState,
  clearLoop,
  clampSeek,
  nextPlaybackSpeed,
  setLoopStart,
  setLoopEnd,
  setSegmentLoop,
  shouldWrapLoop,
  loopPercentRange,
} from '../public/js/audio-loop.js';

test('오디오 정밀 이동과 배속 순환이 안전하게 동작한다', () => {
  assert.equal(clampSeek(2, -5, 60), 0);
  assert.equal(clampSeek(58, 5, 60), 60);
  assert.equal(clampSeek(10, -3, 60), 7);
  assert.deepEqual(PLAYBACK_SPEEDS, [0.75, 1, 1.25, 1.5]);
  assert.equal(nextPlaybackSpeed(1), 1.25);
  assert.equal(nextPlaybackSpeed(1.5), 0.75);
});

test('A-B 구간 반복은 시작·끝 순서를 보정하고 끝 시점에 되돌린다', () => {
  const loop = createLoopState();
  setLoopStart(loop, 18, 60);
  assert.equal(loop.active, false);
  setLoopEnd(loop, 12, 60); // B가 A보다 앞이어도 자동 정렬
  assert.equal(loop.active, true);
  assert.equal(loop.start, 12);
  assert.equal(loop.end, 18);
  assert.equal(shouldWrapLoop(loop, 17.5), false);
  assert.equal(shouldWrapLoop(loop, 18.01), true);
  const range = loopPercentRange(loop, 60);
  assert.equal(Math.round(range.left), 20);
  assert.equal(Math.round(range.width), 10);
  clearLoop(loop);
  assert.equal(loop.active, false);
  assert.equal(loop.start, null);
});

test('전사 문장 1클릭 반복은 문장 구간을 잡고 다시 누르면 해제한다', () => {
  const loop = createLoopState();
  const segments = [
    { start: 2.0, end: 5.4, text: 'HG 7001번입니다.' },
    { start: 6.0, text: '조수석 헤드램프 하우징만 나오나요?' },
    { start: 11.2, end: 14.0, text: '네 내일 오후에 도착합니다.' },
  ];
  setSegmentLoop(loop, segments, 1, 53);
  assert.equal(loop.active, true);
  assert.equal(loop.start, 6.0);
  assert.equal(loop.end, 11.2);
  assert.equal(loop.segmentIndex, 1);

  // 같은 문장을 한 번 더 누르면 반복 해제
  setSegmentLoop(loop, segments, 1, 53);
  assert.equal(loop.active, false);
  assert.equal(loop.segmentIndex, null);
});
