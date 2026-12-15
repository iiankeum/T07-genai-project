<div align="center">

<img src="work/02-마케팅-강현/asset/brand/acha-logo-original.jpg" width="120" alt="아차 로고">

# 아차

### 전화 주문을 글로, 주문 카드로

자동차 부품 대리점이 전화로 받은 주문을 받아 적다가 빠뜨리거나 다시 묻는 일을 줄이는 AI.<br>
통화를 글로 받아 적고 거래처 · 차종 · 부품 · 수량을 주문 카드로 정리해요. 헷갈리는 칸은 그 말을 한 녹음 부분을 바로 들려줘요.

<a href="https://t07.3-39-67-126.sslip.io/intro/"><img src="https://img.shields.io/badge/%EC%95%84%EC%B0%A8%20%EC%86%8C%EA%B0%9C%20%ED%8E%98%EC%9D%B4%EC%A7%80%20%EC%97%B4%EA%B8%B0-%E2%86%92-2563eb?style=for-the-badge" height="44" alt="아차 소개 페이지 열기 →"></a>

<a href="https://t07.3-39-67-126.sslip.io/intro/ahcha-pitch.mp4"><img src="docs/img/acha-pitch-poster.jpg" width="720" alt="아차 30초 소개 영상 — 누르면 영상이 열려요"></a>

▶ 그림을 누르면 **30초 소개 영상**이 열려요.

</div>

AI 가 만든 카드는 **초안**이다. 주문을 확정하고 출고하는 것은 언제나 사람이다.

| 바로 보기 | |
|---|---|
| 🌐 소개 페이지 | [t07.3-39-67-126.sslip.io/intro](https://t07.3-39-67-126.sslip.io/intro/) — 스크롤하면 통화 소리가 주문서로 바뀐다 · 30초 영상 |
| 🧪 가짜 통화로 눌러 보기 | [t07.3-39-67-126.sslip.io/app](https://t07.3-39-67-126.sslip.io/app#/calls) — 가입 없이 열린다 · 거래처 · 번호 · 통화는 모두 지어낸 것 |
| 🟢 지금 되는지 보기 | [서비스 상태](https://t07.3-39-67-126.sslip.io/status/) — 사이트 · 받아쓰기 · 주문 카드 AI · 부품 전문가의 지금 상태와 최근 24시간 |
| 🪟 받아쓰기 프로그램 | [아차(로컬) v0.2.1 내려받기](https://github.com/iiankeum/T07-genai-project/releases/tag/acha-local-v0.2.1) — 인터넷 없이 PC 안에서 받아쓰고 내 단어장으로 고친다 · Windows 10 · 11(71MB) · Apple Silicon Mac(84MB) · [쓰는 법](src/acha-local/README.md) |
| ▶️ 유튜브 쇼츠 | [아차 유튜브 채널](https://www.youtube.com/channel/UC6lKoeTzdm6-jWyx6q_dnfA) |
| 📷 인스타그램 | [@acha_lab_](https://www.instagram.com/acha_lab_/) |
| 💻 내 컴퓨터 · 팀 서버에서 켜기 | [설치 안내](docs/설치.md) — Node.js 24 만 있으면 키 없이 1분 |
| 🗺️ 남은 일정 · 할 일 | [마일스톤](https://github.com/iiankeum/T07-genai-project/milestones) |

> 인간-인공지능협업제품서비스설계 · T07 생성형 AI 팀 프로젝트 · [MIT 라이선스](LICENSE)


## 평가 에이전트용: 직접 실행하고 녹화하기

**[공개 웹 데모 바로 열기](https://t07.3-39-67-126.sslip.io/app#/calls)** · **[로컬 실행·녹화 가이드](docs/evaluator-demo.md)** 에 가짜 자료로 서버를 켜는 명령, 주문 검토 → 확정 → CSV 검증, 60~90초 녹화 순서가 있다. 계정이나 API 키 없이 재현할 수 있다. 고정 응답 데모와 실제 Whisper·Ollama 테스트는 구분한다.

**로컬 LLM 평가:** 가짜 주문 10건에서 기본 지시 47/60칸, 1차 53/60칸, 2차 59/60칸이 맞았다. 2차는 불필요한 질문 4건과 좌우 정정 오류 1건이 남아 운영 지시는 바꾸지 않았다. [평가 설계와 검증 범위](docs/evaluator-demo.md#5-로컬-llm-평가-결과)

### 공식 유튜브 쇼츠

[![아차 랩 공식 쇼츠: “라이트 하나요”라고 전화가 오면](https://i.ytimg.com/vi/udH2reDKNck/hqdefault.jpg)](https://www.youtube.com/shorts/udH2reDKNck)

[“라이트 하나요”: 전구인지 램프인지 다시 묻는 상황 보기](https://www.youtube.com/shorts/udH2reDKNck) · [공식 채널의 쇼츠 더 보기](https://www.youtube.com/channel/UC6lKoeTzdm6-jWyx6q_dnfA/shorts)

부품 이름이 불명확한 주문 상황을 담은 홍보 영상이다. 위 실행 가이드의 실제 데모와는 구분한다.

## 누구를 위한 것인가요

**유선전화로 주문을 받는 자동차 부품 대리점의 주문 담당자.** 통화하면서 품번을 찾고 전산에 넣느라 메모할 손이 없고, 나중에 「두 개라고 했다 / 안 했다」를 확인하려면 녹음을 처음부터 다시 들어야 한다.

- 받아쓰기 · 요약은 휴대폰과 통신사 앱이 이미 잘한다. 아차는 **가게 전화 녹음**을 받아 적고, 헷갈리는 낱말은 그 녹음 부분을 바로 들려준다. 웹 아차는 받아쓴 글로 주문 카드 초안을 만들어 **차종 · 부품 · 수량**을 채운다. 아차(로컬)은 받아쓰기 · 단어장까지이고, 세 가지만 뽑아 보여 주는 화면은 아직 만드는 중이다([고객 분석](docs/고객-분석.md)).
- 손님 통화가 밖으로 나가는 것이 걸리는 가게는 **아차(로컬)** 로 PC 안에서만 받아쓴다. 그래픽 카드가 없어도 된다.
- 실제 대리점 통화 200건과 현업자 12명으로 확인했다.

타깃을 어떻게 좁혔는지 · 대표 사용자 · 다른 서비스와의 차이는 **[고객 분석 한 장](docs/고객-분석.md)** 에 있다.

## 결과 한눈에

> 2026-12-12 기준(홍보 숫자는 12/8) · 숫자마다 근거 기록을 달았다. 실제 통화 내용 · 거래처 이름은 공개 저장소라서 숫자로만 적는다.

| | 결과 | 근거 |
|---|---|---|
| 🧩 만든 것 | **웹 아차** — 통화 → 받아쓴 글 · 할 일 → 사람 확인까지 도는 웹 · 데모 서버(v1.6 뒤 12/2 ~ 12/7 회원가입 · Google 로그인 · 30초 영상 소개 페이지 → 12/10 ~ 12/12 부품 전문가 연결 · 그래픽카드 PC 없이 받아쓰기 · 상태 페이지 · 새 화면)<br>**부품 전문가**(채팅창) — 차대번호 17자리와 부품 이름으로 그 차에 맞는 순정 품번과 도면 위치를 찾는다. 시연계정 하나에만 켜 두었고, 찾는 방법은 비공개다([정리](work/00-총괄-한결/자료/부품전문가-연결.md))<br>**아차(로컬) v0.2.0** — 인터넷 없이 PC 안에서 받아쓰고 단어장으로 낱말을 바로잡는 Windows 프로그램. 그 뒤 `main` 에 낡은 PC 용 설정 · 814MB 모델 · 아차(라이트)를 더했다(12/8 설치 파일 [v0.2.1](https://github.com/iiankeum/T07-genai-project/releases/tag/acha-local-v0.2.1) — Windows · Mac) | [개발 일지](work/03-개발-태림/LOG.md) · [아차(로컬)](src/acha-local/README.md) |
| 🧮 주문 카드 AI 고르기(가짜 통화 20건 · 12/12) | 정답이 있는 180칸 가운데 **165 · 168칸**을 맞힌 모델(nemotron-3-ultra-550b · 가운데 시간 7.5초)을 기본으로, 159칸 · 3초인 모델을 예비로 골랐다. 실제 통화로 잰 숫자는 아니다 | [PR #160](https://github.com/iiankeum/T07-genai-project/pull/160) |
| 📞 실제 대리점 통화 200건(11/23 ~ 11/24) | 받아쓰기 200건 모두 성공(실패 0 · 14.5분)<br>주문 카드는 작은 모델(qwen3:4b) 192건 · 큰 모델(qwen3:14b) 196건. 작은 모델은 프롬프트 예시의 거래처 이름을 125건 베꼈고, 큰 모델은 1건으로 줄었지만 2.7배 느렸다 | [실제 녹음 시험](work/00-총괄-한결/실제녹음-시험/README.md) |
| 🔤 단어장 효과(가짜 녹음) | 글자 오류율 9.4%(단어장 없이) → 5.1%(가짜예시 단어장) · 6.1%(기본 자동차 단어장) | [아차(로컬) 안내](src/acha-local/README.md) |
| 🏪 현장 시험(11/30) | 자동차 부품 현업자 12명이 써 봄 → 의견 3가지 → 이슈 [#86](https://github.com/iiankeum/T07-genai-project/issues/86) · [#87](https://github.com/iiankeum/T07-genai-project/issues/87) · [#88](https://github.com/iiankeum/T07-genai-project/issues/88) → 같은 날 고쳐 v0.2.0 | [현장 시험 결과](work/00-총괄-한결/현장-시험/2026-11-30.md) |
| 📣 홍보(11/16 ~ 12/7) | 게시 기록 42개 · 유튜브 최근 7일 조회수 6.2천 · 구독자 10 · 인스타(11/25 정지 뒤 새 계정) 최근 7일 조회 1,646 · 팔로워 0 · 스레드 · X 계정 추가 · **무료 체험 신청은 12/2 회의 때까지 0건** | [홍보 기록](docs/promotion/README.md) · [지표](docs/promotion/지표-일별.md) |
| 🗂️ 과정 기록 | 주간 회의 5번 · 제품 피드백 회의 1번 · 이슈 28개 · PR 138개 · 커밋 551개(`main` · `dev` 합쳐 · 합치기 빼고) · 역할별 작업 기록 4개 | [회의록](docs/meetings/) · [이슈](https://github.com/iiankeum/T07-genai-project/issues?q=is%3Aissue) · [날짜별 기록](work/00-총괄-한결/날짜별/README.md) |

**아직 아닌 것** — 실제 통화로 만든 카드가 맞는지 사람이 녹음을 들으며 확인한 숫자는 아직 없다([#61](https://github.com/iiankeum/T07-genai-project/issues/61)). 고친 버전을 대리점에서 다시 확인하지 못했다([#60](https://github.com/iiankeum/T07-genai-project/issues/60)). 무료 체험 신청은 12/2 회의 때까지 0건이었다. 12/2 회의에서 핵심인 받아쓰기에 집중하고 주문 카드 대신 차량 · 부품 · 개수만 뽑기로 정했다([12/2 회의록](docs/meetings/2026-12-02.md)).

## 무엇을 하나요

| 오늘 브리핑 — 지금 처리할 주문 · 다시 전화할 곳 | 통화 상세 — 주문서 초안과 근거 녹음 위치 |
|---|---|
| ![오늘 브리핑 화면(가짜 데이터)](docs/img/acha-today-fake-data.png) | ![통화 상세 · 주문서 화면(가짜 데이터)](docs/img/acha-call-fake-data.png) |
| **소개 페이지** — 통화 소리가 주문서로 바뀐다 | **서비스 상태** — 지금 되는지 누구나 본다 |
| ![소개 페이지 첫 화면 이야기의 끝, 주문서](docs/img/acha-intro-order.png) | ![서비스 상태 화면](docs/img/acha-status.png) |

화면은 2026-12-12 데모 서버에서 찍었다. 화면 속 거래처 · 번호 · 통화는 모두 **가짜 데이터**다.

1. **녹음이 들어오면** 통화를 글로 옮긴다. 데모 서버는 엔비디아 API(whisper-large-v3)로, 직접 설치하면 가게 PC 의 받아쓰기 프로그램으로 한다.
2. **AI 가 주문서 초안을 쓴다.** 거래처 · 차종 · 부품 · 수량 · 출고 요청을 채우고, 칸마다 그 말이 나온 녹음 위치(예: `0:09 ↗`)를 붙인다.
3. **사람이 확인한다.** 헷갈리는 칸은 근거 녹음을 바로 들어 보고 고친다. 거래처에 다시 물어볼 것은 「다시 전화할 곳」으로 모인다.
4. **사람이 확정하면** 출고 목록으로 넘어간다. CSV · 인쇄로 내보낸다.
5. **오늘 브리핑 · Ask 아차** — 하루치 통화에서 먼저 할 일을 정리하고, 통화와 승인된 지식을 근거로 질문에 답한다.
6. **부품 전문가**(시연계정만) — 채팅창에 차대번호와 부품 이름을 넣으면 순정 품번과 도면 위치를 찾는다. 「앞인가요, 뒤인가요」처럼 되물을 때는 큰 질문 카드에서 고른다([정리](work/00-총괄-한결/자료/부품전문가-연결.md)).

### 사람과 AI 가 나눠 하는 일

| 단계 | 생성형 AI 가 하는 일 | 사람이 하는 일 |
|---|---|---|
| 받아쓰기 | Whisper 가 통화를 글로 옮긴다(가게 PC · Mac 안에서, 데모 서버는 엔비디아 API 로) | 녹음을 올린다 · 전송에 동의한다 |
| 주문서 초안 | 언어 모델(데모 서버는 엔비디아 API 의 nemotron · 직접 설치하면 Ollama 의 qwen3 또는 Claude)이 칸을 채우고 근거 위치를 단다 | 근거를 듣고 고친다 |
| 확정 · 출고 | 확정하지 않는다 | 주문을 확정하고 출고한다 |
| 품번 찾기(부품 전문가) | 차대번호로 차 한 대를 정하고 품번 후보와 도면 위치를 보여 준다 | 차대번호를 넣고 · 되묻는 것에 답하고 · 맞는지 확인한다 |
| 질문 · 브리핑 | 통화 · 승인된 지식을 근거로 답하고 할 일을 정리한다 | 지식을 승인하고 판단한다 |

## 누가 무엇을 했나

팀원 4명이 역할을 나눴다. 킥오프 밤(11/11)에는 배\*결이 역할마다 AI 작업방을 열어 기획서 · 조사 · 데모 사이트의 첫 초안을 만들었고, 그 뒤로는 담당자가 이어받았다. 누가 돌린 것인지는 문서 머리와 작업 기록의 「돌린 사람」으로 나뉜다.

| 팀원 | 역할 | 한 일 | 기록 |
|---|---|---|---|
| 금\*현 ([iiankeum](https://github.com/iiankeum)) | 마케팅 | 저장소와 기본 틀을 만듦 · 아이디어 1 · 2번 · 로고와 브랜드 묶음 · 공감 카드뉴스 · 카툰 · 「아차 모먼트」 · 부품 이름 퀴즈 쇼츠를 만들어 인스타 · 유튜브에 올림(게시 기록 28개) · 지표를 매일 기록 · 인스타 정지 뒤 새 계정 | [마케팅 작업 기록](work/02-마케팅-강현/LOG.md) · [홍보 기록](docs/promotion/README.md) |
| 김\*희 ([kamnamhee](https://github.com/kamnamhee)) | 기획 → 리뷰 · 스레드(12/2 ~) | 아이디어 3 · 4번 · 킥오프 프로토타입 2개(11/11 · [7번 전화 주문 받아쓰기](https://github.com/iiankeum/T07-genai-project/tree/feat/phone-order-prototype-kamnamhee/src/prototypes/kamnamhee/phone-order-transcriber) · [4번 단체 식사 예약](https://github.com/iiankeum/T07-genai-project/tree/feat/group-dining-prototype-kamnamhee/src/prototypes/kamnamhee/group-dining-helper) — 가지에만 있음, 7번은 기능 목록 v0 에 반영) · 기획서 v1.4 ~ v1.7 — SW 개발기획서 · 개발 요청서 · 정보 구조도 · 통합기획서(11/17), 이름 「아차」와 앱 아이콘을 넣은 v1.7(11/24) · [PR #47 리뷰](https://github.com/iiankeum/T07-genai-project/pull/47)(11/26) 「확인 필요 표시 없이 틀린 카드도 세자」 → [5장 찾음](src/prototypes/dmms0830-lang/call-order-card/results/표시없이-틀린-카드-2026-11-27.md) · [#72](https://github.com/iiankeum/T07-genai-project/issues/72) 지우는 순서 확인(12/2) · **12/2 회의 뒤 리뷰 · 스레드** — Claude 로 PR 리뷰 댓글 26개 · 홍보 지표 댓글 7개(12/4 ~ 12/11 · 코드 PR 은 테스트를 돌려 본 뒤 씀 · [#140](https://github.com/iiankeum/T07-genai-project/pull/140#issuecomment-7486778659) 의견은 [#145](https://github.com/iiankeum/T07-genai-project/pull/145), [#151](https://github.com/iiankeum/T07-genai-project/pull/151#issuecomment-7588459886) 의견은 [#154](https://github.com/iiankeum/T07-genai-project/pull/154) 로 반영) · 스레드 「아차 기능 하루 하나」 11편([@\_acha\_lab\_](https://www.threads.com/@_acha_lab_) · 12/2 ~ 12/13) · [제품 피드백 회의록](docs/meetings/2026-12-03-제품-피드백.md)(12/3) · [고객 분석 한 장](docs/고객-분석.md) 고침(12/8) | [기획 산출물](work/01-기획-남희/산출물/README.md) · [기획 · 리뷰 작업 기록](work/01-기획-남희/LOG.md) |
| 배\*결 ([dmms0830-lang](https://github.com/dmms0830-lang)) | 총괄 · 서버 · 음성 인식 | 아이디어 7번(뽑힘) · 회의 안건 · 회의록 · 데모 서버와 받아쓰기 일꾼(Whisper) · 실제 대리점 통화 200건 시험 · 아차(로컬) v0.1 ~ v0.2.1 · 11/30 현장 시험 · 저장소 점검 · 12/10 ~ 12/12 부품 전문가 연결 · 받아쓰기와 주문 카드를 엔비디아 API 로 · 상태 페이지 · 소개 페이지 새로 만들기 | [총괄 작업 기록](work/00-총괄-한결/LOG.md) · [날짜별](work/00-총괄-한결/날짜별/README.md) · [결정 기록](work/00-총괄-한결/자료/총괄-결정-기록.md) |
| 신\*림 ([taejs](https://github.com/taejs)) | 개발 | 아이디어 5 · 6번 · 프로토타입 2개(7번 콜노트 · 4번 모임테이블) · 웹 아차 v1.6(11/18 ~ 11/20 — 주문 화면 · 업무 흐름 다듬기, 데모 서버 배포 전 검사) · Mac 앱 · v1.6 요구사항 110개 추적표 | [개발 일지](work/03-개발-태림/LOG.md) · [요구사항 추적표](work/03-개발-태림/산출물/v1.6-요구사항-추적표.md) |

## AI 와 어떻게 일했나

AI 에게는 초안과 되풀이하는 일을 맡기고, 무엇을 할지 정하고 맞는지 확인하는 것은 사람이 했다. 제품도 같은 원칙이다 — 아차의 주문 카드는 초안이고, 확정은 사람이 한다.

| 역할 | 쓴 AI | 맡긴 일 |
|---|---|---|
| 총괄 | Claude Code(Opus 5.5 · Fable 5.2) · ChatGPT(Codex) | 서버 · 받아쓰기 일꾼 · 시험 도구 · 아차(로컬) 코드 · 기록 정리 · 저장소 점검 · 그림과 검토 의견 |
| 기획 | Codex · Claude(Opus 5.5)(킥오프 밤 초안 v1 ~ v1.3 은 Claude Code) | 기획서 v1.7 — 이름 「아차」로 바꾸기 · 표지 아이콘 · 목차 쪽수 맞추기(Codex) · 앱 화면을 기획서 메뉴 구조와 대조 · 역할 안내문 정리(Claude, 12/2) |
| 마케팅 | Claude(Opus 5.5) · ChatGPT(이미지) · Google Flow(Veo 3.1 · 영상) | 소재 기획 · 쇼츠 만들기 · 예약 게시 · 매일 지표 기록 |
| 개발 | ChatGPT | 웹 아차 v1.6 · Mac 앱 코드 · 디자인 검토 |
| 제품 안 | Whisper(받아쓰기) · 주문 카드는 엔비디아 API 의 nemotron(데모 서버) · Ollama qwen3 또는 Claude(직접 설치) | 위 「사람과 AI 가 나눠 하는 일」 |

**함께 지킨 규칙**([AGENTS.md](AGENTS.md))

- 역할마다 작업방을 두고, 한 폴더는 한 역할만 쓴다.
- AI 가 한 일은 그 역할의 `LOG.md` 맨 위에 「돌린 사람 · 도구 · 한 일 · 왜 · 어떻게 · AI 가 판단한 것 · 사람이 확인할 것」으로 남긴다.
- AI 가 만든 문서는 머리에 `> AI 초안 · 돌린 사람 · 도구 · 날짜`를 달고, 사람이 읽고 나면 `검토: 이름 날짜`를 붙인다. 다른 팀원 이름으로 낸 것처럼 쓰지 않는다.
- 공개 저장소라서 실제 통화 · 이름 · 전화번호 · 회사 내부 자료 · 키는 올리지 않는다. 가짜 자료는 「가짜」라고 밝힌다.

**사람이 정한 것** — 아이템 투표(11/08) · 서비스 이름 「아차」(11/18 회의) · 실제 녹음 가운데 예시 5개만 공개 · 현장 의견 3가지 묶기와 고칠 순서 등. 날짜순 목록은 [결정 기록](work/00-총괄-한결/자료/총괄-결정-기록.md), 날마다 사람이 한 것과 AI 가 한 것을 나눈 기록은 [날짜별 기록](work/00-총괄-한결/날짜별/README.md)에 있다.

**AI 와 일하며 배운 것**

- 작은 모델은 프롬프트에 넣은 예시를 그대로 베꼈다(거래처 이름 125건). 숫자로 세어 찾았고, 큰 모델과 견준 뒤 개발에 넘길 것 15가지로 정리했다 → [시험 기록](work/00-총괄-한결/실제녹음-시험/시험-기록.md).
- 브라우저 자동 업로드로 하루 5개를 올리다 인스타 계정이 영구 정지됐다(11/25). 새 계정을 열고 게시 방식과 하루 개수를 바꿨다 → [정지 기록](docs/promotion/2026-11-25-인스타-정지.md).
- 맥락을 모르는 AI 에게 채점자처럼 저장소를 읽혀 지적을 받고, 사람이 하나씩 확인한 뒤 고쳤다 → [저장소 점검](work/00-총괄-한결/저장소-점검/2026-12-02.md).
- 상태 페이지를 켜고서야 주문 카드 AI 의 키가 전날 밤부터 거절되고 있던 것을 알았다(12/12). 그날 모델 후보를 가짜 통화 20건으로 채점해 바꿨다. 지금 되는지를 늘 보이게 해 두어야 고장을 안다 → [PR #159](https://github.com/iiankeum/T07-genai-project/pull/159) · [PR #160](https://github.com/iiankeum/T07-genai-project/pull/160).
- AI 가 쓴 소개 글은 기계 같다는 말을 들었다. 사람이 짚어 준 뒤 AI 가 매장에서 쓰는 말로 전부 다시 썼다(12/12) → [PR #164](https://github.com/iiankeum/T07-genai-project/pull/164).

**기록에 나오는 말**: 작업방 = AI 와 일하는 대화방 하나 · 관제소 방 = 작업방을 꾸리고 지휘하는 방 · 해결사 방 = 어려운 일 하나(예: 가짜 통화 54건 만들기)를 맡긴 작업방 · 돌린 사람 = 그 AI 에게 일을 시키고 결과를 책임지는 팀원 · 검토 = 사람이 읽고 확인했다는 표시.

## 우리가 걸어온 길

결과만이 아니라 과정을 남겼다. 회의록 · 역할별 작업 기록 · 시험 기록 · 홍보 기록이 모두 이 저장소에 있다.

| 때 | 한 일 | 기록 |
|---|---|---|
| 11/05 ~ 11/08 | 팀원 4명이 아이디어 7개를 내고 투표 — 7번 「AI 전화 주문 받아쓰기」 3표 | [아이디어](docs/ideas/README.md) · [투표](https://github.com/iiankeum/T07-genai-project/discussions/1) |
| 11/11 | 킥오프 — 7번 「AI 전화 주문 받아쓰기」 확정 · 첫 프로토타입들 | [킥오프 회의록](docs/meetings/2026-11-11.md) · [프로토타입](src/prototypes/) |
| 11/17 ~ 11/24 | 기획서 v1.4 ~ v1.7 — 개발 기획서 · 개발 요청서 · 정보 구조도, 11/24 통합기획서 v1.7 | [기획서 v1.7](work/01-기획-남희/산출물/기획서-v1.7/) · [기획 산출물 안내](work/01-기획-남희/산출물/README.md) |
| 11/18 | 서비스명 「아차」 확정(콜노트 → 아맞다 → 아차) · v1.6 개발 | [11/18 회의록](docs/meetings/2026-11-18.md) |
| 11/19 ~ 11/20 | v1.6 데모 서버 배포 · 파란 주문서 · 소개 페이지 · 무료 체험 신청 | [개발 일지](work/03-개발-태림/LOG.md) |
| 11/23 ~ 11/24 | 실제 대리점 통화 200건으로 v1.6 시험 · 두 모델 비교 | [실제 녹음 시험](work/00-총괄-한결/실제녹음-시험/README.md) |
| 11/16 ~ | 인스타 · 유튜브 쇼츠 홍보(12/1 까지 게시 기록 28개), 매일 지표 기록, 계정 정지 사건과 새 계정 | [홍보 기록](docs/promotion/README.md) · [지표](docs/promotion/지표-일별.md) |
| 11/25 | 제품 코드를 `main` 에 합침(#45) · 마일스톤 설정 | [11/25 회의록](docs/meetings/2026-11-25.md) · [마일스톤](https://github.com/iiankeum/T07-genai-project/milestones) |
| 11/25 | 받아쓰기 원리를 떼어 낸 Windows 프로그램 「아차(로컬)」 v0.1.0 공개 | [아차(로컬)](src/acha-local/README.md) · [설치 파일](https://github.com/iiankeum/T07-genai-project/releases/tag/acha-local-v0.1.0) |
| 11/30 | 현업자 12명 현장 시험 — 의견 3가지(낱말 눌러 듣기 · 여러 개 올리기 · 기본 자동차 단어장)를 이슈로 | [현장 시험 결과](work/00-총괄-한결/현장-시험/2026-11-30.md) · [#86](https://github.com/iiankeum/T07-genai-project/issues/86) · [#87](https://github.com/iiankeum/T07-genai-project/issues/87) · [#88](https://github.com/iiankeum/T07-genai-project/issues/88) · 같은 날 #88 기본 자동차 단어장을 넣음([PR #90](https://github.com/iiankeum/T07-genai-project/pull/90)) · #87 녹음 여러 개 한 번에 올리기 · #86 낱말 눌러 듣기 → [설치 파일 v0.2.0](https://github.com/iiankeum/T07-genai-project/releases/tag/acha-local-v0.2.0) |
| 12/02 ~ 12/03 | 교수님 피드백(좁은 사용자 · 좁은 영역)으로 범위 좁히기 — 받아쓰기에 집중 · 차량 · 부품 · 개수만 뽑기 · 낡은 PC 용 설정 · 모델 1.6GB → 814MB | [12/2 회의록](docs/meetings/2026-12-02.md) · [12/3 제품 피드백](docs/meetings/2026-12-03-제품-피드백.md) |
| 12/05 ~ 12/07 | 웹 아차에 회원가입 · Google 로그인 · 30초 피칭 영상 소개 페이지 · 아차(라이트) · 스레드와 X 로 알리기 시작 | [개발 일지](work/03-개발-태림/LOG.md) · [홍보 기록](docs/promotion/README.md) |
| 12/09 ~ 12/10 | 방향 전환 — 받아쓰기만으로는 차별성이 약해, 현장 인터뷰 의견(손님이 부품 이름을 정확히 모름 · 현장에서 도면 찾기 어려움)을 받아 채팅창에 「부품 전문가」(차대번호 → 순정 품번 · 도면 위치)를 붙임 · 핵심 코드는 비공개 저장소, 여기엔 연결만 | [12/9 회의록](docs/meetings/2026-12-09.md) · [부품 전문가 연결](work/00-총괄-한결/자료/부품전문가-연결.md) · [#151](https://github.com/iiankeum/T07-genai-project/pull/151) · [#152](https://github.com/iiankeum/T07-genai-project/pull/152) |
| 12/11 | 받아쓰기를 엔비디아 API 로 바꾸고 일꾼을 데모 서버 안으로 옮김 — 총괄 PC 를 꺼도 받아쓰기가 된다 · 통화가 바뀌면 어느 차로 찾는지 알림(김\*희 리뷰 반영) | [날짜별 12/11](work/00-총괄-한결/날짜별/2026-12-11.md) · [#153](https://github.com/iiankeum/T07-genai-project/pull/153) · [#154](https://github.com/iiankeum/T07-genai-project/pull/154) · [#155](https://github.com/iiankeum/T07-genai-project/pull/155) |
| 12/12 | 상태 페이지 공개 · 주문 카드 AI 를 엔비디아로 · 화면 전체를 짙은 남색과 음성 파형으로 · 부품 전문가 질문 카드 · 소개 페이지에 움직임과 새 글 · 끊김 없애기 | [날짜별 12/12](work/00-총괄-한결/날짜별/2026-12-12.md) · [#159](https://github.com/iiankeum/T07-genai-project/pull/159) · [#160](https://github.com/iiankeum/T07-genai-project/pull/160) · [#161](https://github.com/iiankeum/T07-genai-project/pull/161) · [#164](https://github.com/iiankeum/T07-genai-project/pull/164) · [#165](https://github.com/iiankeum/T07-genai-project/pull/165) · [#166](https://github.com/iiankeum/T07-genai-project/pull/166) · [#167](https://github.com/iiankeum/T07-genai-project/pull/167) |

역할별 작업 기록: [총괄](work/00-총괄-한결/LOG.md) ([날짜별](work/00-총괄-한결/날짜별/README.md)) · [기획](work/01-기획-남희/LOG.md) · [마케팅](work/02-마케팅-강현/LOG.md) · [개발](work/03-개발-태림/LOG.md)

## 어디까지 확인했나요?

| 확인한 범위 | 아직 완료가 아닌 것 |
|---|---|
| 가짜 자료로 가입·공간 격리·카드 검토·확정·출고 및 계정 전환 보호 | 실제 메일 배달, 운영 약관·개인정보 정책 |
| 특정 Mac에서 앱 기동·모델 준비 상태, 합성음성의 실제 Whisper/Qwen 처리 | 신규 Mac 전체 설치, 현장 통화 정확도, 장시간 운영 |
| 모의 다운로드로 재개·중단·해시·잠금 복구 회귀 | 모든 실제 CDN 장애·전원 손실 복구 |
| 중지한 가짜 자료의 전체 백업·복원과 권한 보존 | 운영 Docker 복원, 자동 백업·암호화/외부 보관 |
| 웹·네이티브 소스 표시명 아차 반영 | 기존 설치 앱에 자동 업데이트, 정식 서명·공증 배포 |
| 데모 서버에서 가짜 녹음 올리기 → 받아쓰기(82.6초 녹음 · 4.4초) · 가짜 통화 20건으로 주문 카드 채점 | 엔비디아 체험 키라 가짜 통화에만 쓴다. 실제 통화를 보내려면 동의 · 처리 위탁 확인이 먼저다 |
| 실제 대리점 통화 200건의 받아쓰기·카드 생성([시험 기록](work/00-총괄-한결/실제녹음-시험/README.md)) | 사람이 녹음을 들으며 카드가 맞는지 확인하는 일 |

현재 로컬 변경은 원격 PR과 다를 수 있다. 설치 전 확인할 커밋과 테스트 결과를 구분한다. 전체 기획서 1.6 완료로 표시하지 않는다.

- [요구사항별 구현·미완 상태](work/03-개발-태림/산출물/v1.6-요구사항-추적표.md)
- [실제 음성 검증 범위](work/03-개발-태림/산출물/v1.6-실제음성-주문카드-검증.md) · [백업·복원 범위](work/03-개발-태림/산출물/2026-11-18-중지상태-백업복원-검증.md)
- [개발·무과금 테스트](src/app/README.md) · [시스템 구조](docs/architecture.md) · [시스템 구성도 한 장](docs/시스템구성도/README.md) · [개발 일지](work/03-개발-태림/LOG.md)

## 🚨 Up Next 🚨
**[ 12/16(수) 22:00 ]** Weekly Meeting

## 전체 일정
Weekly Meeting: 매주 수요일 22:00 · 주차별 할 일은 [마일스톤](https://github.com/iiankeum/T07-genai-project/milestones)에서 이슈로 관리한다.

| 주차 | 단계 | 산출물 |
|---|---|---|
| W45 | 아이디어 공모 (~11/07) · 투표 (11/08) | 아이디어 파일, 투표 결과 |
| W46 | 7·4번 프로토타입 · 킥오프 (11/11) 최종 결정 · 문제 정의 · 리서치 | 프로토타입, 킥오프 회의록, 리서치 메모, 사용자 정의 |
| W47 | 기능 범위 확정 · 설계 · 개발 착수 · 프리마케팅 시작 | 기능 목록, 화면·구조 설계, 예고 게시글 |
| W48 | 프로토타입 개발 · 프리마케팅 (개발 과정 공유) | 동작하는 첫 버전, 개발기 게시글 |
| W49 | 개발 마무리 · 정식 홍보 시작 | 데모, 출시 홍보 게시글 |
| W50 | 홍보 · 피드백 반영 | 홍보 기록, 개선 버전 |
| W51 | 최종 정리 · 제출 | 완성된 README, 최종 레포 |

## 폴더 구성
```
docs/
  ideas/       # 아이디어 제안서 (아이디어당 1파일)
  meetings/    # 회의록 (YYYY-MM-DD.md)
  promotion/   # 홍보 기록 (게시글 링크, 반응, 수치)
  img/         # README 화면 캡처 (가짜 데이터)
  시스템구성도/ # 7번 데모가 어떻게 도는지 한 장(PDF)
work/          # 역할별 작업 과정 · 산출물 (00-총괄 · 01-기획 · 02-마케팅 · 03-개발) — 리서치 메모는 01-기획/자료/
src/
  app/         # 7번 제품 「아차」 웹 · 서버
  pc-agent/    # 가게 PC 받아쓰기 프로그램
  mac-app/     # Mac 앱
  prototypes/  # 초기 프로토타입
ops/server/    # 데모 서버 배포 장치
```

## 직접 켜 보기 — 설치 · 배포

제품을 내 컴퓨터나 팀 서버에서 직접 켜 보는 방법은 **[설치 안내](docs/설치.md)** 에 있다 — 키 없이 샘플 열기 · 내 Mac · 팀 서버 · 처음 쓰는 흐름. 써 보기만 하려면 맨 위 소개 페이지나 [아차(로컬) 설치 파일](https://github.com/iiankeum/T07-genai-project/releases/tag/acha-local-v0.2.1)이 더 빠르다.


## Acknowledgments

이 프로젝트는 2026학년도 2학기 한양대학교 산업융합학부
「인간-인공지능협업제품서비스설계」 수업(담당 교수 정철현 (inbass@hanyang.ac.kr))의
팀 프로젝트 결과물입니다.

### 저작자

| 이름 | 소속 학과 | 이메일 |
| --- | --- | --- |
| 금강현 | 산업융합학부 | hy3231@gmail.com |
| 김남희 | 산업융합학부 | knh5131@gmail.com |
| 배한결 | 산업융합학부 | dmms0830@gmail.com, dmms0830@hanyang.ac.kr |
| 신태림 | 산업융합학부 | taeshindev@gmail.com |

### 라이선스

이 프로젝트는 [MIT License](./LICENSE)에 따라 배포됩니다.

제3자 구성요소 고지는 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)에 있습니다.

## English

**Acha turns automotive parts calls into reviewable order drafts.** It links each supported field back to the call transcript so a parts-counter worker can check the source before confirming the order and exporting it for shipping. The AI does not confirm orders.

- **Run and record:** [Evaluator guide](docs/evaluator-demo.md#english-reproduce-and-record-the-evaluator-demo) provides a local launch command, synthetic sample orders, a review-to-CSV walkthrough, and a recording checklist.
- **Check the processing path:** the reproducible demo uses fixtures. Real Whisper and Ollama testing requires a [prepared Mac and local models](docs/mac-app.md); the demo is not evidence of recognition accuracy.
- **Local LLM evaluation:** on ten synthetic holdout calls, default instructions matched 47/60 fields and revision 2 matched 59/60; unnecessary questions rose from 0 to 4, so the production prompt was not changed. [Results and limits](docs/evaluator-demo.md#5-로컬-llm-평가-결과).
- **Project evidence:** see the [installation guide](docs/설치.md), [architecture](docs/architecture.md), and [development log](work/03-개발-태림/LOG.md).
