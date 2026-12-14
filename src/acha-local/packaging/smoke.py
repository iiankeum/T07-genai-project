"""설치한 프로그램을 임시 사용자 폴더에서 켜고 같은 HTTP 화면과 API를 검사한다."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.error import URLError
from urllib.parse import quote
from urllib.request import Request, urlopen


def macos_executable(bundle, lite):
    """설치 복사 중 정규화될 경로가 서명된 앱에 들어가지 않게 검사한다."""
    resources = bundle / "Contents" / "Resources"
    for folder in (resources / "glossary_stt" / "examples", resources / "samples"):
        for path in folder.rglob("*"):
            assert path.relative_to(folder).as_posix().isascii(), f"설치 중 바뀔 경로: {path}"
    if lite:
        frameworks = bundle / "Contents" / "Frameworks"
        for package in ("ctranslate2", "av", "onnxruntime", "numpy", "faster_whisper", "tokenizers"):
            assert not (frameworks / package).exists(), f"라이트 설치본에 {package}가 들어갔어요."
    subprocess.run(["codesign", "--verify", "--deep", "--strict", str(bundle)], check=True)
    return bundle / "Contents" / "MacOS" / bundle.stem


def wait_for(check, seconds):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        result = check()
        if result:
            return result
        time.sleep(0.25)
    raise TimeoutError("설치본 검사 시간 초과")


@contextmanager
def launch(executable, home, data, env):
    run_file = data / "run.json"
    run_file.unlink(missing_ok=True)
    process = subprocess.Popen([str(executable), "--no-window"], cwd=home, env=env, stdout=subprocess.DEVNULL)
    try:
        def connection():
            if process.poll() is not None:
                raise RuntimeError(f"설치본이 먼저 끝났어요: {process.returncode}")
            try:
                info = json.loads(run_file.read_text(encoding="utf-8"))
            except (FileNotFoundError, json.JSONDecodeError):
                return None

            url = f"http://127.0.0.1:{info['port']}"

            def request(path, body=None, *, headers=None):
                if body is not None and not isinstance(body, bytes):
                    body = json.dumps(body).encode("utf-8")
                req = Request(url + path, data=body,
                              headers={"X-Token": info["token"], **(headers or {})})
                with urlopen(req, timeout=10) as response:
                    data = response.read()
                    return json.loads(data) if response.headers.get_content_type() == "application/json" else data

            try:
                return request if request("/api/ping") == {"ok": True} else None
            except (URLError, ConnectionError, TimeoutError):
                return None

        yield wait_for(connection, 45)
    finally:
        process.terminate()
        process.wait(timeout=15)


def transcribe(request, source):
    def ready():
        status = request("/api/state")
        for step in ("download", "engine"):
            if status[step]["state"] == "error":
                raise RuntimeError(status[step]["message"])
        return status["engine"]["state"] == "ready"

    wait_for(ready, 600)
    job = request("/api/transcribe", {**source, "glossary": "자동차부품-기본"})

    def finished():
        status = request(f"/api/jobs/{job['jobId']}")
        if status["state"] == "error":
            raise RuntimeError(status["error"])
        return status["result"] if status["state"] == "done" else None

    result = wait_for(finished, 300)
    note_path = f"/api/notes/{result['noteId']}"
    note = request(note_path)
    assert any(segment["words"] for segment in note["segments"])
    assert request(note_path + "/audio", headers={"Range": "bytes=0-3"}) == b"RIFF"
    assert b" --> " in request(note_path + "/export?fmt=srt")
    return note_path


def check_app(executable, version, run_transcription, model_dir, lite=False, device="cpu"):
    with tempfile.TemporaryDirectory(prefix="acha-smoke-") as root:
        home = Path(root)
        name = "AchaLite" if lite else "AchaLocal"
        data = home / name
        if sys.platform == "darwin":
            data = home / "Library" / "Application Support" / name
        env = {
            **os.environ, "HOME": root, "LOCALAPPDATA": root, "HF_HOME": str(home / "hf"),
            "HF_HUB_OFFLINE": "0" if run_transcription and not model_dir else "1",
            "HF_HUB_DISABLE_TELEMETRY": "1",
        }
        glossary = quote("가짜-검증-단어장")
        with launch(executable, home, data, env) as request:
            assert '<title>아차(로컬)</title>' in request("/").decode()
            assert request("/web/app.js")
            state = request("/api/state")
            assert state["version"] == version
            assert Path(state["dataDir"]) == data
            assert bool(state.get("lite")) == lite
            if lite:   # 아차(라이트): 서버로만 받아쓰고 모델 목록이 없다(키가 없으면 받아쓰기는 검사하지 않는다)
                assert state["mode"] == "nvidia" and state["models"] == []
            assert state["settings"]["glossary"] == "자동차부품-기본"
            assert sorted(item["name"] for item in request("/api/glossaries")) == sorted((
                "자동차부품-기본", "자동차부품-가짜예시", "AI수업-가짜예시",
            ))
            assert request("/api/glossary?name=" + quote("자동차부품-기본"))["entries"]
            assert sorted(state["samples"]) == ["가짜-AI수업-강의", "가짜-부품주문-전화"]
            imported = request(f"/api/glossary/import?name={glossary}", "테스트 부품\n가짜 차종\n".encode())
            assert imported["count"] == 2
            assert "테스트 부품" in request(f"/api/glossary/export?name={glossary}").decode("utf-8-sig")
            if not run_transcription:
                return
            request("/api/settings", {"engine": "local", "model": str(model_dir) if model_dir else "small", "device": device})
            if not model_dir:
                request("/api/model/download", {"model": "small"})
            previous = transcribe(request, {"sample": "가짜-부품주문-전화"})
            if device == "mps":
                assert "Apple Metal" in request("/api/state")["engine"]["message"]

        env["HF_HUB_OFFLINE"] = "1"
        with launch(executable, home, data, env) as request:
            assert request(previous)["segments"]
            assert len(request(f"/api/glossary?name={glossary}")["entries"]) == 2
            audio = request(previous + "/audio")
            upload = request("/api/upload?name=" + quote("가짜 주문.wav"), audio)
            assert transcribe(request, {"uploadId": upload["uploadId"]}) != previous


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    parser.add_argument("version")
    parser.add_argument("--transcribe", action="store_true")
    parser.add_argument("--model-dir", type=Path)
    parser.add_argument("--lite", action="store_true", help="아차(라이트) 설치본")
    parser.add_argument("--device", choices=("cpu", "mps"), default="cpu")
    args = parser.parse_args()
    executable = args.executable.resolve()
    if executable.suffix == ".app":
        executable = macos_executable(executable, args.lite)
    check_app(executable, args.version, (args.transcribe or args.model_dir) and not args.lite,
              args.model_dir.resolve() if args.model_dir else None, args.lite, args.device)
    print("Packaged app smoke test passed.")
