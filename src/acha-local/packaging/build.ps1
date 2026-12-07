# 아차(로컬) 설치 파일 만들기 — 저장소 뿌리에서:  powershell -ExecutionPolicy Bypass -File packaging\build.ps1
# 키 넣은 설치본(팀 시험용):  ... packaging\build.ps1 -NvidiaKeyFile <키 파일>
#   → build\installer\AchaLocal-Setup-<버전>-teamkey.exe. 받은 사람은 키를 꺼낼 수 있으니 팀 안에서만 나눈다(공개 릴리스 금지).
param([string]$NvidiaKeyFile)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$keyOut = Join-Path $root 'build\nvidia.key'
if (Test-Path $keyOut) { Remove-Item $keyOut }   # 전에 만든 키가 공개 설치본에 섞이지 않게
& .\.venv\Scripts\python.exe -m unittest discover -s tests
if ($LASTEXITCODE -ne 0) { throw '검사 실패' }
if ($NvidiaKeyFile) {
    & .\.venv\Scripts\python.exe packaging\embed_key.py $NvidiaKeyFile $keyOut
    if ($LASTEXITCODE -ne 0) { throw '키 파일을 읽지 못했어요' }
}
& .\.venv\Scripts\pyinstaller.exe packaging\glossary-stt.spec --noconfirm --distpath build\dist --workpath build\work
$pyiExit = $LASTEXITCODE
if (Test-Path $keyOut) { Remove-Item $keyOut }
if ($pyiExit -ne 0) { throw 'PyInstaller 실패' }
$bundledKey = @(Get-ChildItem build\dist -Recurse -Filter nvidia.key)
if (-not $NvidiaKeyFile -and $bundledKey.Count) { throw '키 없는 설치본에 키 파일이 들어갔어요' }
if ($NvidiaKeyFile -and -not $bundledKey.Count) { throw '키 넣은 설치본에 키 파일이 없어요' }
$iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw 'Inno Setup 6 이 없습니다: winget install JRSoftware.InnoSetup' }
if ($NvidiaKeyFile) {
    $version = & .\.venv\Scripts\python.exe -c "from glossary_stt import __version__; print(__version__)"
    & $iscc "/FAchaLocal-Setup-$version-teamkey" packaging\installer.iss
} else {
    & $iscc packaging\installer.iss
}
if ($LASTEXITCODE -ne 0) { throw 'Inno Setup 실패' }
Get-ChildItem build\installer\*.exe | ForEach-Object { '{0}  {1:N1} MB' -f $_.FullName, ($_.Length / 1MB) }
