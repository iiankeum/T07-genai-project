"""엔진 없이 도는 검사: 자모 비교 · 단어장 읽기 · 힌트 고르기 · 받아쓴 뒤 고치기.

    .venv\\Scripts\\python -m unittest discover -s tests
"""
import shutil
import tempfile
import unittest

import numpy as np
from pathlib import Path

from glossary_stt import defaults, jamo
from glossary_stt.correct import Corrector, apply, to_pieces, pieces_text
from glossary_stt.glossary import Glossary, Entry
from glossary_stt.hints import plan_hints


def g(*rows):
    return Glossary("t", [Entry(term=r[0], aliases=list(r[1:])) for r in rows]).clean()


class Jamo(unittest.TestCase):
    def test_same_is_zero(self):
        self.assertEqual(jamo.distance("임베딩", "임베딩"), 0)

    def test_similar_sound_is_cheap(self):
        # ㄷ/ㅌ 는 비슷한 소리라 절반만 다르다
        self.assertLess(jamo.distance("임베딩", "임베팅"), jamo.distance("임베딩", "임베징"))

    def test_squash(self):
        self.assertEqual(jamo.squash("라지 에다, "), "라지에다")


class Csv(unittest.TestCase):
    def test_roundtrip_korean_headers(self):
        src = Glossary("x", [Entry("라디에이터", ["라지에다", "라지에타"], "냉각", True, 3)])
        back = Glossary.from_csv("x", src.to_csv())
        self.assertEqual(back.entries[0].term, "라디에이터")
        self.assertEqual(back.entries[0].aliases, ["라지에다", "라지에타"])
        self.assertTrue(back.entries[0].pinned)
        self.assertEqual(back.entries[0].hits, 3)

    def test_english_headers_and_dupes(self):
        text = "term,aliases\n펜더,휀다\n펜더,휀더\n\n#메모줄,무시\n"
        back = Glossary.from_csv("x", text)
        self.assertEqual(len(back.entries), 1)
        self.assertEqual(back.entries[0].aliases, ["휀다", "휀더"])

    def test_plain_list(self):
        self.assertEqual([e.term for e in Glossary.from_text_lines("x", "a, b\nc").entries], ["a", "b", "c"])


class Hints(unittest.TestCase):
    def test_budget_and_pinned_first(self):
        gl = Glossary("t", [Entry(f"낱말{i:03d}") for i in range(100)] + [Entry("고정낱말", pinned=True)])
        plan = plan_hints(gl, "회의 녹음입니다.")
        self.assertEqual(plan.included[0], "고정낱말")
        self.assertLessEqual(plan.tokens, plan.budget)
        self.assertTrue(plan.excluded)
        self.assertTrue(plan.hotwords.startswith("회의 녹음입니다."))

    def test_boost_goes_before_hits(self):
        gl = Glossary("t", [Entry("가나다", hits=9), Entry("라마바")])
        plan = plan_hints(gl, boost=["라마바"])
        self.assertEqual(plan.included[:2], ["라마바", "가나다"])


class Correct(unittest.TestCase):
    def test_alias_replaced(self):
        c = Corrector(g(("라디에이터", "라지에다")))
        text = "라지에다 하나 주세요"
        fixes = c.find(text)
        self.assertEqual(apply(text, fixes), "라디에이터 하나 주세요")

    def test_alias_with_spacing_error(self):
        c = Corrector(g(("라디에이터", "라지에다")))
        self.assertEqual(apply("라지 에다요", c.find("라지 에다요")), "라디에이터요")

    def test_spacing_of_term(self):
        c = Corrector(g(("타이밍벨트",)))
        self.assertEqual(apply("타이밍 벨트 교체", c.find("타이밍 벨트 교체")), "타이밍벨트 교체")

    def test_short_alias_needs_particle(self):
        c = Corrector(g(("엔진마운트", "미미")))
        self.assertEqual(apply("미미 두 개요", c.find("미미 두 개요")), "엔진마운트 두 개요")
        self.assertEqual(apply("미미하다", c.find("미미하다")), "미미하다")  # 다른 낱말이면 안 바꾼다

    def test_longer_match_first(self):
        c = Corrector(g(("엔진마운트", "엔진미미", "미미")))
        self.assertEqual(apply("엔진미미를", c.find("엔진미미를")), "엔진마운트를")

    def test_sound_auto_for_long_close_term(self):
        c = Corrector(g(("타이로드엔드",)))
        fixes = c.find("타이로드앤드 하나")
        self.assertEqual(len(fixes), 1)
        self.assertEqual(fixes[0].kind, "sound")
        self.assertTrue(fixes[0].auto)
        self.assertEqual(apply("타이로드앤드 하나", fixes), "타이로드엔드 하나")

    def test_sound_suggestion_not_auto_for_short(self):
        c = Corrector(g(("어텐션",)))
        fixes = c.find("어탠션을 봅시다")
        self.assertEqual([f.after for f in fixes], ["어텐션"])

    def test_unrelated_text_untouched(self):
        c = Corrector(g(("트랜스포머",), ("임베딩",), ("토크나이저",)))
        text = "오늘은 날씨가 좋아서 산책을 했습니다"
        self.assertEqual(c.find(text), [])

    def test_already_correct(self):
        c = Corrector(g(("임베딩", "임배딩")))
        self.assertEqual(c.find("임베딩 차원"), [])

    def test_english_alias_not_inside_word(self):
        c = Corrector(g(("GPT", "gbt")))
        self.assertEqual(apply("gbt를", c.find("gbt를")), "GPT를")
        self.assertEqual(apply("gbts", c.find("gbts")), "gbts")

    def test_merged_after_known_term(self):
        c = Corrector(g(("쏘렌토",), ("라디에이터", "라지에다")))
        self.assertEqual(apply("쏘렌토라지에다 하나", c.find("쏘렌토라지에다 하나")), "쏘렌토 라디에이터 하나")

    def test_pieces(self):
        c = Corrector(g(("라디에이터", "라지에다")))
        text = "앞 라지에다 주세요"
        pieces = to_pieces(text, c.find(text))
        self.assertEqual(pieces_text(pieces), "앞 라디에이터 주세요")
        self.assertEqual("".join(p["t"] for p in pieces), text)


class TestEvaluateConditions(unittest.TestCase):
    """효과 재기는 이웃한 두 줄이 한 가지만 달라야 차이가 어디서 왔는지 안다(태림 리뷰 · PR #48)."""

    def test_neighbors_differ_in_one_thing(self):
        from glossary_stt.evaluate import CONDITIONS
        opts = [o for _, _, o in CONDITIONS]
        for a, b in zip(opts[1:], opts[2:]):   # 단어장 없이 → 첫머리는 단어장 · 힌트가 같이 켜지므로 뺀다
            changed = [k for k in a if a[k] != b[k]]
            self.assertEqual(len(changed), 1, (a, b))

    def test_prompt_and_hotwords_both_single_pass(self):
        from glossary_stt.evaluate import CONDITIONS
        by_key = {k: o for k, _, o in CONDITIONS}
        self.assertEqual(by_key["prompt"]["two_pass"], "off")
        self.assertEqual(by_key["hotwords1"]["two_pass"], "off")


EXAMPLES = Path(__file__).resolve().parents[1] / "glossary_stt" / "examples"


class DefaultGlossary(unittest.TestCase):
    """처음부터 들어 있는 「자동차부품-기본」 단어장(2026-11-30 현장 의견 · #88)."""

    def setUp(self):
        self.gl = Glossary.load(EXAMPLES / "자동차부품-기본.csv")

    def test_loads_and_has_no_customer_names(self):
        self.assertGreaterEqual(len(self.gl.entries), 100)
        self.assertFalse([e.term for e in self.gl.entries if "거래처" in e.note])

    def test_alias_never_another_term(self):
        terms = {jamo.squash(e.term): e.term for e in self.gl.entries}
        owner = {}
        for e in self.gl.entries:
            for a in e.aliases:
                s = jamo.squash(a)
                self.assertNotIn(s, terms, (e.term, a))
                self.assertEqual(owner.setdefault(s, e.term), e.term, a)
                self.assertGreaterEqual(len(s), 2, a)

    def test_field_words_fixed(self):
        text = "쇼바 두 짝이랑 라지에다 하나, 미미도요. 밧데리 하나, 아반대 년식은 18년식이고 앗세이로 주세요."
        self.assertEqual(apply(text, Corrector(self.gl).find(text)),
                         "쇼크업소버 두 짝이랑 라디에이터 하나, 엔진마운트도요. 배터리 하나, 아반떼 연식은 18년식이고 ASSY로 주세요.")

    def test_plain_talk_not_auto_changed(self):
        c = Corrector(self.gl)
        for text in ("그 차이는 미미해서 상관없어요.", "아침에 모닝커피 마시고 출발했어요.", "레이저 프린터로 뽑아 드릴게요.",
                     "브레이크 밟을 때 소리가 나요.", "타이밍이 안 맞아서 못 받았어요.", "보닛 열어 보니까 냉각수가 없더라고요."):
            self.assertEqual(apply(text, c.find(text)), text)


class Seed(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.ex = self.tmp / "examples"
        self.ex.mkdir()
        (self.ex / "자동차부품-기본.csv").write_text("낱말\n펜더\n", encoding="utf-8-sig")
        (self.ex / "가짜예시.csv").write_text("낱말\n임베딩\n", encoding="utf-8-sig")
        self.gd = self.tmp / "glossaries"

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def test_fresh_install_gets_all_and_default_selected(self):
        s = {"glossary": ""}
        self.assertTrue(defaults.seed(self.gd, self.ex, s))
        self.assertEqual(sorted(p.name for p in self.gd.glob("*.csv")), ["가짜예시.csv", "자동차부품-기본.csv"])
        self.assertEqual(s["glossary"], "자동차부품-기본")
        self.assertEqual(s["seededGlossaries"], ["자동차부품-기본"])

    def test_existing_pc_gets_default_but_keeps_choice(self):
        self.gd.mkdir()
        (self.gd / "내 단어장.csv").write_text("낱말\n가나다\n", encoding="utf-8-sig")
        s = {"glossary": "내 단어장"}
        self.assertTrue(defaults.seed(self.gd, self.ex, s))
        self.assertTrue((self.gd / "자동차부품-기본.csv").is_file())
        self.assertFalse((self.gd / "가짜예시.csv").exists())   # 예시는 처음 깔 때만
        self.assertEqual(s["glossary"], "내 단어장")

    def test_never_overwrites_same_name(self):
        self.gd.mkdir()
        mine = self.gd / "자동차부품-기본.csv"
        mine.write_text("낱말\n내가 고친 낱말\n", encoding="utf-8-sig")
        defaults.seed(self.gd, self.ex, {"glossary": ""})
        self.assertIn("내가 고친 낱말", mine.read_text(encoding="utf-8-sig"))

    def test_deleted_default_stays_deleted(self):
        s = {"glossary": ""}
        defaults.seed(self.gd, self.ex, s)
        (self.gd / "자동차부품-기본.csv").unlink()
        s["glossary"] = ""
        self.assertFalse(defaults.seed(self.gd, self.ex, s))
        self.assertFalse((self.gd / "자동차부품-기본.csv").exists())
        self.assertEqual(s["glossary"], "")


class WordTimes(unittest.TestCase):
    """낱말을 누르면 그 자리부터 듣기 — 엔진의 낱말 시각을 받아쓴 글의 글자 자리에 맞춘다(#86)."""

    @staticmethod
    def w(word, start, end):
        from types import SimpleNamespace
        return SimpleNamespace(word=word, start=start, end=end)

    def test_align_words_to_text(self):
        from glossary_stt.engine import align_words
        text = "브레이크 패드 앞쪽 두 세트요."
        words = [self.w(" 브레이크", 12.0, 12.4), self.w(" 패드", 12.41, 12.8), self.w(" 앞쪽", 12.9, 13.2),
                 self.w(" 두", 13.3, 13.4), self.w(" 세트요.", 13.5, 14.0)]
        got = align_words(text, words)
        self.assertEqual([text[a:b] for _, _, a, b in got], ["브레이크", "패드", "앞쪽", "두", "세트요."])
        self.assertEqual(got[1][:2], [12.41, 12.8])

    def test_unmatched_word_skipped_and_repeats_in_order(self):
        from glossary_stt.engine import align_words
        text = "하나 둘 하나"
        got = align_words(text, [self.w(" 하나", 0, 1), self.w(" 없는말", 1, 2), self.w(" 둘", 2, 3), self.w(" 하나", 3, 4)])
        self.assertEqual([(a, b) for _, _, a, b in got], [(0, 2), (3, 4), (5, 7)])

    def test_words_only_on_last_pass(self):
        from unittest import mock
        from types import SimpleNamespace
        from glossary_stt import pipeline
        from glossary_stt.engine import Segment
        calls = []

        def fake(engine, audio, plan, language, hint_mode, progress=None, cancel=None, words=False):
            calls.append(words)
            return [Segment(0.0, 2.0, "라지에다 하나", [[0.0, 0.8, 0, 4], [0.9, 1.5, 5, 7]] if words else [])], \
                {"elapsed": 1.0}
        big = Glossary("t", [Entry(f"낱말{i:03d}") for i in range(80)] + [Entry("라디에이터", ["라지에다"])])
        eng = SimpleNamespace(tokenizer=None, device="cuda")
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            res = pipeline.run(eng, [0.0] * 16000, big, words=True)
        self.assertEqual(calls, [False, True])          # 두 번 들을 때는 마지막에만 낱말 시각
        seg = res["segments"][0]
        self.assertEqual(seg["words"][1], [0.9, 1.5, 5, 7])
        self.assertEqual("".join(p["t"] for p in seg["pieces"]), seg["raw"])   # 화면이 글자 자리를 맞출 수 있다
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            res = pipeline.run(eng, [0.0] * 16000, big)
        self.assertNotIn("words", res["segments"][0])  # 효과 재기 등은 낱말 시각을 받지 않는다


class CpuSinglePass(unittest.TestCase):
    """그래픽카드 없는 PC 는 한 번만 듣고 후보를 1개만 본다(낡은 PC · 2026-12-02 일괄 시험)."""

    BIG = [Entry(f"낱말{i:03d}") for i in range(80)]

    def passes(self, device, **kw):
        from unittest import mock
        from types import SimpleNamespace
        from glossary_stt import pipeline
        calls = []

        def fake(engine, audio, plan, language, hint_mode, progress=None, cancel=None, words=False):
            calls.append(words)
            return [], {"elapsed": 1.0}
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            pipeline.run(SimpleNamespace(tokenizer=None, device=device), [0.0] * 16000, Glossary("t", list(self.BIG)), words=True, **kw)
        return calls

    def test_cpu_once_gpu_twice(self):
        self.assertEqual(self.passes("cpu"), [True])                # 한 번 · 낱말 시각은 그대로 받는다
        self.assertEqual(self.passes("cuda"), [False, True])
        self.assertEqual(self.passes("mps"), [False, True])

    def test_cpu_can_still_be_forced(self):
        self.assertEqual(self.passes("cpu", two_pass="on"), [False, True])

    def test_beam_by_device(self):
        import threading
        from types import SimpleNamespace
        from glossary_stt.engine import transcribe
        seen = []

        class Model:
            def transcribe(self, audio, **kw):
                seen.append(kw["beam_size"])
                return [], SimpleNamespace(duration_after_vad=None, language="ko")
        for device, kw in (("cpu", {}), ("cuda", {}), ("cpu", {"beam_size": 5})):
            transcribe(SimpleNamespace(model=Model(), device=device, lock=threading.Lock(), label=device), [0.0] * 16000, **kw)
        self.assertEqual(seen, [1, 5, 5])

    def test_compare_still_listens_twice_on_cpu(self):
        from unittest import mock
        from types import SimpleNamespace
        from glossary_stt import evaluate, pipeline

        def fake(engine, audio, plan, language, hint_mode, progress=None, cancel=None, words=False):
            return [], {"elapsed": 1.0, "duration": 1.0}
        eng = SimpleNamespace(tokenizer=None, device="cpu", label="cpu")
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            short = evaluate.compare(eng, [0.0] * 16000, "낱말", Glossary("t", list(self.BIG)))
            long = evaluate.compare(eng, [0.0] * (16000 * 601), "낱말", Glossary("t", list(self.BIG)))
        by = {r["key"]: r["passes"] for r in short["rows"]}
        self.assertEqual((by["hotwords1"], by["hotwords"], by["full"], by["full1"]), (1, 2, 2, 1))
        self.assertEqual(short["usual"], "full1")                  # 평소 받아쓰기(한 번 듣기 + 고치기) 줄도 있다
        self.assertEqual({r["passes"] for r in long["rows"]}, {1})   # CPU 로 10분 넘으면 전처럼 한 번만
        self.assertEqual((long["usual"], "full1" in {r["key"] for r in long["rows"]}), ("full", False))
        gpu = SimpleNamespace(tokenizer=None, device="cuda", label="cuda")
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            on_gpu = evaluate.compare(gpu, [0.0] * 16000, "낱말", Glossary("t", list(self.BIG)))
        self.assertEqual((on_gpu["usual"], len(on_gpu["rows"])), ("full", 5))


class TurboInt8(unittest.TestCase):
    """large-v3-turbo 는 int8 변환본을 정한 버전으로만 받는다(2026-12-03 모델 줄이기)."""

    def test_pinned_revision_is_passed(self):
        import sys
        from types import SimpleNamespace
        from unittest import mock
        from glossary_stt import engine
        info = engine.MODELS["large-v3-turbo"]
        self.assertEqual(len(info["revision"]), 40)
        self.assertLess(info["sizeMB"], 1000)
        seen = []

        def fake(repo, **kw):
            seen.append((repo, kw.get("revision")))
            if kw.get("local_files_only"):
                raise FileNotFoundError
            return kw.get("local_dir")
        tmp = tempfile.mkdtemp()
        try:
            with mock.patch.dict(sys.modules, {"huggingface_hub": SimpleNamespace(snapshot_download=fake)}), \
                    mock.patch.object(engine, "models_dir", return_value=Path(tmp)):
                self.assertIsNone(engine.local_model_path("large-v3-turbo"))
                engine.download_model("large-v3-turbo")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        self.assertEqual(seen, [(info["repo"], info["revision"])] * 2)


class RedownloadSmaller(unittest.TestCase):
    """전에 받은 큰 모델이 있으면 옆 폴더에 받고 바꿔 끼운다. 실패하면 쓰던 모델이 남는다."""

    def run_download(self, fail=False):
        import sys
        from types import SimpleNamespace
        from unittest import mock
        from glossary_stt import engine
        tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, tmp, True)
        (tmp / "large-v3-turbo").mkdir()
        (tmp / "large-v3-turbo" / "model.bin").write_bytes(b"old" * 10)

        def fake(repo, **kw):
            if fail:
                raise OSError("끊김")
            d = Path(kw["local_dir"])
            self.assertEqual(d.name, "large-v3-turbo.new")
            (d / "model.bin").write_bytes(b"new")
            return str(d)
        with mock.patch.dict(sys.modules, {"huggingface_hub": SimpleNamespace(snapshot_download=fake)}), \
                mock.patch.object(engine, "models_dir", return_value=tmp):
            if fail:
                with self.assertRaises(OSError):
                    engine.download_model("large-v3-turbo")
            else:
                self.assertEqual(engine.download_model("large-v3-turbo"), str(tmp / "large-v3-turbo"))
        return tmp

    def test_swaps_in_new_file(self):
        tmp = self.run_download()
        self.assertEqual((tmp / "large-v3-turbo" / "model.bin").read_bytes(), b"new")
        self.assertEqual(sorted(p.name for p in tmp.iterdir()), ["large-v3-turbo"])

    def test_keeps_old_on_failure(self):
        tmp = self.run_download(fail=True)
        self.assertEqual((tmp / "large-v3-turbo" / "model.bin").read_bytes(), b"old" * 10)


class NvidiaServer(unittest.TestCase):
    """엔비디아 서버로 받아쓰기(2026-12-07): 무음에서 20초 이하로 잘라 동시에 보내고, 시각 순서로 잇는다."""

    def test_split_merges_under_limit(self):
        from unittest import mock
        from glossary_stt import cloud
        sr = cloud.SAMPLE_RATE
        speech = [{"start": 0, "end": 5 * sr}, {"start": 6 * sr, "end": 12 * sr}, {"start": 13 * sr, "end": 25 * sr},
                  {"start": 26 * sr, "end": 30 * sr}]
        with mock.patch("faster_whisper.vad.get_speech_timestamps", return_value=speech):
            spans = cloud.split(np.zeros(31 * sr, dtype=np.float32))
        self.assertEqual(spans, [(0, 12 * sr), (13 * sr, 30 * sr)])
        self.assertTrue(all((b - a) / sr <= cloud.CHUNK_MAX_S for a, b in spans))

    def test_split_falls_back_to_fixed_windows(self):
        from unittest import mock
        from glossary_stt import cloud
        sr = cloud.SAMPLE_RATE
        with mock.patch("faster_whisper.vad.get_speech_timestamps", return_value=[]):
            spans = cloud.split(np.zeros(45 * sr, dtype=np.float32))
        self.assertEqual(spans, [(0, 20 * sr), (20 * sr, 40 * sr), (40 * sr, 45 * sr)])

    def test_transcribe_keeps_order_and_marks_words(self):
        import time
        from types import SimpleNamespace
        from unittest import mock
        from glossary_stt import cloud, engine, pipeline
        sr = cloud.SAMPLE_RATE
        spans = [(0, 10 * sr), (11 * sr, 20 * sr), (21 * sr, 29 * sr)]   # 10초 · 9초 · 8초

        class Fake:
            def recognize(self, wav, language):
                # 보내는 차례는 스레드마다 달라진다(Mac CI 에서 어긋남) → 토막 길이(초)로 어느 토막인지 안다
                n = (len(wav) - 44) // 2 // sr
                time.sleep(0.03 * (n - 7))          # 앞 토막이 늦게 끝나도 순서는 시각대로
                return {10: "타이로드 핸드 하나요", 9: "", 8: "쏘렌토 라지에다"}[n]
        eng = engine.Engine("whisper-large-v3", "cloud", "", Fake(), "")
        self.assertEqual(eng.label, "whisper-large-v3 (엔비디아 서버)")
        with mock.patch.object(cloud, "split", return_value=spans):
            res = pipeline.run(eng, np.zeros(30 * sr, dtype=np.float32), Glossary("t", [Entry("타이로드엔드")]), words=True)
        self.assertEqual(len(res["passes"]), 1)               # 서버는 힌트를 안 받아 두 번 듣기를 하지 않는다
        self.assertEqual([s["start"] for s in res["segments"]], [0.0, 21.0])
        self.assertEqual(res["meta"]["wordTimes"], "approx")
        first = res["segments"][0]
        self.assertEqual(first["words"][0][:3], [0.0, round(10 * 4 / len("타이로드 핸드 하나요"), 2), 0])
        self.assertIn("타이로드엔드", "".join(p.get("fix", {}).get("after", "") for p in first["pieces"] if p.get("fix")))

    def test_bad_key_message(self):
        from glossary_stt import cloud
        with self.assertRaises(cloud.CloudError):
            cloud.Client("  ")

    def test_compare_sends_once_on_server(self):
        from types import SimpleNamespace
        from unittest import mock
        from glossary_stt import evaluate, pipeline
        calls = []

        def fake(engine, audio, plan, language, hint_mode, progress=None, cancel=None, words=False):
            calls.append(hint_mode)
            return [], {"elapsed": 1.0, "duration": 1.0}
        eng = SimpleNamespace(tokenizer=None, device="cloud", label="whisper-large-v3 (엔비디아 서버)")
        big = Glossary("t", [Entry(f"낱말{i:03d}") for i in range(80)])
        with mock.patch.object(pipeline, "transcribe", side_effect=fake):
            r = evaluate.compare(eng, [0.0] * 16000, "낱말", big)
        self.assertEqual(len(calls), 1)
        self.assertEqual(r["usual"], "full")


class KeywordSearch(unittest.TestCase):
    """찾을 낱말: 그대로 나온 곳과 비슷한 소리로 나온 곳을 후보로 보여 준다(2026-12-07)."""

    TEXT = "여보세요 다운 부품이죠? 아반떼 압쇼바 두작이랑 타이로드 핸드 하나요. 그리고 소렌토라지에다 하나."

    def test_exact_and_similar(self):
        from glossary_stt import search
        got = {kw: [(self.TEXT[h["start"]:h["end"]], h["exact"]) for h in search.find_in_text(self.TEXT, kw)]
               for kw in ("라지에다", "타이로드엔드", "다온부품", "쏘렌토", "브레이크")}
        self.assertEqual(got["라지에다"], [("라지에다", True)])
        self.assertEqual(got["타이로드엔드"], [("타이로드 핸드", False)])
        self.assertEqual(got["다온부품"], [("다운 부품", False)])
        self.assertEqual(got["쏘렌토"], [("소렌토", False)])
        self.assertEqual(got["브레이크"], [])

    def test_short_word_is_strict(self):
        from glossary_stt import search
        self.assertEqual(search.find_in_text("바다에 갔어요", "바퀴"), [])

    def test_find_in_note_gives_time_and_context(self):
        from glossary_stt import search
        seg = {"start": 10.0, "end": 20.0, "raw": self.TEXT, "pieces": [{"t": self.TEXT}],
               "words": [[12.5, 13.0, self.TEXT.index("타이로드"), self.TEXT.index("타이로드") + 4]]}
        hits = search.find({"segments": [seg]}, "타이로드엔드, 라지에다")
        self.assertEqual([h["keyword"] for h in hits], ["타이로드엔드", "라지에다"])
        self.assertEqual(hits[0]["time"], 12.5)                        # 낱말 시각이 있으면 그 시각
        self.assertEqual(hits[0]["match"], "타이로드 핸드")
        self.assertTrue(10.0 < hits[1]["time"] < 20.0)                 # 없으면 문단 안 글자 위치로 어림

    def test_parse(self):
        from glossary_stt import search
        self.assertEqual(search.parse("쇼바,  쇼 바 , 라지에다\n로어암"), ["쇼바", "라지에다", "로어암"])


class ServerKey(unittest.TestCase):
    def test_mask(self):
        import importlib
        server = importlib.import_module("app.server")
        self.assertEqual(server.mask("abcdefghijklmnopqrstuvwxyz"), "abcdef…xyz")
        self.assertEqual(server.mask(""), "")

    def test_bundled_key(self):
        """키 넣은 설치본: 섞은 키를 되살리고, 없거나 깨진 파일은 빈 글."""
        from glossary_stt import cloud
        key = "nvapi-" + "test" * 8
        packed = cloud.pack_key(key)
        self.assertNotIn(b"nvapi", packed)
        self.assertEqual(cloud.unpack_key(packed), key)
        tmp = Path(tempfile.mkdtemp())
        try:
            self.assertEqual(cloud.bundled_key(tmp), "")
            (tmp / cloud.KEY_FILE).write_bytes(packed)
            self.assertEqual(cloud.bundled_key(tmp), key)
            (tmp / cloud.KEY_FILE).write_bytes(b"broken!")
            self.assertEqual(cloud.bundled_key(tmp), "")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_default_engine_is_this_pc(self):
        """고르지 않았으면 이 PC 로 받아쓴다. 엔비디아 서버는 골랐을 때만(실제 통화가 서버로 가지 않게 · PR #140 리뷰)."""
        from unittest import mock
        from app import server
        from glossary_stt import engine as eng
        a = server.App.__new__(server.App)
        with mock.patch.object(eng, "LITE", False):   # 아차(로컬)일 때. 라이트는 늘 서버다
            for settings in ({}, {"engine": ""}, {"engine": "local"}, {"engine": "뭔가"}):
                a.settings = settings
                self.assertEqual(a.mode(), "local", settings)
            a.settings = {"engine": "nvidia"}
            self.assertEqual(a.mode(), "nvidia")
        self.assertIn('{"engine": "local"', Path(server.__file__).read_text(encoding="utf-8"))

    def test_key_order(self):
        """내가 넣은 키 → 환경 변수 → 설치본에 든 키. 설치본 키는 가린 글자도 화면에 내지 않는다."""
        import os
        from unittest import mock
        from app import server
        a = server.App.__new__(server.App)
        a.settings = {"nvidiaKey": ""}
        a.bundled_key = "nvapi-" + "team" * 8
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("NVIDIA_API_KEY", None)
            self.assertEqual(a.nvidia_key_source(), (a.bundled_key, "bundled"))
            self.assertEqual(a.nvidia_state()["key"], "")
            os.environ["NVIDIA_API_KEY"] = "nvapi-" + "envv" * 8
            self.assertEqual(a.nvidia_key_source()[1], "env")
            a.settings["nvidiaKey"] = "nvapi-" + "mine" * 8
            self.assertEqual(a.nvidia_key_source(), (a.settings["nvidiaKey"], "settings"))
            self.assertTrue(a.nvidia_state()["bundled"])


class LiteEdition(unittest.TestCase):
    """아차(라이트): numpy · ffmpeg · faster-whisper 없이 WAV 읽기 · 조용한 곳에서 자르기 · 서버 열기."""

    def test_split_cuts_in_silence(self):
        import math
        from array import array
        from glossary_stt import pcm
        sr = pcm.SAMPLE_RATE
        tone = [int(8000 * math.sin(2 * math.pi * 220 * i / sr)) for i in range(int(2.4 * sr))]
        a = array("h")
        for _ in range(20):                       # 2.4초 소리 + 0.6초 조용함을 20번 = 60초
            a.extend(tone)
            a.extend([0] * int(0.6 * sr))
        spans = pcm.split(a)
        self.assertGreaterEqual(len(spans), 3)
        self.assertTrue(all(e - s <= 20 * sr for s, e in spans))
        period = 3 * sr
        for s, e in spans[:-1]:                   # 소리 한가운데가 아니라 조용한 곳에서 자른다
            self.assertGreaterEqual(e % period, int(2.4 * sr))
        for k in range(20):                       # 소리는 하나도 빠뜨리지 않는다
            self.assertTrue(any(s <= k * period + 100 and k * period + int(2.3 * sr) < e for s, e in spans))

    def test_split_skips_silence_only(self):
        from array import array
        from glossary_stt import pcm
        self.assertEqual(pcm.split(array("h", [0] * (10 * pcm.SAMPLE_RATE))), [])
        self.assertEqual(pcm.split(array("h")), [])

    def test_read_wav(self):
        import io
        import wave
        from array import array
        from glossary_stt import pcm
        a = array("h", [0, 1000, -1000, 32767, -32768] * 100)
        self.assertEqual(pcm.read_wav(io.BytesIO(pcm.to_wav(a))), a)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:           # 스테레오는 모노로 합친다
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(array("h", [100, 300] * 10).tobytes())
        self.assertEqual(list(pcm.read_wav(io.BytesIO(buf.getvalue()))), [200] * 10)
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:           # 8kHz 는 받지 않는다(화면이 16kHz 로 바꿔 넘긴다)
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(8000)
            w.writeframes(b"\0\0" * 10)
        for bad in (buf.getvalue(), b"not a wav"):
            with self.assertRaises(pcm.AudioError):
                pcm.read_wav(io.BytesIO(bad))

    def test_runs_without_heavy_packages(self):
        """numpy · av · faster-whisper · ctranslate2 · onnxruntime 를 막아도 소리 읽기 · 자르기 · 서버가 돈다."""
        import os
        import subprocess
        import sys
        code = """
import sys
for m in ("numpy", "av", "faster_whisper", "ctranslate2", "onnxruntime", "huggingface_hub", "tokenizers"):
    sys.modules[m] = None
from glossary_stt import engine as eng, cloud
assert eng.LITE and eng.APP_NAME == "AchaLite", eng.APP_NAME
a = eng.load_audio("samples/가짜-부품주문-전화/audio.wav")
spans = cloud.split(a)
assert spans and all(e - s <= 20 * 16000 for s, e in spans), spans
assert cloud.to_wav(a[spans[0][0]:spans[0][1]])[:4] == b"RIFF"
from app import server
app = server.App.__new__(server.App)
app.settings = {"engine": "local"}
assert app.mode() == "nvidia"
print(len(spans))
"""
        root = Path(__file__).resolve().parent.parent
        tmp = tempfile.mkdtemp()
        try:
            env = {**os.environ, "ACHA_EDITION": "lite", "LOCALAPPDATA": tmp, "HOME": tmp, "PYTHONIOENCODING": "utf-8"}
            out = subprocess.run([sys.executable, "-c", code], cwd=root, env=env, capture_output=True, text=True,
                                 encoding="utf-8", timeout=120)
            self.assertEqual(out.returncode, 0, out.stderr[-2000:])
            self.assertGreaterEqual(int(out.stdout.strip().splitlines()[-1]), 4)   # 83초 전화 → 토막 4개 넘게
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_transcribe_int16_audio(self):
        """라이트에서 오는 int16 배열도 서버 받아쓰기가 그대로 받는다."""
        import math
        from array import array
        from glossary_stt import cloud, engine, pcm
        sr = pcm.SAMPLE_RATE
        a = array("h")
        for _ in range(3):
            a.extend(int(6000 * math.sin(i / 5)) for i in range(15 * sr))
            a.extend([0] * sr)
        sent = []

        class Fake:
            def recognize(self, wav, language):
                sent.append(len(pcm.read_wav(__import__("io").BytesIO(wav))))
                return "타이로드 하나요"

        segs, meta = cloud.transcribe(engine.Engine("whisper-large-v3", "cloud", "", Fake(), ""), a, words=True)
        self.assertEqual(meta["chunks"], len(sent))
        self.assertTrue(all(n <= 20 * sr for n in sent))
        self.assertEqual(sum(1 for s in segs if s.text == "타이로드 하나요"), len(sent))
        self.assertTrue(segs[0].words)


class BrokenUpload(unittest.TestCase):
    """여러 개를 올릴 때 깨진 파일 하나는 알아듣는 말로 실패하고, 올린 파일은 치운다(#87)."""

    def test_broken_file_message_and_cleanup(self):
        from unittest import mock
        from app import server
        tmp = Path(tempfile.mkdtemp())
        try:
            bad = tmp / "깨진.m4a"
            bad.write_bytes(b"not audio")
            with mock.patch.object(server, "UPLOAD_DIR", tmp), \
                 mock.patch.object(server.eng, "load_audio", side_effect=RuntimeError("Invalid data C:\\경로")):
                with self.assertRaises(ValueError) as cm:
                    server.App._read_audio(bad)
            self.assertIn("녹음 파일을 읽지 못했어요", str(cm.exception))
            self.assertNotIn("경로", str(cm.exception))
            self.assertFalse(bad.exists())
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    def test_unfinished_job_drops_only_upload(self):
        from unittest import mock
        from app import server
        tmp = Path(tempfile.mkdtemp())
        try:
            up, kept = tmp / "a.wav", tmp / "notes-a.wav"
            up.write_bytes(b"x")
            kept.write_bytes(b"x")
            with mock.patch.object(server, "UPLOAD_DIR", tmp):
                server.App._drop_upload({"audio": str(up)})
                server.App._drop_upload({"audio": str(Path(tempfile.gettempdir()) / "다른곳.wav")})
                server.App._drop_upload({})
            self.assertFalse(up.exists())
            self.assertTrue(kept.exists())
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
