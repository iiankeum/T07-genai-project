"""받아쓰기 일꾼의 엔비디아 서버 엔진 — 그래픽카드 없는 PC 에서도 일꾼을 켜 둘 수 있게(2026-12-11).

- 서버 모델: whisper-large-v3 (build.nvidia.com · gRPC · grpc.nvcf.nvidia.com:443). 아차(로컬)의
  glossary_stt/cloud.py 와 같은 방식이다.
- 통째로 보내면 글 일부를 빠뜨려서 무음에서 20초 이하로 잘라 여러 개를 함께 보낸다(faster-whisper 가 없으면 가장 조용한 자리에서).
- 서버는 initial_prompt(단어장 힌트)를 받지 않는다. 그대로 버린다.
- 키는 저장소 밖 비밀 폴더의 nvidia.env(NVIDIA_API_KEY) 또는 같은 이름의 환경변수에서 읽고, 이 객체 안에만 둔다.
- 체험 키 약관: 시험 · 평가용. 개인정보가 든 실제 통화는 보내지 않는다(데모 서버는 가짜 녹음만 받는다).
"""
from __future__ import annotations

import io
import os
import threading
import time
import wave
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

SAMPLE_RATE = 16000
URI = "grpc.nvcf.nvidia.com:443"
FUNCTION_ID = "b702f636-f60c-4a3d-a6f4-f3568c13bd7d"   # whisper-large-v3
MODEL_LABEL = "whisper-large-v3"
CHUNK_MAX_S = 20.0
MAX_INFLIGHT = 6
RETRIES = 4


class NvidiaError(RuntimeError):
    pass


def load_key(secrets_dir: Path) -> str:
    key = os.environ.get("NVIDIA_API_KEY", "").strip()
    if not key:
        try:
            for line in (secrets_dir / "nvidia.env").read_text(encoding="utf-8").splitlines():
                k, _, v = line.partition("=")
                if k.strip() == "NVIDIA_API_KEY":
                    key = v.strip().strip('"').strip("'")
        except OSError:
            pass
    if not key.startswith("nvapi-"):
        raise SystemExit("엔비디아 API 키가 없다(저장소 밖 비밀 폴더의 nvidia.env 에 NVIDIA_API_KEY)")
    return key


def split(audio, max_s: float = CHUNK_MAX_S) -> list[tuple[int, int]]:
    """무음에서 자르고, 붙여도 max_s 를 넘지 않게 이웃 토막을 합친다. 말이 거의 안 잡히면 일정 길이로 자른다."""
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
        return quiet_cuts(audio, max_s)
    chunks: list[list[int]] = []
    for s in sp:
        if chunks and s["end"] - chunks[-1][0] <= step:
            chunks[-1][1] = s["end"]
        else:
            chunks.append([s["start"], s["end"]])
    return [(a, b) for a, b in chunks]


def quiet_cuts(audio, max_s: float = CHUNK_MAX_S) -> list[tuple[int, int]]:
    """VAD 없이(서버처럼 faster-whisper 를 안 깐 곳) 자를 때: 토막 끝 쪽(max_s 의 60~100%)에서 가장 조용한 0.2초에서 자른다.

    일정 길이로 자르면 낱말 한가운데가 잘려 그 낱말을 잃기 쉬워서, 말 사이 숨 쉬는 자리를 고른다.
    """
    import numpy as np
    n = len(audio)
    step = int(max_s * SAMPLE_RATE)
    win = int(0.2 * SAMPLE_RATE)
    out: list[tuple[int, int]] = []
    a = 0
    while n - a > step:
        lo, hi = a + int(step * 0.6), a + step
        seg = np.asarray(audio[lo:hi], dtype=np.float32)
        k = len(seg) // win
        if k < 1:
            cut = hi
        else:
            energy = (seg[:k * win].reshape(k, win) ** 2).mean(axis=1)
            cut = lo + int(energy.argmin()) * win + win // 2
        out.append((a, cut))
        a = cut
    if n > a:
        out.append((a, n))
    return out


def to_wav(chunk) -> bytes:
    import numpy as np
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        w.writeframes((np.clip(chunk, -1.0, 1.0) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


class NvidiaTranscriber:
    """Worker 가 쓰는 받아쓰기 엔진. WhisperTranscriber 와 같은 모양(engine · gpu · transcribe)."""

    def __init__(self, key: str, recognize=None):
        if not key:
            raise NvidiaError("엔비디아 API 키가 없다")
        # 켤 때 불러 둔다. 서버는 배포마다 옛 코드 폴더를 지워서, 받아쓸 때 찾으면 오래 켜 둔 일꾼이 실패한다.
        from callnote_agent import clean_segments
        self._clean_segments = clean_segments
        self._key = key
        self._local = threading.local()
        self._recognize = recognize or self._grpc_recognize
        self.engine = f"엔비디아 서버 · {MODEL_LABEL}"
        self.gpu = "클라우드"
        self.last_vad_fallback = False

    def _service(self):
        svc = getattr(self._local, "svc", None)
        if svc is None:
            import riva.client
            auth = riva.client.Auth(uri=URI, use_ssl=True, metadata_args=[
                ["function-id", FUNCTION_ID], ["authorization", f"Bearer {self._key}"]])
            svc = self._local.svc = riva.client.ASRService(auth)
        return svc

    def _grpc_recognize(self, wav: bytes, language: str) -> str:
        import grpc
        import riva.client
        cfg = riva.client.RecognitionConfig(language_code=language or "ko", max_alternatives=1,
                                            enable_automatic_punctuation=True, audio_channel_count=1,
                                            encoding=riva.client.AudioEncoding.LINEAR_PCM,
                                            sample_rate_hertz=SAMPLE_RATE)
        delay = 1.0
        for attempt in range(RETRIES):
            try:
                resp = self._service().offline_recognize(wav, cfg)
                return " ".join(r.alternatives[0].transcript.strip() for r in resp.results if r.alternatives).strip()
            except grpc.RpcError as e:
                code = e.code().name if hasattr(e, "code") else "UNKNOWN"
                if code in ("UNAUTHENTICATED", "PERMISSION_DENIED"):
                    raise NvidiaError("엔비디아 API 키가 맞지 않거나 만료됐다") from None
                if code == "INVALID_ARGUMENT":
                    raise NvidiaError(f"엔비디아 서버가 이 녹음을 받지 않았다: {e.details()}") from None
                if attempt == RETRIES - 1:
                    raise NvidiaError(f"엔비디아 서버에 닿지 못했다({code})") from None
                time.sleep(delay)
                delay *= 2
        raise NvidiaError("엔비디아 서버에 닿지 못했다")

    def probe(self) -> dict:
        """상태 페이지용: 소리 없는 1초를 실제로 보내 엔비디아 서버가 대답하는지 · 얼마나 걸리는지 본다."""
        import numpy as np
        at = datetime.now(timezone.utc).isoformat()
        started = time.monotonic()
        try:
            self._recognize(to_wav(np.zeros(SAMPLE_RATE, dtype=np.float32)), "ko")
            ok = True
        except Exception:  # noqa: BLE001 — 어떤 까닭이든 「지금 안 됨」
            ok = False
        return {"ok": ok, "ms": round((time.monotonic() - started) * 1000), "at": at}

    def transcribe(self, audio, initial_prompt: str | None, language: str = "ko") -> dict:
        started = time.time()
        audio_sec = len(audio) / SAMPLE_RATE
        spans = split(audio)
        texts: list[str] = [""] * len(spans)

        def one(i: int):
            a, b = spans[i]
            texts[i] = self._recognize(to_wav(audio[a:b]), language or "ko")

        if spans:
            with ThreadPoolExecutor(max_workers=min(MAX_INFLIGHT, len(spans))) as ex:
                for f in [ex.submit(one, i) for i in range(len(spans))]:
                    f.result()
        raw = [{"start": a / SAMPLE_RATE, "end": b / SAMPLE_RATE, "text": t}
               for (a, b), t in zip(spans, texts) if (t or "").strip()]
        segs = self._clean_segments(raw, audio_sec)
        return {
            "text": " ".join(s["text"] for s in segs)[:20000],
            "segments": segs,
            "durationSec": round(audio_sec, 1),
            "language": language or "ko",
            "elapsedSec": round(time.time() - started, 1),
        }
