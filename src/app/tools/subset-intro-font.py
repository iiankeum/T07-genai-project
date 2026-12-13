"""소개 페이지(/intro/)에 쓰는 글자만 남긴 작은 글꼴을 만든다.

전체 글꼴(public/fonts/PretendardJPVariable.woff2)은 5MB 가 넘어 느린 인터넷에서 첫 화면이 늦게 뜬다.
소개 페이지의 글(index.html · intro.js · intro-motion.js)에 나오는 글자와 기본 영문 · 숫자 · 기호만 남겨
public/intro/pretendard-intro.woff2 로 저장한다. 굵기 축은 그대로 둔다.
여기 없는 글자(손님이 입력칸에 친 글 등)는 CSS 에서 전체 글꼴로 넘어가므로 글자가 빠져 보이지는 않는다.

소개 글을 고친 뒤 다시 만든다:
    python -m pip install fonttools brotli
    python tools/subset-intro-font.py
"""
from pathlib import Path

from fontTools import subset

APP = Path(__file__).resolve().parent.parent
SRC = APP / "public" / "fonts" / "PretendardJPVariable.woff2"
OUT = APP / "public" / "intro" / "pretendard-intro.woff2"
TEXT_FILES = [APP / "public" / "intro" / name for name in ("index.html", "intro.js", "intro-motion.js")]

chars = {chr(c) for c in range(0x20, 0x7F)}  # 기본 영문 · 숫자 · 기호
chars |= set("·…—–‘’“”•→←↑↓×✓✕●○◆■□△▲▼▶①②③④⑤「」『』【】、。・ー～！？（）：％＋")
for path in TEXT_FILES:
    chars |= {ch for ch in path.read_text(encoding="utf-8") if ord(ch) > 0x7E and not ch.isspace()}

options = subset.Options()
options.flavor = "woff2"
options.layout_features = ["*"]
options.name_IDs = ["*"]
options.notdef_outline = True
options.drop_tables += ["DSIG"]
font = subset.load_font(str(SRC), options)
subsetter = subset.Subsetter(options)
subsetter.populate(text="".join(sorted(chars)))
subsetter.subset(font)
subset.save_font(font, str(OUT), options)
print(f"{len(chars)}자 · {OUT.stat().st_size / 1024:.0f}KB → {OUT.relative_to(APP)}")
