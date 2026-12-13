"""처음부터 들어 있는 단어장.

- 처음 깔았을 때(단어장이 하나도 없을 때) 예시 단어장을 모두 넣는다.
- 기본 단어장(DEFAULT_GLOSSARIES)은 이미 쓰던 PC 에도 한 번만 넣고, 그 단어장을 기본으로 고른다.
  · 같은 이름의 단어장이 있으면 덮어쓰지 않는다(사람이 고친 것일 수 있다).
  · 한 번 넣은 뒤 사람이 지웠으면 다시 넣지 않는다(settings 의 seededGlossaries 에 적어 둔다).
  · 이미 고른 단어장이 있으면 바꾸지 않는다.
"""
from __future__ import annotations

import shutil
import unicodedata
from pathlib import Path

from .assets import GLOSSARY_FILES

DEFAULT_GLOSSARIES = ("자동차부품-기본",)


def seed(gloss_dir: Path, examples_dir: Path, settings: dict) -> bool:
    """단어장 폴더에 예시 · 기본 단어장을 넣는다. settings 를 바꿨으면 True."""
    gloss_dir.mkdir(parents=True, exist_ok=True)
    if not examples_dir.is_dir():
        return False
    examples = {
        GLOSSARY_FILES.get(path.name, unicodedata.normalize("NFC", path.name)): path
        for path in examples_dir.glob("*.csv")
    }
    if not any(gloss_dir.glob("*.csv")):
        for name, path in examples.items():
            shutil.copy(path, gloss_dir / name)

    seeded = list(settings.get("seededGlossaries") or [])
    changed = False
    for name in DEFAULT_GLOSSARIES:
        src = examples.get(f"{name}.csv")
        if name in seeded or src is None:
            continue
        dst = gloss_dir / f"{name}.csv"
        if not dst.exists():
            shutil.copy(src, dst)
        seeded.append(name)
        changed = True
        if not settings.get("glossary"):
            settings["glossary"] = name
    if changed:
        settings["seededGlossaries"] = seeded
    return changed
