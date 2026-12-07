"""가벼운 버전(아차 라이트)의 소리 다루기 — 파이썬 기본 꾸러미만 쓴다(numpy · ffmpeg · 무음 찾기 모델 없음).

- 녹음 풀기(mp3 · m4a · webm …)는 프로그램 화면(브라우저)이 16kHz 모노 WAV 로 바꿔 넘긴다. 여기서는 그 WAV 를 읽는다.
- 무음 찾기 모델 대신 30ms 마다 소리 크기를 재서, 20초 안에서 가장 길게 조용한 곳의 가운데를 자른다.
  처음부터 끝까지 조용한 토막은 보내지 않는다(빈 소리를 보내면 whisper 가 없는 말을 지어낸다).
"""
from __future__ import annotations

import io
import sys
import wave
from array import array

SAMPLE_RATE = 16000
FRAME = 480          # 30ms
_STEP = 4            # 소리 크기는 네 개에 하나만 봐도 충분하다(1시간 녹음 1초 안팎)
_PAD = 7             # 말 앞에 남기는 조용한 틈 ≈ 200ms
_MIN_SOUND = 6       # 소리가 이만큼(≈180ms)도 없는 토막은 보내지 않는다
_PAUSE = 8           # 숨 쉬는 틈 ≈ 240ms — 이만큼 조용하면 낱말 사이로 보고 자를 수 있다

FRIENDLY = "가벼운 버전은 프로그램 화면에서 넣은 녹음만 받아써요(화면이 16kHz WAV 로 바꿔 넘겨요)."


class AudioError(ValueError):
    """사람에게 그대로 보여도 되는 말만 담는다."""


def read_wav(path_or_file) -> array:
    """16kHz · 16비트 WAV(모노 · 스테레오)를 int16 모노 배열로 읽는다."""
    try:
        with wave.open(path_or_file, "rb") as w:
            ch, width, rate = w.getnchannels(), w.getsampwidth(), w.getframerate()
            data = w.readframes(w.getnframes())
    except (wave.Error, EOFError, OSError) as e:
        raise AudioError(FRIENDLY) from e
    if width != 2 or rate != SAMPLE_RATE or ch not in (1, 2):
        raise AudioError(FRIENDLY)
    pcm = array("h")
    pcm.frombytes(data[: len(data) // 2 * 2])
    if sys.byteorder == "big":
        pcm.byteswap()
    if ch == 2:
        pcm = array("h", ((a + b) // 2 for a, b in zip(pcm[0::2], pcm[1::2])))
    return pcm


def to_wav(pcm: array) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        data = pcm
        if sys.byteorder == "big":
            data = array("h", pcm)
            data.byteswap()
        w.writeframes(data.tobytes())
    return buf.getvalue()


def levels(pcm: array) -> list[int]:
    """30ms 마다 소리 크기(절댓값 평균)."""
    n = FRAME // _STEP
    return [sum(map(abs, pcm[i:i + FRAME:_STEP])) // n for i in range(0, len(pcm), FRAME)]


def _cut(quiet: list[bool], lv: list[int], lo: int, hi: int) -> int:
    """lo..hi 안에서 자를 곳. 토막을 20초 가까이 길게 두려고, 숨 쉬는 만큼(≈240ms) 조용한 곳 가운데 가장 뒤의 것 —
    없으면 가장 길게 조용한 곳 — 그것도 없으면 가장 작은 소리에서 자른다."""
    last_mid, best_len, best_mid, run = None, 0, None, 0
    for j in range(lo, hi + 1):
        if quiet[j]:
            run += 1
            if run >= best_len:
                best_len, best_mid = run, j - run // 2
        else:
            if run >= _PAUSE:
                last_mid = j - 1 - run // 2
            run = 0
    if run >= _PAUSE:
        last_mid = hi - run // 2
    if last_mid is not None:
        return last_mid
    if best_mid is not None:
        return best_mid
    return min(range(lo, hi + 1), key=lambda j: (lv[j], -j))


def split(pcm: array, max_s: float = 20.0, min_s: float = 5.0) -> list[tuple[int, int]]:
    """조용한 곳에서 max_s 이하 토막으로 자른다. 돌려주는 것은 (시작, 끝) 표본 번호."""
    lv = levels(pcm)
    nf = len(lv)
    if nf == 0:
        return []
    ordered = sorted(lv)
    floor = ordered[nf // 10]
    loud = ordered[min(nf - 1, nf * 9 // 10)]
    if loud < max(2 * floor, 60):
        # 조용한 곳과 말소리가 거의 같다(내내 말하거나 내내 잡음) → 거의 소리 없는 곳만 조용하다고 본다.
        # 이때 자르는 자리는 _cut 이 가장 작은 소리에서 고른다.
        thr = 30
    else:
        thr = max(floor + (loud - floor) // 8, 30)
    quiet = [x <= thr for x in lv]
    maxf = int(max_s * 1000) // 30
    minf = min(maxf - 1, int(min_s * 1000) // 30)
    spans: list[tuple[int, int]] = []
    last_end = 0
    i = 0
    while i < nf:
        while i < nf and quiet[i]:
            i += 1
        if i >= nf:
            break
        start = max(i - _PAD, last_end)
        limit = start + maxf
        end = nf if limit >= nf else _cut(quiet, lv, max(i + 1, start + minf), limit)
        if sum(1 for q in quiet[start:end] if not q) >= _MIN_SOUND:
            spans.append((start, end))
        last_end = i = end
    return [(a * FRAME, min(len(pcm), b * FRAME)) for a, b in spans]
