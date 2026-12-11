"""엔비디아 엔진 — 네트워크 없이 자르기 · 이어 붙이기 · 키 읽기만 본다."""
import sys
from pathlib import Path

import numpy as np
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import nvidia_stt  # noqa: E402


def test_transcribe_keeps_time_order_and_skips_empty():
    audio = np.zeros(16000 * 45, dtype=np.float32)   # 무음 45초 → 20초씩 세 토막
    calls = []

    def fake(wav, language):
        calls.append(len(wav))
        return ["", "둘째", "셋째"][len(calls) - 1] if len(calls) <= 3 else ""

    tr = nvidia_stt.NvidiaTranscriber("nvapi-test", recognize=fake)
    out = tr.transcribe(audio, "단어장 힌트는 버린다", "ko")
    assert len(calls) == 3
    assert out["durationSec"] == 45.0
    assert all(s["text"] for s in out["segments"])
    assert sorted(s["text"] for s in out["segments"]) == ["둘째", "셋째"]   # 빈 토막은 빠진다
    assert [s["start"] for s in out["segments"]] == sorted(s["start"] for s in out["segments"])
    assert tr.engine.startswith("엔비디아 서버")


def test_load_key_reads_env_file(tmp_path, monkeypatch):
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    (tmp_path / "nvidia.env").write_text("# 주석\nNVIDIA_API_KEY=nvapi-abc\n", encoding="utf-8")
    assert nvidia_stt.load_key(tmp_path) == "nvapi-abc"


def test_load_key_missing_stops(tmp_path, monkeypatch):
    monkeypatch.delenv("NVIDIA_API_KEY", raising=False)
    with pytest.raises(SystemExit):
        nvidia_stt.load_key(tmp_path)
