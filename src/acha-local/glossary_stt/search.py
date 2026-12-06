"""받아쓴 글에서 찾을 낱말의 후보를 찾는다(2026-12-07).

- 정확: 띄어쓰기 · 문장부호를 빼고 같은 글자가 있는 곳(「라지 에다」도 「라지에다」로 찾는다).
- 비슷: 자모로 풀어 소리가 비슷한 곳(「타이로드앤드」 → 「타이로드엔드」). 받아쓰기가 낱말을 다르게 적었을 때를 잡는다.
- 시각: 낱말 시각이 있으면 그 낱말 시작, 없으면 문단 안 글자 위치로 어림한다.
"""
from __future__ import annotations

from . import jamo
from .correct import _Squashed, pieces_text

SNIPPET = 28


def parse(keywords) -> list[str]:
    """「쇼바, 라지에다  로어암」처럼 쉼표 · 줄바꿈으로 나눈 글이나 목록을 받는다. 같은 낱말은 한 번만."""
    if isinstance(keywords, str):
        keywords = keywords.replace("\n", ",").split(",")
    out, seen = [], set()
    for k in keywords or []:
        k = str(k).strip()
        if k and jamo.squash(k) and jamo.squash(k) not in seen:
            seen.add(jamo.squash(k))
            out.append(k[:40])
    return out[:30]


def _limit(n: int) -> float:
    """짧은 낱말일수록 엄하게 본다(두 글자 낱말이 아무 데나 걸리지 않게)."""
    return 0.0 if n <= 1 else 0.12 if n == 2 else 0.2 if n == 3 else 0.26


def _time_at(seg: dict, pos: int, text_len: int) -> float:
    for w in seg.get("words") or []:
        if len(w) >= 4 and w[2] <= pos < max(w[3], w[2] + 1):
            return float(w[0])
    s, e = float(seg.get("start", 0)), float(seg.get("end", seg.get("start", 0)))
    return round(s + (e - s) * (pos / text_len if text_len else 0), 2)


def find_in_text(text: str, keyword: str) -> list[dict]:
    """글 하나에서 낱말 하나의 후보: [{start, end, exact, score}] (글자 자리는 text 안)."""
    kw = jamo.squash(keyword)
    if not kw or not text.strip():
        return []
    sq = _Squashed(text)
    hits: list[dict] = []
    taken = [False] * len(sq.s)
    i = sq.s.find(kw)
    while i >= 0:
        a, b = sq.span(i, len(kw))
        hits.append({"start": a, "end": b, "exact": True, "score": 0.0})
        for k in range(i, i + len(kw)):
            taken[k] = True
        i = sq.s.find(kw, i + len(kw))
    lim = _limit(len(kw))
    if lim <= 0:
        return hits
    kw_syms = jamo.to_symbols(kw)
    cands = []
    for w in {len(kw) - 1, len(kw), len(kw) + 1}:
        if w < 2:
            continue
        for k in range(0, len(sq.s) - w + 1):
            if any(taken[k:k + w]):
                continue
            d = jamo.similarity_distance(jamo.to_symbols(sq.s[k:k + w]), kw_syms)
            if d <= lim:
                cands.append((d, k, w))
    cands.sort()
    for d, k, w in cands:      # 가장 비슷한 것부터, 겹치는 것은 빼고
        if any(taken[k:k + w]):
            continue
        for x in range(k, k + w):
            taken[x] = True
        a, b = sq.span(k, w)
        hits.append({"start": a, "end": b, "exact": False, "score": round(d, 3)})
    hits.sort(key=lambda h: h["start"])
    return hits


def find(note: dict, keywords) -> list[dict]:
    """기록 하나(segments)에서 찾을 낱말의 후보들. 고친 뒤 글(pieces)에서 찾는다."""
    out = []
    kws = parse(keywords)
    for si, seg in enumerate(note.get("segments") or []):
        text = seg.get("edited") or (pieces_text(seg["pieces"]) if seg.get("pieces") else seg.get("raw", ""))
        # 낱말 시각의 글자 자리는 raw 기준이라, 고친 글과 길이가 다르면 문단 안 비율로 어림한다
        same = text == seg.get("raw", text)
        for kw in kws:
            for h in find_in_text(text, kw):
                a, b = h["start"], h["end"]
                t = _time_at(seg if same else {**seg, "words": []}, a, len(text))
                lo, hi = max(0, a - SNIPPET), min(len(text), b + SNIPPET)
                out.append({"keyword": kw, "seg": si, "time": t, "exact": h["exact"], "score": h["score"],
                            "before": ("…" if lo > 0 else "") + text[lo:a], "match": text[a:b],
                            "after": text[b:hi] + ("…" if hi < len(text) else "")})
    out.sort(key=lambda x: (kws.index(x["keyword"]), x["time"]))
    return out
