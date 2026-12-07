"""엔비디아 API(체험 키)로 받아쓴다. 사용자 PC 는 소리를 풀고 무음에서 자르기만 한다(2026-12-07).

- 서버 모델: whisper-large-v3 (build.nvidia.com · gRPC · grpc.nvcf.nvidia.com:443).
- 통째로 보내면 글 일부를 빠뜨려서(가짜 부품 전화 33.7% → 잘라 보내니 5.1%) 무음에서 20초 이하로 잘라 보낸다.
- 단어장 힌트는 서버가 받지 않는다(prompt · initial_prompt · hotwords 모두 그대로). 받아쓴 뒤 단어장으로 고치기만 한다.
- 서버는 낱말 시각을 주지 않는다. 토막 안에서 글자 위치로 어림한 시각을 넣는다(meta.wordTimes = "approx").
- 체험 약관: 시험 · 평가용. 개인정보가 든 녹음 · 실제 업무(production)에는 쓰지 않는다. 키를 남에게 나눠 주지 않는다.
- 키 넣은 설치본(팀 시험용)은 설치 폴더에 nvidia.key 를 갖는다. 저장소 · 공개 설치본에는 없다(packaging/build.ps1 -NvidiaKeyFile).
"""
from __future__ import annotations

import base64
import io
import threading
import time
import wave
from array import array
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Callable

from . import pcm

SAMPLE_RATE = 16000
URI = "grpc.nvcf.nvidia.com:443"
FUNCTION_ID = "b702f636-f60c-4a3d-a6f4-f3568c13bd7d"   # whisper-large-v3
MODEL_LABEL = "whisper-large-v3"
CHUNK_MAX_S = 20.0
MAX_INFLIGHT = 6          # 이 프로그램 전체에서 한꺼번에 보내는 요청 수(12/07 무료 키로 8개씩 48번 · 막힘 없음)
RETRIES = 4
_inflight = threading.BoundedSemaphore(MAX_INFLIGHT)


class CloudError(RuntimeError):
    pass


class Client:
    """엔비디아 gRPC 받아쓰기 한 곳. 키는 이 객체 안에만 둔다."""

    def __init__(self, key: str, function_id: str = FUNCTION_ID, uri: str = URI):
        if not key or not key.strip():
            raise CloudError("엔비디아 API 키가 없어요.")
        self.key, self.function_id, self.uri = key.strip(), function_id, uri
        self._local = threading.local()

    def _service(self):
        svc = getattr(self._local, "svc", None)
        if svc is None:
            import riva.client
            auth = riva.client.Auth(uri=self.uri, use_ssl=True, metadata_args=[
                ["function-id", self.function_id], ["authorization", f"Bearer {self.key}"]])
            svc = self._local.svc = riva.client.ASRService(auth)
        return svc

    def recognize(self, wav: bytes, language: str | None) -> str:
        import grpc
        import riva.client
        cfg = riva.client.RecognitionConfig(language_code=language or "multi", max_alternatives=1,
                                            enable_automatic_punctuation=True, audio_channel_count=1,
                                            encoding=riva.client.AudioEncoding.LINEAR_PCM, sample_rate_hertz=SAMPLE_RATE)
        delay = 1.0
        for attempt in range(RETRIES):
            try:
                with _inflight:
                    resp = self._service().offline_recognize(wav, cfg)
                return " ".join(r.alternatives[0].transcript.strip() for r in resp.results if r.alternatives).strip()
            except grpc.RpcError as e:
                code = e.code().name if hasattr(e, "code") else "UNKNOWN"
                if code in ("UNAUTHENTICATED", "PERMISSION_DENIED"):
                    raise CloudError("엔비디아 API 키가 맞지 않거나 만료됐어요. 설정에서 키를 다시 넣어 주세요.") from None
                if code == "INVALID_ARGUMENT":
                    raise CloudError(f"엔비디아 서버가 이 녹음을 받지 않았어요: {e.details()}") from None
                if attempt == RETRIES - 1:
                    raise CloudError(f"엔비디아 서버에 닿지 못했어요({code}). 인터넷을 확인하고 다시 해 주세요.") from None
                time.sleep(delay)
                delay *= 2
        raise CloudError("엔비디아 서버에 닿지 못했어요.")


# ---- 설치본에 든 키 ----
# 글자를 섞어 두는 것은 설치 폴더를 열어 봤을 때 키가 그대로 보이지 않게 하는 정도다. 숨기는 장치가 아니다 —
# 설치 파일을 받은 사람은 키를 꺼낼 수 있으므로, 키 넣은 설치본은 팀 안에서만 나눈다.
KEY_FILE = "nvidia.key"
_MIX = b"acha-local-nvidia"


def _mix(data: bytes) -> bytes:
    return bytes(b ^ _MIX[i % len(_MIX)] for i, b in enumerate(data))


def pack_key(key: str) -> bytes:
    return base64.b64encode(_mix(key.strip().encode("ascii")))


def unpack_key(data: bytes) -> str:
    return _mix(base64.b64decode(data.strip(), validate=True)).decode("ascii")


def bundled_key(folder) -> str:
    """설치본에 든 키. 없거나 깨졌으면 빈 글."""
    try:
        key = unpack_key((Path(folder) / KEY_FILE).read_bytes())
    except (OSError, ValueError, UnicodeDecodeError):
        return ""
    return key if key.startswith("nvapi-") else ""


def split(audio, max_s: float = CHUNK_MAX_S) -> list[tuple[int, int]]:
    """무음에서 자르고, 붙여도 max_s 를 넘지 않게 이웃 토막을 합친다. 말이 거의 안 잡히면 일정 길이로 자른다.

    가벼운 버전(아차 라이트)은 소리가 int16 배열로 오고 무음 찾기 모델이 없어 소리 크기로 자른다(pcm.split).
    """
    if isinstance(audio, array):
        return pcm.split(audio, max_s)
    n = len(audio)
    if n == 0:
        return []
    step = int(max_s * SAMPLE_RATE)
    try:
        from faster_whisper.vad import VadOptions, get_speech_timestamps
        sp = get_speech_timestamps(audio, VadOptions(threshold=0.35, min_silence_duration_ms=300,
                                                     max_speech_duration_s=max_s, speech_pad_ms=200))
    except Exception:  # noqa: BLE001
        sp = []
    kept = sum(s["end"] - s["start"] for s in sp)
    if not sp or (n > 5 * SAMPLE_RATE and kept < 0.3 * n):
        return [(i, min(n, i + step)) for i in range(0, n, step)]
    chunks: list[list[int]] = []
    for s in sp:
        if chunks and s["end"] - chunks[-1][0] <= step:
            chunks[-1][1] = s["end"]
        else:
            chunks.append([s["start"], s["end"]])
    return [(a, b) for a, b in chunks]


def to_wav(chunk) -> bytes:
    if isinstance(chunk, array):
        return pcm.to_wav(chunk)
    import numpy as np
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes((np.clip(chunk, -1.0, 1.0) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


def approx_words(text: str, start: float, end: float) -> list[list]:
    """낱말마다 [시작 초, 끝 초, 글자 시작, 글자 끝]. 서버가 시각을 주지 않아 토막 안 글자 위치로 나눠 어림한다."""
    out: list[list] = []
    if not text or end <= start:
        return out
    total = len(text)
    i = 0
    while i < total:
        if text[i].isspace():
            i += 1
            continue
        j = i
        while j < total and not text[j].isspace():
            j += 1
        a = start + (end - start) * i / total
        b = start + (end - start) * j / total
        out.append([round(a, 2), round(b, 2), i, j])
        i = j
    return out


def transcribe(engine, audio, language: str | None = "ko", progress: Callable[[float], None] | None = None,
               cancel: threading.Event | None = None, words: bool = False):
    """engine.model 은 Client. 토막을 나눠 동시에 보내고 시각 순서대로 이어 붙인다."""
    from .engine import Segment
    started = time.time()
    duration = len(audio) / SAMPLE_RATE
    spans = split(audio)
    texts: list[str | None] = [None] * len(spans)
    done = [0]
    lock = threading.Lock()

    def one(i: int):
        if cancel is not None and cancel.is_set():
            return
        a, b = spans[i]
        texts[i] = engine.model.recognize(to_wav(audio[a:b]), language)
        with lock:
            done[0] += 1
            if progress and spans:
                progress(done[0] / len(spans))

    if spans:
        with ThreadPoolExecutor(max_workers=min(MAX_INFLIGHT, len(spans))) as ex:
            for f in [ex.submit(one, i) for i in range(len(spans))]:
                f.result()
    if cancel is not None and cancel.is_set():
        raise InterruptedError("취소함")
    segments = []
    for (a, b), text in zip(spans, texts):
        text = (text or "").strip()
        if text:
            s, e = round(a / SAMPLE_RATE, 2), round(b / SAMPLE_RATE, 2)
            segments.append(Segment(s, e, text, approx_words(text, s, e) if words else []))
    meta = {
        "duration": round(duration, 1), "elapsed": round(time.time() - started, 1), "language": language,
        "vadFallback": False, "hintMode": "none", "engine": f"엔비디아 서버 · {MODEL_LABEL}",
        "chunks": len(spans), "wordTimes": "approx" if words else "none",
    }
    return segments, meta
