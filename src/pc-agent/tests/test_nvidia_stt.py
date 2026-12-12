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
    assert len(calls) >= 3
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


def test_quiet_cuts_picks_the_silent_gap_and_covers_everything():
    sr = nvidia_stt.SAMPLE_RATE
    audio = np.full(sr * 50, 0.3, dtype=np.float32)   # 50초 내내 소리
    audio[int(sr * 15.0):int(sr * 15.5)] = 0.0          # 15초에 숨 쉬는 자리
    cuts = nvidia_stt.quiet_cuts(audio, 20.0)
    assert cuts[0][0] == 0 and cuts[-1][1] == len(audio)
    assert all(b - a <= 20 * sr for a, b in cuts)
    assert all(cuts[i][1] == cuts[i + 1][0] for i in range(len(cuts) - 1))
    assert 15.0 * sr <= cuts[0][1] <= 15.5 * sr


def test_probe_reports_success_and_failure_without_leaking_the_reason():
    ok = nvidia_stt.NvidiaTranscriber("nvapi-test", recognize=lambda wav, lang: "").probe()
    assert ok["ok"] is True and ok["ms"] >= 0 and ok["at"]

    def broken(wav, lang):
        raise nvidia_stt.NvidiaError("비밀 까닭")

    bad = nvidia_stt.NvidiaTranscriber("nvapi-test", recognize=broken).probe()
    assert bad["ok"] is False and "비밀" not in str(bad)


def test_transcribe_works_after_the_code_folder_is_gone(monkeypatch):
    """서버가 배포 뒤 옛 폴더를 지워도, 이미 켜진 일꾼은 계속 받아쓴다."""
    tr = nvidia_stt.NvidiaTranscriber("nvapi-test", recognize=lambda wav, lang: "주문")
    monkeypatch.delitem(sys.modules, "callnote_agent", raising=False)
    code_dir = str(Path(nvidia_stt.__file__).resolve().parent)
    monkeypatch.setattr(sys, "path", [p for p in sys.path if not p or str(Path(p).resolve()) != code_dir])
    out = tr.transcribe(np.zeros(16000 * 3, dtype=np.float32), None, "ko")
    assert out["text"] == "주문"
