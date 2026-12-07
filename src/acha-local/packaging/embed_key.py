"""키 넣은 설치본(팀 시험용)을 만들 때만 쓴다: 키 파일을 읽어 섞은 뒤 build/nvidia.key 로 적는다.

    python packaging/embed_key.py <키 파일> build/nvidia.key

키 파일은 `NVIDIA_API_KEY=nvapi-…` 줄이 있는 .env 꼴이거나 키 한 줄이다. 키 값은 화면에 찍지 않는다.
키 파일과 build/ 는 저장소에 넣지 않는다. 이렇게 만든 설치 파일은 팀 안에서만 나눈다.
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from glossary_stt.cloud import pack_key  # noqa: E402

KEY_RE = re.compile(r"nvapi-[A-Za-z0-9_\-]{20,200}")


def read_key(path: Path) -> str:
    text = path.read_text(encoding="utf-8-sig")
    for line in text.splitlines():
        line = line.strip()
        if line.startswith("NVIDIA_API_KEY="):
            line = line.split("=", 1)[1].strip().strip('"').strip("'")
        if KEY_RE.fullmatch(line):
            return line
    raise SystemExit("키 파일에서 nvapi- 로 시작하는 키를 찾지 못했어요.")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    out = Path(sys.argv[2])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(pack_key(read_key(Path(sys.argv[1]))))
    print(f"키를 섞어 {out} 에 적었어요.")
