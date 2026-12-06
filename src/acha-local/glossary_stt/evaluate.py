"""단어장이 정말 도움이 되는지 잰다.

같은 녹음을 다섯 가지로 받아써서 정답 글과 비교한다.
- 단어장 없이
- 첫머리 힌트만(initial_prompt) — 흔히 쓰는 방식 · 한 번 듣기
- 30초마다 힌트(hotwords) · 한 번 듣기 — 바로 위와 「힌트 넣는 자리」만 다르다
- 30초마다 힌트 · 두 번 듣기 — 바로 위와 「두 번 듣기」만 다르다(단어장이 힌트 자리를 넘칠 때만 두 번 듣는다)
- 30초마다 힌트 · 두 번 듣기 + 받아쓴 뒤 고치기 — 그래픽카드가 있을 때 이 프로그램의 기본
  (CPU 는 받아쓸 때 한 번만 듣지만, 여기서는 견주려고 두 번 듣기를 따로 켠다. 10분 넘는 녹음은 빼고)

한 줄씩 내려가며 한 가지만 바꾼다. 그래야 차이가 어디서 나왔는지 따로 보인다
(첫머리 힌트와 30초마다 힌트를 비교할 때 두 번 듣기가 섞이지 않게 — 태림 리뷰 · PR #48 · 2026-11-26).

숫자 두 개를 낸다.
- 글자 오류율(CER): 띄어쓰기 · 문장부호를 빼고 글자 단위로 몇 % 틀렸나. 낮을수록 좋다.
- 낱말 맞힘: 정답 글에 나오는 단어장 낱말 중 받아쓴 글에도 그대로 나온 비율. 높을수록 좋다.
"""
from __future__ import annotations

from . import jamo
from .correct import pieces_text
from .engine import Engine
from .glossary import Glossary
from . import pipeline

CONDITIONS = [
    ("none", "단어장 없이", dict(glossary=False, hint_mode="none", two_pass="off", correct=False)),
    ("prompt", "첫머리 힌트만", dict(glossary=True, hint_mode="prompt", two_pass="off", correct=False)),
    ("hotwords1", "30초마다 힌트 · 한 번 듣기", dict(glossary=True, hint_mode="hotwords", two_pass="off", correct=False)),
    ("hotwords", "30초마다 힌트 · 두 번 듣기", dict(glossary=True, hint_mode="hotwords", two_pass="auto", correct=False)),
    ("full", "힌트 + 고치기", dict(glossary=True, hint_mode="hotwords", two_pass="auto", correct=True)),
]


def char_errors(ref: str, hyp: str) -> tuple[int, int]:
    r, h = jamo.squash(ref), jamo.squash(hyp)
    prev = list(range(len(h) + 1))
    for i, rc in enumerate(r, 1):
        cur = [i]
        for j, hc in enumerate(h, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (rc != hc)))
        prev = cur
    return prev[-1], len(r)


def term_hits(glossary: Glossary, ref: str, hyp: str) -> tuple[int, int, list[str]]:
    r, h = jamo.squash(ref), jamo.squash(hyp)
    total = hit = 0
    missed = []
    for e in glossary.entries:
        t = jamo.squash(e.term)
        if not t:
            continue
        n_ref = r.count(t)
        if n_ref:
            n_hyp = min(n_ref, h.count(t))
            total += n_ref
            hit += n_hyp
            if n_hyp < n_ref:
                missed.append(e.term)
    return hit, total, missed


def final_text(result: dict) -> str:
    return " ".join(pieces_text(s["pieces"]) for s in result["segments"])


def compare(engine: Engine, audio, reference: str, glossary: Glossary, context: str = "",
            language: str | None = "ko", progress=None, cancel=None) -> dict:
    rows = []
    cache: dict[tuple, dict] = {}
    # 단어장이 힌트 자리에 다 들어가면 「두 번 듣기」가 켜지지 않으므로 한 번 듣기 결과를 그대로 쓴다
    overflow = bool(pipeline.plan_for(glossary, context, engine).excluded)
    long_on_cpu = engine.device == "cpu" and len(audio) / 16000 > 600
    two_mode = "on" if overflow and not long_on_cpu and engine.device != "cloud" else "off"
    for i, (key, label, opt) in enumerate(CONDITIONS):
        if progress:
            progress(f"{label} 받아쓰는 중", i / len(CONDITIONS))
        two = two_mode if opt["two_pass"] == "auto" else "off"
        # 엔비디아 서버는 힌트를 받지 않아 힌트 방법이 달라도 받아쓴 글이 같다 — 한 번만 보내고 고치기만 다시 한다
        ck = ("cloud", two) if engine.device == "cloud" else (opt["glossary"], opt["hint_mode"], two)
        if ck in cache:
            base = cache[ck]
            # 같은 받아쓰기에 고치기만 다시 적용
            res = _recorrect(base, glossary if opt["correct"] else None)
        else:
            res = pipeline.run(engine, audio, glossary if opt["glossary"] else None, context, language,
                               hint_mode=opt["hint_mode"], correct=opt["correct"], two_pass=two,
                               cancel=cancel)
            cache[ck] = res
        text = final_text(res)
        err, n = char_errors(reference, text)
        hit, total, missed = term_hits(glossary, reference, text)
        rows.append({
            "key": key, "label": label, "cer": round(err / n, 4) if n else None, "charErrors": err, "chars": n,
            "termHit": hit, "termTotal": total, "missed": missed, "text": text,
            "elapsed": res["meta"]["elapsed"], "passes": len(res["passes"]),
        })
    # CPU 는 평소 한 번만 듣는다. 두 번 듣기 줄과 따로, 평소 받아쓰기(한 번 듣기 + 고치기) 줄을 더한다.
    # 받아쓰기는 「30초마다 힌트 · 한 번 듣기」 것을 그대로 쓰고 고치기만 다시 적용한다(추가 시간 없음).
    usual = "full"
    once = cache.get((True, "hotwords", "off"))
    if engine.device == "cpu" and two_mode == "on" and once is not None:
        res = _recorrect(once, glossary)
        text = final_text(res)
        err, n = char_errors(reference, text)
        hit, total, missed = term_hits(glossary, reference, text)
        rows.append({
            "key": "full1", "label": "힌트 + 고치기 · 한 번 듣기(이 PC 평소)", "cer": round(err / n, 4) if n else None,
            "charErrors": err, "chars": n, "termHit": hit, "termTotal": total, "missed": missed, "text": text,
            "elapsed": res["meta"]["elapsed"], "passes": len(res["passes"]),
        })
        usual = "full1"
    if progress:
        progress("끝", 1.0)
    first = next(iter(cache.values()))
    hinted = cache.get((True, "hotwords", two_mode), first)
    return {"rows": rows, "duration": first["meta"]["duration"], "hints": hinted["hints"], "usual": usual}


def _recorrect(res: dict, glossary: Glossary | None) -> dict:
    from .correct import Corrector, to_pieces
    c = Corrector(glossary) if glossary else None
    segs = []
    for s in res["segments"]:
        fixes = c.find(s["raw"]) if c else []
        segs.append({**s, "pieces": to_pieces(s["raw"], fixes)})
    return {**res, "segments": segs}
