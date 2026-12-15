> AI 초안 · 돌린 사람: 신*림 · Codex · 2026-12-15

# 아차 평가 데모: 실행, 주문 확인, 화면 녹화

**권장 경로는 가짜 자료로 내 컴퓨터에서 실행하는 웹 데모다.** 처음 실행할 때 패키지 설치에 인터넷이 필요하다. 데모 실행에는 계정, API 키, Docker, 모델 설치가 필요 없다. 실제 음성 모델을 평가하려면 아래의 별도 경로를 사용한다.

## 먼저 공개 웹 데모 확인

[공개 웹 데모 바로 열기](https://t07.3-39-67-126.sslip.io/app#/calls) → 예시 통화 「브레이크액 1박스(24통)」 → 전사에서 초반 12통, 마지막 24통 확인 → 왼쪽 **출고 목록**에서 **CSV 내려받기**를 확인한다. 공유 데모에서는 새 녹음을 올리거나 주문 상태를 바꾸지 않는다. 공개 소개 페이지는 설치·대기 신청이 중심이라 위 직접 링크를 사용한다.

2026-12-15 검증 기준: 공개 서버의 배포는 `dev` `1b9b04c`, 기본 브랜치 로컬 데모는 `main` `4285f88`을 확인했다. 공개 브레이크액 건은 녹음 파일이 없어 소리 재생은 불가했다. 출고 CSV는 HTTP 200으로 가짜 확정 주문 3행을 반환했다. 같은 도메인의 상태 페이지는 모니터링 값이며 이 검증에서 새 원격 추론을 실행하지 않았다.

## 1. 내 컴퓨터에서 실행

평가 브랜치나 커밋이 따로 지정됐다면 그 버전을 받는다. 그렇지 않으면 공개 저장소의 기본 브랜치를 사용한다. Node.js **24.x**가 필요하다. 다음은 macOS/Linux 셸 기준이다. Windows는 Git Bash 또는 WSL에서 실행하거나 [설치 안내](설치.md)를 따라 해당 환경에 Node 24를 준비한다.

```sh
git clone https://github.com/iiankeum/T07-genai-project.git
cd T07-genai-project
git rev-parse --short HEAD
node --version
cd src/app
npm ci --omit=dev --ignore-scripts --no-audit --no-fund

demo_data="$(mktemp -d)"
env -i PATH="$PATH" HOME="$HOME" \
  HOST=127.0.0.1 PORT=15600 PUBLIC_BASE_URL=http://127.0.0.1:15600 \
  DATA_DIR="$demo_data" DEMO_MODE=1 AUTH_MAIL_MODE=outbox \
  AI_PROVIDER=fixture ALLOW_PAID_AI=0 node server.mjs
```

서버가 실행 중인 상태에서 별도 터미널로 `curl -fsS http://127.0.0.1:15600/healthz`를 실행하고, [가짜 주문 카드](http://127.0.0.1:15600/#/calls/fx-c51)를 연다. 포트가 사용 중이면 기존 프로세스를 종료하지 말고 `PORT`, `PUBLIC_BASE_URL`, 브라우저·헬스 체크 주소를 함께 바꾼다. 종료는 서버 터미널에서 **Ctrl+C**다. 다시 처음 상태로 볼 때는 새 임시 폴더로 실행한다. 기존 데이터나 `.env`를 덮어쓰지 않는다.

## 2. 한 건을 직접 처리해 본다

| 단계 | 확인할 결과 |
|---|---|
| [샘플 카드 열기](http://127.0.0.1:15600/#/calls/fx-c51) | 화면에 **예시 통화**와 사람 확인 전이라는 안내가 보인다. 팰리세이드 LX2, 앞 브레이크 패드 1세트와 앞 브레이크 디스크 2개가 표시된다. |
| 거래처 옆 **0:02** 또는 품목의 **근거** 누르기 | 전사에서 해당 발화가 강조된다. 이 저장된 샘플에 실제 클립이 없으면 근거 문장만 확인한다. 듣기 버튼이 비활성인 샘플을 음성 재생 성공으로 표시하지 않는다. |
| 사람이 품번 두 칸에 각각 `FAKE-001`, `FAKE-002`를 입력하고 **확인 완료** 누르기 | 두 값은 업무 흐름 테스트용 가짜 품번이다. 카드 확정이 활성화된다. 버튼이 잠겨 있으면 **확정 전 확인**에서 남은 항목을 읽는다. |
| **확인하고 확정** → 왼쪽 **출고 목록** | 방금 확인한 주문과 두 가짜 품번이 표에 나타난다. |
| **CSV 내려받기** | 두 품번이 들어 있는 두 행을 확인한다. 파일을 내려받을 수 없는 평가 환경이면 출고 표의 두 행과 CSV 응답을 별도로 검증하고, 실제 다운로드는 미확인으로 남긴다. |

**정정 사례를 추가로 볼 때:** [브레이크액 샘플](http://127.0.0.1:15600/#/calls/fx-c53)에서 전사의 초반 12통과 나중 24통을 확인한다. 카드에는 최종 수량 24가 남아 있어야 한다. 이 사례는 텍스트 근거와 정정 판단을 보여 주며 음성 인식 시험은 아니다.

## 3. 60~90초 화면 녹화

브라우저의 **로컬 데모 영역만** 녹화한다. Mac에서는 **Shift+Command+5 → 선택 부분 기록**을 사용한다. 평가 도구가 브라우저 녹화를 지원하면 이 탭만 대상으로 한다. 브라우저 탭·계정 이름·터미널·알림·다른 화면은 프레임에서 제외한다. 실제 녹음, 비밀번호 또는 운영 자료가 화면에 나오면 그 파일은 제출하지 않는다.

- **0~15초:** “가짜 주문을 사용하는 로컬 데모”라고 표시하고, 사람이 확정하기 전인 카드를 보여 준다.
- **15~35초:** 근거를 열어 전사와 항목을 대조한다. 이 구간에서 음성 모델을 실행했다고 설명하지 않는다.
- **35~60초:** 빈 품번을 채우고 사람이 확인·확정한다.
- **60~90초:** 출고 목록의 두 품번과 CSV를 보여 준다. 화면 녹화 후 재생해 마지막 표가 읽히는지 확인한다.

이미 있는 [30초 소개 영상](https://t07.3-39-67-126.sslip.io/intro/ahcha-pitch.mp4)은 제품 소개 자료다. 위 순서를 직접 녹화한 검증 영상과 구분한다.

## 4. 검증 수준을 구분한다

| 확인하려는 것 | 실행 방법과 한계 |
|---|---|
| 새 파일이 대기열을 거쳐 카드가 되는지 | `src/app`에서 `npm run test:offline`. 합성 WAV, 모의 전사 일꾼, 고정 AI 응답을 사용한다. 일반 파일을 데모 화면에 올리기만 하면 실시간 전사가 시작되는 것은 아니다. |
| UI 회귀와 좁은 화면 | `src/app`에서 `npm ci`, `npx playwright install chromium`, `npm run test:e2e`. Chromium 실행이 환경 권한으로 막히면 실제 브라우저에서 2단계를 진행하고 자동화 결과는 미확인으로 구분한다. |
| Whisper로 음성을 전사하고 로컬 Ollama로 주문 초안을 만드는지 | [Mac 실행기·모델·연결 안내](mac-app.md)를 따라 로컬 모델과 작업공간을 준비한 뒤 합성음성 한 건을 넣는다. 전사, 사용 모델, 원문의 부품명과 수량을 각각 확인한다. 다운로드·모델 준비는 별도이며 이 검증은 실제 고객 음성의 정확도를 보장하지 않는다. |

## 5. 로컬 LLM 평가 결과

12월 15일 별도 실험에서 이 Mac에 설치된 **Ollama 0.40.16 / qwen3:4b Q4_K_M**으로 가짜 개발 주문 5건과 고정 홀드아웃 10건에 기본·1차·2차 지시를 각각 돌렸다(총 45회). 거래처·차종·품목·수량·방향·납기 여섯 칸을 정답표로 확인했다. 아래는 홀드아웃에서 앱 후처리 이전 모델 출력을 비교한 결과다.

| 지시 | 정답 칸 | 재확인 질문 정밀도 | 질문 재현율 | 불필요한 질문 |
|---|---:|---:|---:|---:|
| 운영 기본 | 47/60 (78.3%) | 100% | 50.0% | 0 |
| 개선 1차 | 53/60 (88.3%) | 75.0% | 50.0% | 1 |
| 개선 2차 | 59/60 (98.3%) | 50.0% | 66.7% | 4 |

2차에서도 오른쪽으로 정정한 주문을 왼쪽으로 기록한 사례가 있었다. **운영 지시는 바꾸지 않았다.** 수치는 합성 10건의 결과로, 실제 정확도나 담당자 시간 절감을 말하지 않는다. 스키마 강제 없는 별도 PixelBench 모델 비교는 실행 조건이 달라 표에 섞지 않았다. [평가 기준·모델·채점·재현 명령](https://github.com/iiankeum/T07-genai-project/blob/3a0117b68ca710f7298a82916215408d724d0ce4/work/03-%EA%B0%9C%EB%B0%9C-%ED%83%9C%EB%A6%BC/%EC%82%B0%EC%B6%9C%EB%AC%BC/2026-12-15-%EC%84%A0%ED%83%9D%ED%98%95-%EC%9E%AC%ED%99%95/%ED%8F%89%EA%B0%80.md)에서 원기록을 볼 수 있다.

이번 Mac 웹 재현에서는 별도로 실제 Whisper가 82.6초 가짜 통화에서 전사 16구간을 만들었다. 앱 요청의 Ollama 모델 조회는 성공했지만 Metal 초기화에서 실패해 새 주문 카드 생성은 확인하지 못했다. 이전 45회 프롬프트 실험, 이번 장치의 실전사, 고정 응답 웹 데모는 다른 검증이다.

### 평가 에이전트에 붙여넣을 요청

> 이 저장소의 아차를 평가해 줘. 위 1~2단계를 공개 브랜치와 새 로컬 임시 공간에서 가짜 자료만 사용해 실행하고, 커밋·헬스 체크·각 단계 결과를 적어 줘. 가짜 주문의 근거를 열고 검토하기 전과 후의 상태, 새로 고친 두 품번, 출고 목록 및 CSV 행을 확인해 줘. 화면 녹화가 가능하면 3단계 순서로 이 탭만 저장하고, 불가능하면 녹화하지 않았다고 표시해 줘. 고정 응답, 실제 Whisper/Ollama 실행, 기존 영상은 구분해 줘. 사용자 계정, 유료 API, 실제 고객 데이터, 운영 서버 변경은 사용하지 마. 장점 한 가지와 실제로 막힌 단계, 예상과 실제 결과, 개선 과제를 남겨 줘.

## English: reproduce and record the evaluator demo

[Open the public sample workspace](https://t07.3-39-67-126.sslip.io/app#/calls) for a read-only review of the corrected quantity and shipping export. Use the **local synthetic-data demo** in sections 1 and 2 for edits and confirmation. Record the commit and the result of `/healthz`. Open [the sample order](http://127.0.0.1:15600/#/calls/fx-c51), inspect a transcript citation, fill the two missing part numbers with `FAKE-001` and `FAKE-002`, resolve the review item, and confirm as the human operator. Open **Shipping (출고 목록)** and verify the two rows in **Download CSV (CSV 내려받기)**. The optional [quantity correction case](http://127.0.0.1:15600/#/calls/fx-c53) shows 12 in the opening transcript and a correction to 24.

Record only the browser demo in a 60–90 second clip: draft and evidence, human review and confirmation, then the exported rows. On macOS, use **Shift+Command+5 → Record Selected Portion**. Do not capture accounts, notifications, terminal secrets, or real calls. State whether you recorded the clip or only checked the screen.

**Separate local LLM benchmark:** qwen3:4b completed 45 calls across synthetic development and holdout sets. On ten holdout calls, revisions improved field matches from 47/60 to 53/60 and 59/60, but revision 2 produced four unnecessary questions and missed a left/right correction. The production prompt was retained. [Methods and reproducible results](https://github.com/iiankeum/T07-genai-project/blob/3a0117b68ca710f7298a82916215408d724d0ce4/work/03-%EA%B0%9C%EB%B0%9C-%ED%83%9C%EB%A6%BC/%EC%82%B0%EC%B6%9C%EB%AC%BC/2026-12-15-%EC%84%A0%ED%83%9D%ED%98%95-%EC%9E%AC%ED%99%95/%ED%8F%89%EA%B0%80.md).

This path uses fixtures, not speech recognition. `npm run test:offline` exercises upload and queue processing with a simulated worker. To separately evaluate real transcription and extraction, use the [prepared Mac and local model instructions](mac-app.md) with synthetic audio and report the exact runtime. Do not claim that an unavailable test passed.
