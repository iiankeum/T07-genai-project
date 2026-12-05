// 통화 녹음 구간 반복(A-B 루프) · 정밀 되감기 · 배속 상태 계산 (순수 함수).
export const PLAYBACK_SPEEDS = Object.freeze([0.75, 1, 1.25, 1.5]);
const MIN_LOOP_GAP_SEC = 0.4;

export function createLoopState() {
  return { start: null, end: null, active: false, segmentIndex: null, rate: 1 };
}

export function clearLoop(loop) {
  loop.start = null;
  loop.end = null;
  loop.active = false;
  loop.segmentIndex = null;
  return loop;
}

export function clampSeek(current, delta, duration = Infinity) {
  const base = Number.isFinite(current) ? current : 0;
  const max = Number.isFinite(duration) && duration > 0 ? duration : Infinity;
  return Math.min(max, Math.max(0, base + delta));
}

export function nextPlaybackSpeed(currentRate) {
  const idx = PLAYBACK_SPEEDS.findIndex((r) => Math.abs(r - Number(currentRate || 1)) < 0.01);
  return PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
}

export function setLoopStart(loop, time, duration = Infinity) {
  const t = clampSeek(time, 0, duration);
  loop.start = t;
  loop.segmentIndex = null;
  if (loop.end != null && loop.end <= t + MIN_LOOP_GAP_SEC) {
    loop.end = null;
    loop.active = false;
  } else if (loop.end != null) {
    loop.active = true;
  }
  return loop;
}

export function setLoopEnd(loop, time, duration = Infinity) {
  const t = clampSeek(time, 0, duration);
  let start = loop.start;
  let end = t;
  if (start == null) start = Math.max(0, t - 5);
  if (end < start) [start, end] = [end, start];
  if (end - start < MIN_LOOP_GAP_SEC) {
    end = clampSeek(start, 3, duration);
  }
  loop.start = start;
  loop.end = end;
  loop.active = end - start >= MIN_LOOP_GAP_SEC;
  loop.segmentIndex = null;
  return loop;
}

export function setSegmentLoop(loop, segments, index, duration = Infinity) {
  if (loop.active && loop.segmentIndex === index) {
    return clearLoop(loop);
  }
  const seg = segments?.[index];
  if (!seg || !Number.isFinite(seg.start)) return clearLoop(loop);
  const start = Math.max(0, Number(seg.start));
  const nextStart = Number(segments?.[index + 1]?.start);
  let end = Number.isFinite(seg.end) && seg.end > start + MIN_LOOP_GAP_SEC
    ? Number(seg.end)
    : Number.isFinite(nextStart) && nextStart > start + MIN_LOOP_GAP_SEC
      ? nextStart
      : start + 4;
  if (Number.isFinite(duration) && duration > 0) end = Math.min(duration, end);
  if (end - start < MIN_LOOP_GAP_SEC) return clearLoop(loop);
  loop.start = start;
  loop.end = end;
  loop.active = true;
  loop.segmentIndex = index;
  return loop;
}

export function shouldWrapLoop(loop, currentTime) {
  return Boolean(
    loop?.active &&
    Number.isFinite(loop.start) &&
    Number.isFinite(loop.end) &&
    loop.end > loop.start &&
    Number.isFinite(currentTime) &&
    currentTime >= loop.end,
  );
}

export function loopPercentRange(loop, duration) {
  if (!Number.isFinite(duration) || duration <= 0 || loop.start == null) return null;
  const startPct = Math.max(0, Math.min(100, (loop.start / duration) * 100));
  const endVal = loop.end != null ? loop.end : loop.start;
  const endPct = Math.max(startPct, Math.min(100, (endVal / duration) * 100));
  return { left: startPct, width: Math.max(0.8, endPct - startPct) };
}
