#!/usr/bin/env bash
# Apple Silicon Mac에서 아차(로컬) 앱과 DMG를 만든다.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -f build/nvidia.key  # 키 넣은 설치본은 Windows 팀 시험용만 만든다. 남은 키가 섞이지 않게

if [[ "$(uname -s)" != Darwin || "$(uname -m)" != arm64 ]]; then
  echo "macOS Apple Silicon에서 실행하세요." >&2
  exit 1
fi

python=.venv/bin/python
if ! "$python" -c 'import platform; assert platform.machine() == "arm64"'; then
  echo "Apple Silicon용 Python으로 .venv를 만드세요." >&2
  exit 1
fi

"$python" -m unittest discover -s tests
version=$("$python" -c 'from glossary_stt import __version__; print(__version__)')
"$python" -m PyInstaller packaging/glossary-stt.spec --noconfirm --distpath build/dist --workpath build/work
codesign --verify --deep --strict build/dist/AchaLocal.app

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
ditto build/dist/AchaLocal.app "$staging/AchaLocal.app"
ln -s /Applications "$staging/Applications"
mkdir -p build/installer
dmg="build/installer/AchaLocal-${version}-macOS-arm64.dmg"
hdiutil create -volname AchaLocal -srcfolder "$staging" -format UDZO -ov "$dmg"
hdiutil verify "$dmg"
