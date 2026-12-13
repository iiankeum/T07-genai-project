#!/usr/bin/env bash
# Apple Silicon Mac에서 아차(로컬) 앱과 DMG를 만든다.
set -euo pipefail
cd "$(dirname "$0")/.."

case "${1:-}" in
  "") app=AchaLocal; edition=full ;;
  --lite) app=AchaLite; edition=lite ;;
  *) echo "사용법: bash packaging/build-macos.sh [--lite]" >&2; exit 1 ;;
esac

if [[ -n "${ACHA_CODESIGN_IDENTITY:-}" || -n "${ACHA_NOTARY_PROFILE:-}" ]]; then
  if [[ "${ACHA_CODESIGN_IDENTITY:-}" != 'Developer ID Application: '* || -z "${ACHA_NOTARY_PROFILE:-}" ]]; then
    echo "공증 빌드에는 Developer ID Application 인증서와 notarytool 키체인 프로필이 필요합니다." >&2
    exit 1
  fi
fi

if [[ "$(uname -s)" != Darwin || "$(uname -m)" != arm64 ]]; then
  echo "macOS Apple Silicon에서 실행하세요." >&2
  exit 1
fi

python=.venv/bin/python
if ! "$python" -c 'import platform; assert platform.machine() == "arm64"'; then
  echo "Apple Silicon용 Python으로 .venv를 만드세요." >&2
  exit 1
fi

rm -f build/nvidia.key  # 키가 들어 있는 설치본은 Windows 팀 시험용만 만든다.
"$python" -m unittest discover -s tests
version=$("$python" -c 'from glossary_stt import __version__; print(__version__)')
ACHA_EDITION="$edition" "$python" -m PyInstaller packaging/glossary-stt.spec \
  --noconfirm --distpath build/dist --workpath "build/work-$app"
bundle="build/dist/$app.app"
codesign --verify --deep --strict "$bundle"

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
ditto "$bundle" "$staging/$app.app"
codesign --verify --deep --strict "$staging/$app.app"
ln -s /Applications "$staging/Applications"
mkdir -p build/installer
dmg="build/installer/$app-${version}-macOS-arm64.dmg"
hdiutil create -volname "$app" -srcfolder "$staging" -format UDZO -ov "$dmg"
if [[ -n "${ACHA_NOTARY_PROFILE:-}" ]]; then
  codesign --sign "$ACHA_CODESIGN_IDENTITY" --timestamp "$dmg"
  notary_args=(--keychain-profile "$ACHA_NOTARY_PROFILE")
  if [[ -n "${ACHA_NOTARY_KEYCHAIN:-}" ]]; then
    notary_args+=(--keychain "$ACHA_NOTARY_KEYCHAIN")
  fi
  xcrun notarytool submit "$dmg" "${notary_args[@]}" --wait
  xcrun stapler staple "$dmg"
  xcrun stapler validate "$dmg"
  spctl --assess --type open --context context:primary-signature "$dmg"
fi
hdiutil verify "$dmg"
