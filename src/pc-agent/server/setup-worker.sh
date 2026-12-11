#!/bin/sh
# 데모 서버에 받아쓰기 일꾼(엔비디아)을 설치 · 다시 설치한다. ubuntu 계정에서: sudo sh setup-worker.sh < 엔비디아키
# 엔비디아 키는 표준입력으로만 받는다(화면 · 명령줄 · 기록에 남기지 않음). WORKER_TOKEN · 주소는 app.env 에서 옮긴다.
set -eu
KEY=$(head -c 200 | tr -d '\r\n ')
case "$KEY" in nvapi-*) ;; *) echo "엔비디아 키가 아니다(nvapi- 로 시작해야 함)"; exit 1;; esac
dpkg -s python3.12-venv >/dev/null 2>&1 || apt-get install -y -q python3.12-venv >/dev/null
id callnote-worker >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin callnote-worker
install -d -o callnote-worker -g callnote-worker -m 700 /var/lib/callnote-worker
[ -x /opt/callnote-worker/venv/bin/python ] || python3 -m venv /opt/callnote-worker/venv
/opt/callnote-worker/venv/bin/pip install -q --upgrade "numpy" "nvidia-riva-client>=2.17,<3"
URL=$(grep '^PUBLIC_BASE_URL=' /etc/callnote/app.env | cut -d= -f2-)
TOKEN=$(grep '^WORKER_TOKEN=' /etc/callnote/app.env | cut -d= -f2-)
T=$(mktemp /etc/callnote/.worker.env.XXXXXX)
printf 'SERVER_URL=%s\nWORKER_TOKEN=%s\nNVIDIA_API_KEY=%s\n' "$URL" "$TOKEN" "$KEY" > "$T"
chown root:callnote-worker "$T"; chmod 640 "$T"; mv "$T" /etc/callnote/worker.env
install -m 644 "$(dirname "$0")/callnote-worker.service" /etc/systemd/system/callnote-worker.service
systemctl daemon-reload
systemctl enable --now callnote-worker >/dev/null 2>&1
systemctl restart callnote-worker
sleep 5
systemctl is-active callnote-worker
