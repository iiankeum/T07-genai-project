# Windows 설치 프로그램과 macOS 앱에 같은 Python 코드와 화면을 넣는다.
# NVIDIA DLL은 Windows 앱에서 별도로 받는다.
import os
import sys
from PyInstaller.utils.hooks import collect_data_files, collect_dynamic_libs, collect_submodules

ROOT = os.path.abspath(os.path.join(SPECPATH, ".."))
sys.path.insert(0, ROOT)
from glossary_stt import __version__
from glossary_stt.assets import GLOSSARY_FILES, SAMPLE_DIRS

MAC = sys.platform == "darwin"
# 아차(라이트): 엔비디아 서버로만 받아쓰는 가벼운 버전. 녹음 풀기는 화면(브라우저)이 한다.
LITE = os.environ.get("ACHA_EDITION") == "lite"
NAME = "AchaLite" if LITE else "AchaLocal"
LITE_EXCLUDES = ["faster_whisper", "ctranslate2", "av", "onnxruntime", "numpy", "huggingface_hub", "tokenizers",
                 "hf_xet", "grpc_tools", "tqdm", "aiohttp", "yaml", "requests", "fsspec", "sympy", "mpmath",
                 "flatbuffers", "coloredlogs", "humanfriendly", "websockets"]

datas = [
    (os.path.join(ROOT, "app", "web"), "app/web"),
]
if not MAC:
    # Windows 설치 업데이트가 이전 리소스 위에 덮어쓰므로 기존 경로를 유지한다.
    datas.append((os.path.join(ROOT, "glossary_stt", "examples"), "glossary_stt/examples"))
    for name in SAMPLE_DIRS.values():
        for filename in ("audio.wav", "reference.txt"):
            datas.append((os.path.join(ROOT, "samples", name, filename), f"samples/{name}"))
# 키 넣은 설치본(팀 시험용)만: packaging/build.ps1 -NvidiaKeyFile 가 build/nvidia.key 를 만든다.
# 공개 설치본(CI · 릴리스)은 이 파일이 없어 키 없이 만들어진다.
KEY = os.path.join(ROOT, "build", "nvidia.key")
if os.path.isfile(KEY):
    datas.append((KEY, "."))
if LITE:
    datas.append((os.path.join(ROOT, "packaging", "LITE"), "."))
else:
    datas += collect_data_files("faster_whisper")
    datas += collect_data_files("ctranslate2")
if MAC:
    datas += [(os.path.join(ROOT, filename), ".") for filename in ("LICENSE", "THIRD-PARTY.md")]
binaries = [] if LITE else collect_dynamic_libs("ctranslate2")
hiddenimports = ["app.server", "riva.client"]
if not LITE:
    hiddenimports += collect_submodules("faster_whisper")
excludes = ["nvidia", "tkinter", "matplotlib", "IPython", "edge_tts", "PyInstaller", "PIL", "pytest"]
if LITE:
    excludes += LITE_EXCLUDES

a = Analysis(
    [os.path.join(ROOT, "app", "main.py")],
    pathex=[ROOT],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    excludes=excludes,
    noarchive=False,
)
if MAC:
    # Finder가 설치 중 파일명을 정규화해도 코드 서명 경로가 바뀌지 않게 한다.
    examples = "glossary_stt/examples"
    for filename, name in GLOSSARY_FILES.items():
        a.datas.append((f"{examples}/{filename}", os.path.join(ROOT, examples, name), "DATA"))
    for folder, name in SAMPLE_DIRS.items():
        for filename in ("audio.wav", "reference.txt"):
            a.datas.append((f"samples/{folder}/{filename}", os.path.join(ROOT, "samples", name, filename), "DATA"))

pyz = PYZ(a.pure)
options = {}
if MAC:
    options["target_arch"] = "arm64"
    options["codesign_identity"] = os.environ.get("ACHA_CODESIGN_IDENTITY") or None
elif sys.platform == "win32":
    options["icon"] = os.path.join(ROOT, "packaging", "icon.ico")
    options["version"] = os.path.join(ROOT, "packaging", "version.txt")
    if LITE:   # 같은 버전 정보에서 이름만 바꾼다
        with open(options["version"], encoding="utf-8") as f:
            info = f.read()
        info = info.replace("아차(로컬) — 단어장 끼운 오프라인 받아쓰기", "아차(라이트) — 단어장 끼운 받아쓰기(엔비디아 서버)")
        info = info.replace("아차(로컬)", "아차(라이트)").replace("AchaLocal.exe", "AchaLite.exe")
        options["version"] = os.path.join(ROOT, "build", "version-lite.txt")
        os.makedirs(os.path.dirname(options["version"]), exist_ok=True)
        with open(options["version"], "w", encoding="utf-8") as f:
            f.write(info)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name=NAME, console=False, **options)
coll = COLLECT(exe, a.binaries, a.datas, name=NAME)
if MAC:
    app = BUNDLE(
        coll,
        name=f"{NAME}.app",
        icon=os.path.join(ROOT, "packaging", "icon.ico"),
        bundle_identifier=f"io.github.iiankeum.{NAME.lower()}",
        version=__version__,
        info_plist={
            "CFBundleDisplayName": "아차(라이트)" if LITE else "아차(로컬)",
            "CFBundleVersion": __version__,
            "LSMinimumSystemVersion": "14.0",
            "LSUIElement": True,
        },
    )
