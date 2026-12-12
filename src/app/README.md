# 아맞다 웹 서버

> AI 초안 · 돌린 사람: 신*림 · Codex · 2026-11-18

Node.js 24 · ES 모듈 · SQLite로 실행한다. 운영 서버는 별도 빌드 없이 저장소에 포함된 정적 파일을 제공한다. 운영 설치와 데이터 백업은 [자가 호스팅 안내](../../docs/self-hosting.md)를 따른다.

## 개발 환경에서 실행

```sh
cd src/app
npm ci
npm run start:demo
```

macOS와 Windows에서 [http://127.0.0.1:5600](http://127.0.0.1:5600)으로 접속한다. `start:demo`는 가짜 샘플과 임시 SQLite를 사용하며, `Ctrl+C`로 종료하면 임시 데이터를 정리한다. 포트가 사용 중이면 `npm run start:demo -- --port 0` 후 터미널에 표시된 주소로 접속한다. 기존 개발용 `start:offline`은 환경 설정을 유지하면서 AI 공급자를 fixture로 지정한다.

PowerShell에서 `npm.ps1` 실행이 차단되면 `npm.cmd`로 같은 명령을 실행한다.

Montage 시안과 같은 포트로 실행하려면 `npm run start:montage`를 사용한다. 5174에서 정적 시안을 띄워 둔 경우 해당 미리보기 터미널에서 `Ctrl+C`로 종료한 뒤 실행한다. [통화 · 주문 화면](http://127.0.0.1:5174/orders.html)에서 바로 시작할 수 있다.

## macOS와 Windows에서 비공개 작업공간 실행

1. `src/app`에 `.env`가 없으면 `.env.example`을 복사해 만든다. `DEMO_MODE=0`과 `HOST=127.0.0.1` 설정으로 내 컴퓨터에서 비공개 작업공간을 연다.
2. 두 OS에서 `npm run start:local`을 실행한다. 기본 주소는 `http://127.0.0.1:5600`이다. 데이터는 기본적으로 `.data`에 저장된다. 가입 인증 링크는 `AUTH_MAIL_MODE=outbox`일 때 데이터 폴더에 저장된다.
3. 실제 AI 정리가 필요하면 Ollama에서 `qwen3:4b`를 준비하고 `AI_PROVIDER=ollama`를 선택한다. 전사는 FFmpeg와 Whisper 일꾼이 필요하다. 같은 작업공간을 연결하는 순서는 [녹음 파일 받아쓰기](../../docs/self-hosting.md#3-녹음-파일-받아쓰기)를 따른다. macOS에서는 Whisper를 CPU로 실행하고, Windows에서는 CPU 또는 NVIDIA GPU를 선택할 수 있다.

macOS의 앱 셸을 사용하려면 [Mac 앱 안내](../../docs/mac-app.md)를 따른다.

## Montage 화면 수정

아차의 앱 메뉴·통화 기록 검색과 필터·주문 폼에 [Wanted Montage](https://montage.wanted.co.kr/docs/foundations)를 사용한다. UI 소스를 수정하면 `npm run build:montage`로 `public/montage/`를 재생성하고 소스와 함께 커밋한다. 운영 서버는 미리 생성된 파일을 사용한다.

## 테스트

```sh
npm test
npm run test:offline
```

업로드·오디오 변환을 시험하려면 `ffmpeg`와 `ffprobe`를 PATH에 둔다. 일반 테스트와 오프라인 테스트는 유료 API 키 없이 실행한다. 오프라인 테스트는 합성 WAV·받아쓰기 일꾼 대역·AI fixture로 업로드부터 카드 저장까지 확인한다. fixture는 미리 준비한 샘플을 재현한다. 모델 품질과 지연 시간은 별도로 측정한다.

### 업무 화면 회귀

Playwright Chromium이 준비된 개발 환경에서 `npm run test:workflow-e2e`를 실행한다. 원문 검색 → 공유 지식 → 녹음·AI 연결 설정 → 다품목 주문의 회귀를 순서대로 실행하며 하나라도 실패하면 멈춘다. 개별 실행은 `test:transcript-e2e`, `test:knowledge-e2e`, `test:settings-e2e`, `test:multiitem-e2e`다.

실제 화면 모듈과 가짜 fixture/mock API만 사용한다. 실제 고객 자료·모델 추론·기기 연결·운영 서버 저장은 검증하지 않는다. GitHub Actions는 결과를 `artifacts/e2e/`의 기능별 폴더에 모아 기존 증거 artifact로 보관한다. 로컬 기본 결과 위치와 변경용 환경변수는 각 테스트 파일 첫 부분에 있다. 원격 CI 실행 여부는 해당 커밋의 실행 결과로 별도 확인한다.

## 서비스 상태 화면

`/status/` 는 로그인 없이 열리고 30초마다 새로 고친다. 서버가 스스로 확인해 모아 둔 결과만 보여 주고, 화면을 열 때마다 바깥을 부르지 않는다. 코드는 `lib/status.mjs` · `public/status/`, 시험은 `test/status.test.mjs` 다.

| 항목 | 확인하는 것 | 간격 |
|---|---|---|
| 아차 사이트 | 공개 주소의 `/healthz` | 1분 |
| 받아쓰기 일꾼 | 마지막 신호가 60초 안인지 | 1분 |
| 엔비디아 받아쓰기 | 일꾼이 소리 없는 1초를 보내 봄 | 10분 |
| 주문 카드 AI | 연결과 키 | 5분 |
| 부품 전문가 | 바깥 서비스가 대답하는지 | 5분 |

서버가 완전히 꺼지면 이 화면도 열리지 않는다. 일꾼 이름 · 바깥 주소 · 오류 원문은 공개하지 않는다.

## 부품 전문가 채팅 모드 (선택)

채팅창의 세 번째 모드 「부품 전문가」는 차대번호로 순정 품번과 도면 위치를 찾아 주는 바깥 상담 서비스에 대화만 넘기고 받는다. 찾는 방법(품번 장부 · 도면 조회 · AI 지시문)은 이 저장소에 없다. 여기에는 연결 코드(`lib/parts-expert.mjs` · `routes/parts-expert.mjs`)와 화면(`public/js/montage-agent-parts.js`)만 있다.

- 서버 환경변수 `PARTS_EXPERT_URL` · `PARTS_EXPERT_KEY` · `PARTS_EXPERT_ACCOUNTS` 가 모두 있을 때만 켜진다. 주소와 열쇠는 서버에만 두고 저장소 · 문서 · 화면에 적지 않는다.
- `PARTS_EXPERT_ACCOUNTS` 에 적은 로그인 계정(이메일 또는 사용자 id, 쉼표로 나눔)에만 단추가 보인다. 다른 계정과 데모 접속에는 `/api/assistant/parts/…` 가 없는 주소(404)다. 계정을 먼저 만든 뒤 그 이메일을 넣는다(직접 가입은 이메일 주인 확인을 하지 않는다).
- 차대번호 · 질문 · 답 · 도면 그림은 DB 와 로그에 남기지 않는다. 통화 화면에서 물으면 그 통화 주문카드의 차종 · 품목만 질문 앞에 붙여 보낸다(거래처 · 전화번호는 보내지 않는다).
- 시험: `node --import ./tools/no-paid-ai.mjs --test test/parts-expert.test.mjs` — 가짜 fetch 를 쓰며 바깥 서비스에 붙지 않는다.

## 주요 경로

| 경로 | 역할 |
|---|---|
| `server.mjs` · `routes/` | HTTP 서버와 API |
| `lib/` | SQLite · 인증 · 오디오 변환 · 일감 · 카드 검증 · AI 호출 |
| `public/` | 웹 화면과 실시간 받아쓰기 |
| `seed/` | 공개 데모 전용 가짜 통화·사전 |
| `tools/` | 개발·운영 보조 도구 |
| `test/` | Node.js 테스트 |

[시스템 구조](../../docs/architecture.md) · [기존 데모 설계](docs/설계.md) · [받아쓰기 일꾼 API](docs/worker-api.md)

## 기존 팀 데모 배포

팀의 `dev` 가지 푸시는 기존 데모 배포를 시작한다. 서버는 `npm ci --omit=dev` 후 `node src/app/server.mjs`로 뜬다. 상태는 `/healthz`와 `/_deploy/status.json`을 확인한다. 팀 데모에 올리는 모든 녹음은 가짜다.
