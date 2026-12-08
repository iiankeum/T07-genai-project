// 아차 다국어 메인 랜딩 · 아차 라이트(.exe/.dmg) 다운로드 · Waiting List 동작 (KO / EN / JA · CSP script-src 'self' 준수)
const CONFIG = {
  productName: '아차',
  contactUrl: 'https://www.instagram.com/acha_lab_/',
  // 체험 신청 안내 정책 문구(회귀 테스트 계약 유지): 확인 메일은 자동 발송되지 않으며, 별도 안내 후 처리됩니다.
  trialNotice: '확인 메일은 자동 발송되지 않으며, 팀 검토 후 안내드립니다.',
};

const DICT = {
  ko: {
    pageTitle: '아차 — 아차 라이트 다운로드(.exe · .dmg) & 클라우드 웹 Waiting List',
    skip: '본문으로 건너뛰기',
    'nav.download': '아차 라이트',
    'nav.video': '피칭 영상',
    'nav.features': '핵심 기능',
    'nav.waitlist': 'Waiting List',
    'cta.login': '로그인',
    'cta.downloadShort': '무료 다운로드',
    'cta.loginAccount': '기존 계정 로그인',
    'cta.watchPitch': '▶ 30초 피칭 영상 보기',
    'cta.trialInquiry': '도입 문의 · 무료 체험 신청',
    'cta.openWorkspace': '내 작업공간 열기',
    'cta.switchWorkspace': '작업공간 선택',
    'hero.eyebrow': '아차 데스크톱 & 라이트 v0.2.1 · Windows (.exe) · macOS (.dmg)',
    'hero.title': 'PC 앱으로 지금 바로.<br>클라우드 웹은 Waiting\u00a0List로.',
    'hero.sub': '실제 통화 녹음을 외부 전송 없이 내 PC에서 바로 받아쓰는 오프라인 설치본과 17MB 시연용 아차 라이트를 무료로 다운로드하세요. 팀 클라우드 웹은 이메일을 남겨주시면 순차 초대해 드립니다.',
    'dl.winFullTitle': 'Windows 다운로드 (.exe)',
    'dl.winFullMeta': '오프라인 v0.2.1 · 71MB · 첫 실행 814MB 모델 1회 다운로드',
    'dl.macTitle': 'macOS 다운로드 (.dmg)',
    'dl.macMeta': 'Apple Silicon(M1–M4) 전용 · 84MB · 첫 실행 814MB 모델 1회 다운로드',
    'dl.recommended': '내 PC 추천',
    'dl.winLiteLink': '아차 라이트 경량판 (17MB · .exe · NVIDIA API 키 필요 · 시연용)',
    'dl.compareLink': '버전 비교 & 설치 안내',
    'dl.winFullShort': 'Windows 오프라인 (.exe)',
    'dl.macShort': 'macOS 다운로드 (.dmg)',
    'wl.kicker': 'CLOUD WEB WAITING LIST',
    'wl.finalKicker': 'EARLY ACCESS WAITING LIST',
    'wl.heroDesc': '팀 클라우드 웹 워크스페이스를 써보고 싶다면 이메일을 남겨주세요. 순차 오픈 시 가장 먼저 초대해 드립니다.',
    'wl.emailLabel': '이메일 주소',
    'wl.placeholder': '이메일 주소를 입력하세요 (예: owner@shop.co.kr)',
    'wl.submit': 'Waiting List 등록',
    'wl.submitting': '등록 중…',
    'wl.consentText': '출시 안내 수신을 위한 이메일 수집에 동의합니다.',
    'wl.errEmail': '올바른 이메일 주소를 입력해 주세요.',
    'wl.errConsent': '안내 수신을 위한 이메일 수집 동의에 체크해 주세요.',
    'wl.errRateLimit': '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
    'wl.errServer': '등록을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    'wl.success': 'Waiting List 등록이 완료되었습니다! 클라우드 웹 오픈 시 입력하신 이메일로 가장 먼저 안내드리겠습니다.',
    'trust.lite': '아차 라이트 회원가입 없이 즉시 다운로드',
    'trust.glossary': '155개 자동차 부품 기본 단어장 기본 탑재',
    'trust.multilang': '한국어 · English · 日本語 지원',
    'lite.title': '내 PC에서 바로 쓰는 아차 라이트,<br>Windows(.exe) · macOS(.dmg) 바로 받기',
    'lite.sub': '오프라인 풀버전은 첫 실행 시 814MB 로컬 음성 모델을 1회 내려받은 뒤 외부 전송 없이 동작하며, 17MB 아차 라이트는 사용자 NVIDIA API 키로 시연·테스트할 수 있습니다.',
    'lite.releaseNotes': 'v0.2.1 릴리스 노트',
    'lite.c1.title': '아차 로컬 풀버전 (실제 통화 권장)',
    'lite.c1.desc': '실제 고객 통화 녹음을 외부로 보내지 않고 내 PC에서 100% 오프라인으로 받아씁니다. 첫 실행 시 814MB 음성 모델을 1회 자동 다운로드합니다(관리자 권한 불필요).',
    'lite.c1.btn': 'Windows 오프라인 (.exe) 받기',
    'lite.c2.title': '아차 macOS 오프라인 설치 이미지',
    'lite.c2.desc': 'Apple Silicon Mac(M1~M4) 전용 오프라인 디스크 이미지입니다(Intel Mac 미지원). 첫 실행 시 814MB 모델을 1회 내려받은 뒤 155개 단어장과 오프라인으로 동작합니다.',
    'lite.c2.btn': 'macOS 설치본 (.dmg) 받기',
    'lite.c3.title': '아차 라이트 경량판 (시연·테스트용)',
    'lite.c3.desc': '내장 모델 없이 17MB로 가볍게 설치해 사용자 NVIDIA API 키로 받아쓰는 시연용 버전입니다. 음성이 외부로 전송되므로 가짜 녹음·테스트에만 사용하세요.',
    'lite.c3.btn': 'Windows 라이트 (.exe) 받기',
    'lite.h1.t': '155개 자동차 기본 단어장',
    'lite.h1.d': '쇼바·미미·앗세이 등 현장말과 표준 부품명 기본 탑재',
    'lite.h2.t': '녹음 여러 개 한 번에 처리',
    'lite.h2.d': '쌓인 통화 파일을 순서대로 일괄 받아쓰기 및 낱말 후보 탐색',
    'lite.h3.t': '단어 클릭 즉시 원음 재생',
    'lite.h3.d': '의심되는 단어를 누르면 그 발화 시점부터 바로 재청취',
    'lite.h4.t': '구형 PC · 814MB 경량 모델',
    'lite.h4.d': '그래픽카드 없는 PC에서도 빠르게 동작하는 경량화 모델 지원',
    'lite.installNote': '설치 참고: Windows에서 「PC 보호」 창이 뜨면 ‘추가 정보 → 실행’을 눌러주세요. macOS 테스트본은 Apple 첫 실행 안내(시스템 설정 → 개인정보 보호 및 보안 → 확인 없이 열기)에 따라 실행할 수 있습니다.',
    'video.kicker': '30-SECOND PRODUCT FILM',
    'video.heading': '30초 만에 보는 아차 워크스페이스',
    'video.subheading': '분쟁 증거 10초 탐색, A-B 구간 반복, 운영 현황 대시보드, AI 확인 문자 초안까지 한눈에 확인하세요.',
    'video.caption': '아차 30초 피칭 영상 재생하기 (소리 켜짐)',
    'metrics.m1.val': '최대 20건 일괄 분석',
    'metrics.m1.desc': '수십 개 녹음 속에서 힌트 한 줄로 분쟁 통화와 발화 시점 즉시 탐색',
    'metrics.m2.val': '160+ 현장 용어팩',
    'metrics.m2.desc': '데루등·쇼바·렘포더 등 업종 은어를 표준 부품명으로 자동 교정',
    'metrics.m3.val': '30분+ 콜백 SLA 경보',
    'metrics.m3.desc': '놓친 회신·긴급 납기·반품 분쟁을 운영 현황 대시보드에서 한눈에 추적',
    'pain.kicker': 'WHY AHCHA',
    'pain.title': '전화 주문 현장의 3가지 손실을 끝냅니다',
    'pain.sub': '메모지·폴더 속 녹음 파일에 의존하던 업무를, 검증 가능한 원음 근거 중심 워크플로로 바꿉니다.',
    'pain.beforeBadge': '기존 전화 주문 현장',
    'pain.afterBadge': '아차 도입 후',
    'pain.b1': '고객이 “뒷범퍼 시켰는데 왜 앞범퍼가 왔냐”고 우겨도 녹음 수십 개 중 어떤 파일인지 못 찾음',
    'pain.b2': '품번·차량번호가 잘 안 들려 매번 타임라인을 손으로 돌려 들으며 시간 낭비',
    'pain.b3': '바쁜 오전 피크타임에 재고 확인 콜백과 긴급 출고 건이 누락되어 거래처 신뢰 하락',
    'pain.a1': '녹음 파일을 한 번에 올리고 ‘제네시스 뒷범퍼’만 치면 반대 발화(‘앞범퍼’) 시점과 증거 문구 즉시 확보',
    'pain.a2': '전사 문장 옆 1클릭 ‘반복’과 A-B 구간 반복·배속으로 안 들리는 부분만 정확히 재청취',
    'pain.a3': '운영 현황 대시보드가 30분 이상 지연된 콜백·출고 진행률·오출고 위험을 자동 경보',
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '현장 실무자가 매일 쓰는 6가지 핵심 기능',
    'feat.sub': '부품 대리점·정비공장 실무 워크플로에 맞춰 설계된 아차 클라우드 웹과 아차 라이트 핵심 기능입니다.',
    'feat.f1.title': '대량 업로드 & 분쟁 증거 찾기',
    'feat.f1.desc': '녹음 파일 최대 20개를 한 번에 올리고 힌트를 입력하면, 차종·부품 동의어와 앞/뒤·좌/우 반대 발화까지 찾아내 원음 시점과 응대용 증거 문구를 바로 복사합니다.',
    'feat.f1.tag': '오주문 분쟁 10초 대응',
    'feat.f2.title': '음성 A-B 구간 반복 & 정밀 배속',
    'feat.f2.desc': '잡음 섞인 통화에서도 3초/5초 정밀 되감기, 0.75x~1.5x 배속, A-B 구간 반복과 전사 문장 원클릭 반복으로 품번과 수량을 실수 없이 검증합니다.',
    'feat.f2.tag': '원음 타임스탬프 즉시 연동',
    'feat.f3.title': '실무 운영 현황 대시보드',
    'feat.f3.desc': '30분 이상 미회신 콜백 지연 경보, 당일 출고 진행률, 반품·오출고 분쟁 추적, 단골 거래처 TOP 5, 08~19시 시간대별 전화 몰림을 한 화면에서 관리합니다.',
    'feat.f3.tag': '회신 누락 · 출고 지연 방지',
    'feat.f4.title': '월간·주간 납기 & 공휴일 캘린더',
    'feat.f4.desc': '통화·납기·출고 일정을 한국 공휴일과 함께 월간/주간 뷰로 전환해 확인하고, 과밀 날짜 일정도 깨짐 없이 펼쳐 바로 주문 카드로 이동합니다.',
    'feat.f4.tag': 'PC · 모바일 0px 깨짐',
    'feat.f5.title': '공유 지식 & 10개 업종 용어팩 마켓',
    'feat.f5.desc': '자동차 부품·수입차·사고 수리·소모품 등 10개 기본 팩(160개 용어)을 1클릭으로 설치하고, 우리 매장만의 현장말과 오인식 교정 사전을 안전하게 축적합니다.',
    'feat.f5.tag': '개인정보 자동 잠금 보호',
    'feat.f6.title': 'AI 업무 에이전트 & 문자 초안',
    'feat.f6.desc': '우측 상시 AI 에이전트가 통화 요약, 재확인 질문, 고객 안내 문자 초안과 오늘의 할일을 원음 근거와 함께 즉시 작성해 드립니다.',
    'feat.f6.tag': '근거 없는 추측 차단',
    'howto.kicker': 'HOW IT WORKS',
    'howto.title': '지금 바로 시작하는 4단계 사용 방법',
    'howto.sub': '아차 라이트는 지금 바로 PC에 설치하고, 팀 클라우드 웹은 Waiting List로 우선 초대를 받으세요.',
    'howto.s1.title': '아차 라이트 설치 (.exe · .dmg)',
    'howto.s1.desc': '회원가입 없이 Windows(.exe) 또는 macOS(.dmg) 설치 파일을 내려받아 바로 실행합니다.',
    'howto.s2.title': '녹음 파일 일괄 넣기',
    'howto.s2.desc': '휴대폰·녹음기에 쌓인 mp3/m4a/wav 파일을 여러 개 한 번에 끌어다 놓고 단어장을 선택합니다.',
    'howto.s3.title': '단어장 교정 & 원음 즉시 확인',
    'howto.s3.desc': '155개 자동차 기본 단어장이 현장말을 교정하고, 의심되는 단어를 클릭하면 그 시점 원음을 바로 재생합니다.',
    'howto.s4.title': '팀 클라우드 웹 Waiting List',
    'howto.s4.desc': '팀 단위 주문 카드·대시보드·AI 에이전트가 필요하면 이메일만 남겨 우선 오픈 초대를 받으세요.',
    'final.title': '팀 클라우드 웹 오픈 소식을<br>가장 먼저 받아보세요.',
    'final.sub': '이메일만 등록해 두시면 클라우드 웹 워크스페이스 초대 링크를 순차 발송해 드립니다. 기다리는 동안 아차 라이트(.exe · .dmg)는 지금 바로 쓰실 수 있습니다.',
    'final.note': 'Windows 10/11(.exe) · Apple Silicon macOS(.dmg) 오프라인 설치본은 첫 실행 시 814MB 음성 모델을 1회 다운로드합니다.',
    'footer.copy': '자동차 부품·정비 실무 전화 주문 AI 워크스페이스',
    'footer.privacy': '개인정보 처리방침',
    'footer.trial': '무료 체험 신청',
  },
  en: {
    pageTitle: 'Ahcha — Download Ahcha Lite (.exe · .dmg) & Cloud Web Waiting List',
    skip: 'Skip to main content',
    'nav.download': 'Ahcha Lite',
    'nav.video': 'Pitch Video',
    'nav.features': 'Features',
    'nav.waitlist': 'Waiting List',
    'cta.login': 'Log In',
    'cta.downloadShort': 'Download Free',
    'cta.loginAccount': 'Log In',
    'cta.watchPitch': '▶ Watch 30s Pitch Video',
    'cta.trialInquiry': 'Enterprise / Pilot Inquiry',
    'cta.openWorkspace': 'Open Workspace',
    'cta.switchWorkspace': 'Workspaces',
    'hero.eyebrow': 'Ahcha Desktop & Lite v0.2.1 · Windows (.exe) · macOS (.dmg)',
    'hero.title': 'Start on Desktop Now.<br>Join the Cloud Web Waiting\u00a0List.',
    'hero.sub': 'Download the 100% offline Windows/macOS installer to keep real customer calls on your PC, or grab the 17MB Ahcha Lite build for API-backed demos. Leave your email for team Cloud Web early access.',
    'dl.winFullTitle': 'Download for Windows (.exe)',
    'dl.winFullMeta': 'Offline v0.2.1 · 71MB · One-time 814MB model on first run',
    'dl.macTitle': 'Download for macOS (.dmg)',
    'dl.macMeta': 'Apple Silicon (M1–M4) only · 84MB · One-time 814MB model on first run',
    'dl.recommended': 'For your OS',
    'dl.winLiteLink': 'Ahcha Lite (17MB · .exe · Requires NVIDIA API key · Demo)',
    'dl.compareLink': 'Compare builds & install guide',
    'dl.winFullShort': 'Windows Offline (.exe)',
    'dl.macShort': 'macOS Download (.dmg)',
    'wl.kicker': 'CLOUD WEB WAITING LIST',
    'wl.finalKicker': 'EARLY ACCESS WAITING LIST',
    'wl.heroDesc': 'Want the full Cloud Web workspace for your team? Drop your email and we will invite you first as seats open.',
    'wl.emailLabel': 'Email address',
    'wl.placeholder': 'Enter your email (e.g., owner@shop.com)',
    'wl.submit': 'Join Waiting List',
    'wl.submitting': 'Joining…',
    'wl.consentText': 'I agree to email collection for early access launch updates.',
    'wl.errEmail': 'Please enter a valid email address.',
    'wl.errConsent': 'Please check the consent box to join the waiting list.',
    'wl.errRateLimit': 'Too many requests. Please try again in a moment.',
    'wl.errServer': 'Could not register right now. Please try again shortly.',
    'wl.success': 'You are on the Waiting List! We will notify you first at your email when Cloud Web opens.',
    'trust.lite': 'Instant Ahcha Lite download — no signup',
    'trust.glossary': '155 built-in auto parts glossary terms',
    'trust.multilang': 'Korean · English · Japanese UI',
    'lite.title': 'Run Ahcha Lite on Your PC Today,<br>Direct Windows (.exe) & macOS (.dmg)',
    'lite.sub': 'Offline builds download an 814MB local model once on first launch and transcribe 100% on-device thereafter. The 17MB Ahcha Lite build requires your NVIDIA API key for synthetic demos.',
    'lite.releaseNotes': 'v0.2.1 Release Notes',
    'lite.c1.title': 'Ahcha Local Full (Recommended for Real Calls)',
    'lite.c1.desc': 'Keeps real customer recordings 100% on your PC with zero external audio upload. Downloads an 814MB local model once on first run (no admin needed).',
    'lite.c1.btn': 'Download Windows Offline (.exe)',
    'lite.c2.title': 'Ahcha macOS Offline Image (.dmg)',
    'lite.c2.desc': 'Native Apple Silicon (M1–M4) offline disk image (Intel Macs not supported). Downloads an 814MB local model once on first run, then runs fully offline.',
    'lite.c2.btn': 'Download macOS (.dmg)',
    'lite.c3.title': 'Ahcha Lite (17MB Demo / API Build)',
    'lite.c3.desc': 'Ultra-lightweight 17MB installer requiring your NVIDIA API key (uploads audio externally). Use only with synthetic or demo recordings.',
    'lite.c3.btn': 'Download Windows Lite (.exe)',
    'lite.h1.t': '155 Auto-Parts Glossary Terms',
    'lite.h1.d': 'Preloaded field slang & standardized OEM part names',
    'lite.h2.t': 'Batch Multi-File Transcription',
    'lite.h2.d': 'Drop multiple recordings at once with candidate keyword hints',
    'lite.h3.t': 'Click Any Word to Play Audio',
    'lite.h3.d': 'Jump straight to the exact spoken timestamp to verify numbers',
    'lite.h4.t': '814MB Fast Model for Older PCs',
    'lite.h4.d': 'Optimized single-pass mode for non-GPU counter desktops',
    'lite.installNote': 'Install note: On Windows SmartScreen, click "More info → Run anyway". On macOS unsigned preview builds, allow once via System Settings → Privacy & Security.',
    'video.kicker': '30-SECOND PRODUCT FILM',
    'video.heading': 'See Ahcha Workspace in 30 Seconds',
    'video.subheading': '10-second dispute evidence search, precision A-B audio loop, live operations dashboard, and AI confirmation drafts.',
    'video.caption': 'Play Ahcha 30-Second Pitch Video (Sound On)',
    'metrics.m1.val': 'Batch Upload up to 20 Calls',
    'metrics.m1.desc': 'Type one hint to pinpoint the disputed recording and exact timestamp across dozens of files',
    'metrics.m2.val': '160+ Shop Glossary Terms',
    'metrics.m2.desc': 'Automatically standardizes field slang & part abbreviations across 10 industry packs',
    'metrics.m3.val': '30-Min Callback SLA Alerts',
    'metrics.m3.desc': 'Monitor overdue callbacks, shipping progress, and return disputes from one live dashboard',
    'pain.kicker': 'WHY AHCHA',
    'pain.title': 'Eliminate the 3 biggest leaks in phone ordering',
    'pain.sub': 'Replace sticky notes and buried audio folders with an evidence-backed workflow your whole counter team trusts.',
    'pain.beforeBadge': 'Before Ahcha',
    'pain.afterBadge': 'With Ahcha',
    'pain.b1': 'A customer claims “I ordered a rear bumper, not front” — and nobody can locate the call among dozens of recordings',
    'pain.b2': 'Noisy shop audio forces staff to scrub back and forth manually just to verify one part number or plate',
    'pain.b3': 'Peak morning call rushes cause forgotten stock callbacks and missed same-day shipments',
    'pain.a1': 'Upload a batch and search “Genesis rear bumper” to surface opposite-side speech (“front bumper”) with 1-click proof copy',
    'pain.a2': 'Loop any transcript line in 1 click or set custom A-B loop & speed (0.75x–1.5x) to verify exact words fast',
    'pain.a3': 'Operations Dashboard flags callbacks delayed 30+ min, urgent shipments, and mis-shipment disputes automatically',
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '6 production tools built for real counter staff',
    'feat.sub': 'Designed around auto parts dealers and repair shops across both Ahcha Lite and Cloud Web.',
    'feat.f1.title': 'Batch Upload & Dispute Evidence Finder',
    'feat.f1.desc': 'Upload up to 20 recordings at once with a hint. Detects synonyms and opposite-side contradictions (front/rear, left/right), jumping straight to the spoken timestamp.',
    'feat.f1.tag': 'Resolve disputes in 10 sec',
    'feat.f2.title': 'Precision A-B Audio Loop & Speed Control',
    'feat.f2.desc': 'Rewind 3s/5s, adjust playback speed (0.75x–1.5x), set visual A-B loop ranges, or click Repeat on any transcript line to verify tricky part numbers.',
    'feat.f2.tag': 'Synced to exact audio timestamps',
    'feat.f3.title': 'Shop Operations Dashboard',
    'feat.f3.desc': 'Track 30-min overdue callbacks, daily shipping completion rate, return & mis-shipment alerts, Top 5 repeat shops, and 08:00–19:00 peak call hours.',
    'feat.f3.tag': 'Zero missed callbacks or rush orders',
    'feat.f4.title': 'Monthly & Weekly Delivery Calendar',
    'feat.f4.desc': 'View calls, due dates, and shipments alongside public holidays in responsive monthly/weekly grids with inline expansion for busy days.',
    'feat.f4.tag': 'Zero layout break on desktop & mobile',
    'feat.f5.title': 'Shared Glossary & 10 Industry Term Packs',
    'feat.f5.desc': 'Install 10 curated packs (160 standardized terms) in 1 click and accumulate your own shop dictionary with automatic PII protection.',
    'feat.f5.tag': 'Automatic PII privacy lock',
    'feat.f6.title': 'Always-On AI Agent & SMS Drafts',
    'feat.f6.desc': 'Generate concise call summaries, follow-up checklists, and customer confirmation texts directly grounded in verified call transcripts.',
    'feat.f6.tag': 'Strictly evidence-grounded',
    'howto.kicker': 'HOW IT WORKS',
    'howto.title': 'Get started in 4 simple steps',
    'howto.sub': 'Download Ahcha Lite on desktop immediately, and reserve your Cloud Web seat via the Waiting List.',
    'howto.s1.title': 'Install Ahcha Lite (.exe · .dmg)',
    'howto.s1.desc': 'Download the Windows (.exe) or macOS (.dmg) installer and launch right away with zero account friction.',
    'howto.s2.title': 'Drop Multiple Call Recordings',
    'howto.s2.desc': 'Drag in mp3/m4a/wav recordings together and pick the built-in auto-parts glossary.',
    'howto.s3.title': 'Verify Words & Original Audio',
    'howto.s3.desc': '155 shop terms auto-correct slang, and clicking any word plays the exact audio timestamp.',
    'howto.s4.title': 'Join Cloud Web Waiting List',
    'howto.s4.desc': 'Leave your email for team order cards, SLA dashboard, and AI agent cloud access.',
    'final.title': 'Be first in line for<br>Ahcha Cloud Web.',
    'final.sub': 'Join the waiting list with just your email. While you wait, download Ahcha Lite (.exe · .dmg) and start transcribing today.',
    'final.note': 'Offline Windows 10/11 (.exe) and Apple Silicon macOS (.dmg) builds download an 814MB local model once on first launch.',
    'footer.copy': 'AI Phone-Order Workspace for Auto Parts & Repair Operations',
    'footer.privacy': 'Privacy Policy',
    'footer.trial': 'Request Pilot',
  },
  ja: {
    pageTitle: 'アチャ(Ahcha) — アチャライト無料ダウンロード(.exe・.dmg) & ウェイティングリスト',
    skip: '本文へスキップ',
    'nav.download': 'アチャライト',
    'nav.video': 'ピッチ動画',
    'nav.features': '主な機能',
    'nav.waitlist': 'Waiting List',
    'cta.login': 'ログイン',
    'cta.downloadShort': '無料ダウンロード',
    'cta.loginAccount': '既存アカウントログイン',
    'cta.watchPitch': '▶ 30秒ピッチ動画を見る',
    'cta.trialInquiry': '導入相談・トライアル申請',
    'cta.openWorkspace': 'ワークスペースを開く',
    'cta.switchWorkspace': 'ワークスペース切替',
    'hero.eyebrow': 'アチャ デスクトップ & ライト v0.2.1 · Windows (.exe) · macOS (.dmg)',
    'hero.title': 'PCアプリは今すぐ無料で。<br>クラウドWebはWaiting\u00a0Listへ。',
    'hero.sub': '実際の通話録音を外部送信せずPC内で完結するオフライン版と、17MBの試用向けアチャライトを無料配布中です。チーム向けクラウドWebはメール登録で順次ご案内します。',
    'dl.winFullTitle': 'Windows ダウンロード (.exe)',
    'dl.winFullMeta': 'オフライン v0.2.1 · 71MB · 初回起動時に814MBモデル1回取得',
    'dl.macTitle': 'macOS ダウンロード (.dmg)',
    'dl.macMeta': 'Apple Silicon(M1–M4)専用 · 84MB · 初回814MBモデル1回取得',
    'dl.recommended': 'お使いのOS向け',
    'dl.winLiteLink': 'アチャライト軽量版 (17MB · .exe · NVIDIA APIキー必要 · デモ用)',
    'dl.compareLink': 'バージョン比較・インストール案内',
    'dl.winFullShort': 'Windows オフライン (.exe)',
    'dl.macShort': 'macOS ダウンロード (.dmg)',
    'wl.kicker': 'CLOUD WEB WAITING LIST',
    'wl.finalKicker': 'EARLY ACCESS WAITING LIST',
    'wl.heroDesc': 'チーム用クラウドWebワークスペースをご希望の方はメールアドレスをご登録ください。公開時に優先招待いたします。',
    'wl.emailLabel': 'メールアドレス',
    'wl.placeholder': 'メールアドレスを入力 (例: owner@shop.jp)',
    'wl.submit': 'Waiting List 登録',
    'wl.submitting': '登録中…',
    'wl.consentText': '公開案内の配信に向けたメールアドレス収集に同意します。',
    'wl.errEmail': '正しいメールアドレスを入力してください。',
    'wl.errConsent': 'ご案内受信のための同意チェックを入れてください。',
    'wl.errRateLimit': 'リクエストが多すぎます。しばらくしてからお試しください。',
    'wl.errServer': '登録に失敗しました。しばらくしてからお試しください。',
    'wl.success': 'Waiting List への登録が完了しました！クラウドWeb公開時に優先してご案内いたします。',
    'trust.lite': '会員登録なしでアチャライト即ダウンロード',
    'trust.glossary': '自動車部品 155語の基本辞書を標準搭載',
    'trust.multilang': '한국어 · English · 日本語 対応',
    'lite.title': 'PCですぐ使えるアチャライト、<br>Windows(.exe)・macOS(.dmg)を今すぐ取得',
    'lite.sub': 'オフライン完全版は初回起動時に814MBの音声モデルを1回取得後、外部送信なしで動作します。17MBのアチャライト版はNVIDIA APIキー設定によるデモ試用向けです。',
    'lite.releaseNotes': 'v0.2.1 リリースノート',
    'lite.c1.title': 'アチャローカル完全版 (実通話におすすめ)',
    'lite.c1.desc': '実際の顧客通話を外部へ送らずPC内で100%オフライン文字起こしします。初回起動時に814MBモデルを1回自動取得します（管理者権限不要）。',
    'lite.c1.btn': 'Windows オフライン (.exe) を取得',
    'lite.c2.title': 'アチャ macOS オフライン版 (.dmg)',
    'lite.c2.desc': 'Apple Silicon Mac(M1〜M4)専用のオフラインイメージです（Intel Mac非対応）。初回起動時に814MBモデルを1回取得後、完全オフラインで動作します。',
    'lite.c2.btn': 'macOS インストーラー (.dmg) を取得',
    'lite.c3.title': 'アチャライト軽量版 (デモ・API試用向け)',
    'lite.c3.desc': 'ローカルモデルを含まない17MB版。ご自身のNVIDIA APIキーが必要で外部へ音声送信されるため、合成音声・デモ検証専用としてお使いください。',
    'lite.c3.btn': 'Windows 軽量版 (.exe) を取得',
    'lite.h1.t': '自動車部品 155語の基本辞書',
    'lite.h1.d': '現場俗語と標準部品名を最初から内蔵',
    'lite.h2.t': '複数録音の一括文字起こし',
    'lite.h2.d': '溜まった録音をまとめて処理し検索候補を自動提示',
    'lite.h3.t': '単語クリックで該当音声を再生',
    'lite.h3.d': '気になる単語を押すだけで発言秒数から即聞き直し',
    'lite.h4.t': '旧型PC向け 814MB軽量モデル',
    'lite.h4.d': 'GPUなしの店舗PCでも高速動作する最適化モデル',
    'lite.installNote': 'インストール案内: Windowsの保護画面が出た場合は「詳細情報 → 実行」を選択してください。macOSテスト版は「システム設定 → プライバシーとセキュリティ」から初回許可してください。',
    'video.kicker': '30-SECOND PRODUCT FILM',
    'video.heading': '30秒でわかるアチャワークスペース',
    'video.subheading': '10秒証拠通話検索、A-B区間リピート、店舗運営ダッシュボード、AI確認メッセージ作成まで一覧できます。',
    'video.caption': 'アチャ 30秒ピッチ動画を再生（音声オン）',
    'metrics.m1.val': '最大20件の一括解析',
    'metrics.m1.desc': '大量の録音からヒント一言でトラブル通話と発言箇所を即特定',
    'metrics.m2.val': '160+ 現場用語パック',
    'metrics.m2.desc': '整備・部品現場の略称や俗語を標準部品名へ自動変換',
    'metrics.m3.val': '30分超コールバック警報',
    'metrics.m3.desc': '未返信・緊急出荷・返品リスクを運営ダッシュボードで一括管理',
    'pain.kicker': 'WHY AHCHA',
    'pain.title': '電話注文の現場で起きる3つの損失をゼロへ',
    'pain.sub': '手書きメモや録音フォルダ探しから脱却し、音声根拠ベースの確実な受発注へ切り替えます。',
    'pain.beforeBadge': 'これまでの電話注文現場',
    'pain.afterBadge': 'アチャ導入後',
    'pain.b1': '「リアバンパーを頼んだ」と食い違っても、大量の録音から該当ファイルを探し出せない',
    'pain.b2': '品番やナンバーが聞き取りづらく、毎回シークバーを手動で戻して聞き直す手間',
    'pain.b3': '午前のピーク時に在庫確認の折り返しや至急出荷が漏れ、取引先の信頼を損なう',
    'pain.a1': '最大20件を一括アップロードしヒント検索するだけで、逆方向発言（フロント等）と証拠文を即取得',
    'pain.a2': '文字起こし行のワンクリック反復とA-B区間リピート・倍速で聞き取れない箇所だけ正確に再確認',
    'pain.a3': '運営ダッシュボードが30分超の折り返し遅延・出荷進捗・誤出荷リスクを自動アラート',
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '現場スタッフが毎日使う6つの実務機能',
    'feat.sub': '部品商・整備工場のワークフローに最適化したアチャクラウドWebとアチャライトの主要機能です。',
    'feat.f1.title': '一括アップロード & 証拠通話検索',
    'feat.f1.desc': '最大20件の録音をまとめて投入しヒントを入力すると、類義語や前後・左右の逆発言まで検出し、該当秒数の再生と顧客向け証拠文コピーが可能です。',
    'feat.f1.tag': '誤発注トラブルを10秒で確認',
    'feat.f2.title': 'A-B区間リピート & 倍速コントロール',
    'feat.f2.desc': '雑音の多い通話でも3秒/5秒巻き戻し、0.75x〜1.5x再生速度、A-B区間反復とワンクリック文反復で品番・数量を正確に検証できます。',
    'feat.f2.tag': '音声タイムスタンプ完全連動',
    'feat.f3.title': '店舗運営ダッシュボード',
    'feat.f3.desc': '30分以上の折り返し遅延警報、当日出荷進捗率、返品・誤出荷追跡、常連取引先TOP5、8〜19時の時間帯別着信集中を一覧表示します。',
    'feat.f3.tag': '折り返し漏れ・出荷遅延を防止',
    'feat.f4.title': '月間・週間納期 & 祝日カレンダー',
    'feat.f4.desc': '通話・納期・出荷予定を祝日表示付きで月間/週間切替でき、予定が多い日も崩れず展開して注文カードへ直接移動できます。',
    'feat.f4.tag': 'PC・スマホ完全レスポンシブ',
    'feat.f5.title': '共有辞書 & 10業種用語パックマーケット',
    'feat.f5.desc': '自動車部品・輸入車・板金修理・消耗品など10パック（160語）を1クリック導入。自店独自の用語辞書も個人情報保護付きで蓄積できます。',
    'feat.f5.tag': '個人情報の自動ロック保護',
    'feat.f6.title': '常駐AIエージェント & 確認メッセージ作成',
    'feat.f6.desc': '画面右側のAIエージェントが通話要約、再確認リスト、顧客向け案内文の下書きを音声根拠付きで瞬時に生成します。',
    'feat.f6.tag': '根拠のない推測を防止',
    'howto.kicker': 'HOW IT WORKS',
    'howto.title': '今すぐ始められる4ステップ',
    'howto.sub': 'アチャライトは今すぐPCに導入し、チーム用クラウドWebはWaiting Listで優先招待を受けられます。',
    'howto.s1.title': 'アチャライト導入 (.exe・.dmg)',
    'howto.s1.desc': '会員登録なしでWindows(.exe)またはmacOS(.dmg)インストーラーを取得してすぐ起動できます。',
    'howto.s2.title': '録音ファイルを一括投入',
    'howto.s2.desc': 'mp3/m4a/wav録音ファイルを複数まとめてドラッグ＆ドロップし、用語辞書を選びます。',
    'howto.s3.title': '辞書補正 & 音声根拠を即確認',
    'howto.s3.desc': '155語の自動車基本辞書が現場用語を補正し、単語クリックで該当箇所の音声をすぐ再生できます。',
    'howto.s4.title': 'クラウドWeb Waiting List',
    'howto.s4.desc': 'チーム向け注文カード・ダッシュボード・AIエージェントをご希望の方はメール登録で優先招待をお届けします。',
    'final.title': 'チーム向けクラウドWebの公開を<br>いち早くお届けします。',
    'final.sub': 'メールアドレスをご登録いただくと順次ご招待いたします。お待ちの間、アチャライト(.exe・.dmg)は今すぐ無料でご利用いただけます。',
    'final.note': 'Windows 10/11(.exe)・Apple Silicon macOS(.dmg)オフライン版は初回起動時に814MBの音声モデルを1回取得します。',
    'footer.copy': '自動車部品・整備現場のための AI 電話注文ワークスペース',
    'footer.privacy': 'プライバシーポリシー',
    'footer.trial': '導入相談・トライアル',
  },
};

(function () {
  const CLEAN_AUTH_HASH_RE = /^#\/(login|signup|workspaces|verify|reset|password\/reset|invite\/[^?#]+|trial|terms|privacy)(\?.*)?$/;
  const APP_HASH_RE = /^#\/(calls|dashboard|calendar|vehicles|knowledge|board|today|live|upload|assistant|ask|glossary|customers|shipping|settings|help|more|admin)(\/|\?|$)/;
  function handoffAppHash() {
    if (location.protocol === 'file:') return false;
    const h = location.hash || '';
    if (CLEAN_AUTH_HASH_RE.test(h)) {
      location.replace(h.slice(1));
      return true;
    }
    if (APP_HASH_RE.test(h)) {
      location.replace('/app' + (location.search || '') + h);
      return true;
    }
    return false;
  }
  if (handoffAppHash()) return;
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('hashchange', handoffAppHash);
  }
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

  function detectLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q && DICT[q]) return q;
    try {
      const saved = localStorage.getItem('ahcha_intro_lang');
      if (saved && DICT[saved]) return saved;
    } catch { /* ignore storage errors */ }
    return 'ko';
  }

  async function detectRecommendedOs() {
    if (typeof navigator === 'undefined') return null;
    const ua = String(navigator.userAgent || navigator.platform || '');
    if (navigator.userAgentData && typeof navigator.userAgentData.getHighEntropyValues === 'function') {
      try {
        const hints = await navigator.userAgentData.getHighEntropyValues(['architecture', 'platform']);
        const platform = String(hints?.platform || navigator.userAgentData.platform || '');
        const arch = String(hints?.architecture || '').toLowerCase();
        if (/^win/i.test(platform)) return 'win';
        // Apple Silicon 전용 DMG이므로 ARM 아키텍처가 확실할 때만 추천 표시(Intel Mac 오추천 방지)
        if (/^mac/i.test(platform)) return arch === 'arm' ? 'mac' : null;
      } catch { /* fallback below */ }
    }
    if (/Win|Windows/i.test(ua)) return 'win';
    return null;
  }

  let currentLang = detectLang();
  let signedInAccount = null;
  let waitlistInFlight = false;

  async function highlightVisitorOs() {
    const os = await detectRecommendedOs();
    $$('[data-os-card]').forEach((el) => {
      el.classList.toggle('is-recommended', Boolean(os) && el.dataset.osCard === os);
    });
    $$('[data-os-badge]').forEach((el) => {
      el.hidden = !os || el.dataset.osBadge !== os;
    });
    $$('[data-os-tile]').forEach((el) => {
      el.classList.toggle('is-recommended', Boolean(os) && el.dataset.osTile === os);
    });
  }

  function applyAuthCtas() {
    if (!signedInAccount?.user) return;
    const t = DICT[currentLang] || DICT.ko;
    const hasWorkspace = Boolean(signedInAccount.access && !signedInAccount.access.demo);
    const secondaryHref = hasWorkspace ? '/#/' : '/workspaces';
    const secondaryLabel = hasWorkspace ? t['cta.openWorkspace'] : t['cta.switchWorkspace'];
    $$('[data-auth-secondary]').forEach((el) => {
      el.href = secondaryHref;
      el.textContent = secondaryLabel;
    });
  }

  function applyLang(lang) {
    if (!DICT[lang]) return;
    currentLang = lang;
    try { localStorage.setItem('ahcha_intro_lang', lang); } catch { /* ignore */ }
    const t = DICT[lang];
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
    $$('[data-product]').forEach((el) => {
      el.textContent = lang === 'ko' ? CONFIG.productName : lang === 'ja' ? 'アチャ' : 'Ahcha';
    });
    $$('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      const val = t[key];
      if (!val) return;
      if (val.includes('<br>')) {
        el.textContent = '';
        val.split('<br>').forEach((part, idx) => {
          if (idx > 0) el.appendChild(document.createElement('br'));
          el.appendChild(document.createTextNode(part));
        });
      } else {
        el.textContent = val;
      }
    });
    $$('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      if (t[key]) el.placeholder = t[key];
    });
    $$('[data-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });
    $$('[data-waitlist-status]').forEach((box) => {
      if (!box.hidden && box.dataset?.statusKey && t[box.dataset.statusKey]) {
        box.textContent = t[box.dataset.statusKey];
      }
    });
    $$('[data-waitlist-form]').forEach((form) => {
      const btn = form.querySelector('button[type="submit"]');
      if (btn) btn.textContent = waitlistInFlight ? t['wl.submitting'] : t['wl.submit'];
    });
    const privacyAnchor = lang === 'en' ? '#en' : lang === 'ja' ? '#ja' : '#waitlist-privacy';
    $$('[data-privacy-link]').forEach((link) => {
      link.href = '/intro/privacy.html' + privacyAnchor;
    });
    applyAuthCtas();
  }

  $$('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
  });

  // Waiting List email signup forms (Hero & Footer)
  const isValidEmail = (value) => {
    if (typeof value !== 'string' || value.length < 5 || value.length > 254) return false;
    const parts = value.split('@');
    if (parts.length !== 2) return false;
    const [local, domain] = parts;
    if (!local || local.length > 64 || !domain || domain.length > 253) return false;
    if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
    if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
    const labels = domain.split('.');
    if (labels.length < 2) return false;
    for (const label of labels) {
      if (!label || label.length > 63) return false;
      if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label)) return false;
    }
    return /^(?:[A-Za-z]{2,63}|xn--[A-Za-z0-9-]{1,58}[A-Za-z0-9])$/.test(labels[labels.length - 1]);
  };
  const waitlistForms = $$('[data-waitlist-form]');
  const waitlistControls = waitlistForms.map((f) => ({
    form: f,
    emailInput: f.querySelector('input[name="email"]'),
    consentInput: f.querySelector('input[name="consent"]'),
    submitBtn: f.querySelector('button[type="submit"]'),
  }));
  const setWaitlistBusy = (busy, t) => {
    waitlistControls.forEach(({ emailInput, consentInput, submitBtn }) => {
      if (emailInput) emailInput.disabled = busy;
      if (consentInput) consentInput.disabled = busy;
      if (submitBtn) {
        submitBtn.disabled = busy;
        submitBtn.textContent = busy ? t['wl.submitting'] : t['wl.submit'];
      }
    });
  };
  const mapWaitlistErrorKey = (code, status) => {
    if (code === 'bad_email' || code === 'bad_input') return 'wl.errEmail';
    if (code === 'consent_required') return 'wl.errConsent';
    if (code === 'rate_limited' || status === 429) return 'wl.errRateLimit';
    return 'wl.errServer';
  };
  waitlistForms.forEach((form) => {
    // JS 초기화 후에만 커스텀 유효성 검증과 제출 버튼을 활성화(JS 비활성 시 GET 노출 방지)
    form.noValidate = true;
    const initBtn = form.querySelector('button[type="submit"]');
    if (initBtn) initBtn.disabled = false;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (waitlistInFlight) return;
      const t = DICT[currentLang] || DICT.ko;
      const emailInput = form.querySelector('input[name="email"]');
      const consentInput = form.querySelector('input[name="consent"]');
      const hpInput = form.querySelector('input[name="website"]');
      const statusBox = form.querySelector('[data-waitlist-status]');
      const showStatusKey = (key, isError) => {
        if (!statusBox) return;
        const dict = DICT[currentLang] || DICT.ko;
        if (statusBox.dataset) statusBox.dataset.statusKey = key;
        statusBox.textContent = dict[key] || dict['wl.errServer'];
        statusBox.classList.toggle('is-error', Boolean(isError));
        statusBox.hidden = false;
      };
      const email = String(emailInput?.value || '').trim();
      if (!isValidEmail(email)) {
        showStatusKey('wl.errEmail', true);
        emailInput?.focus?.();
        return;
      }
      if (!consentInput?.checked) {
        showStatusKey('wl.errConsent', true);
        consentInput?.focus?.();
        return;
      }
      waitlistInFlight = true;
      setWaitlistBusy(true, t);
      if (statusBox) {
        statusBox.hidden = true;
        if (statusBox.dataset) delete statusBox.dataset.statusKey;
      }
      try {
        const res = await fetch('/api/waitlist', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            consent: true,
            lang: currentLang,
            source: form.dataset.source || 'landing',
            website: String(hpInput?.value || ''),
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showStatusKey(mapWaitlistErrorKey(data.error, res.status), true);
          return;
        }
        if (emailInput) emailInput.value = '';
        if (consentInput) consentInput.checked = false;
        showStatusKey('wl.success', false);
      } catch {
        showStatusKey('wl.errServer', true);
      } finally {
        waitlistInFlight = false;
        setWaitlistBusy(false, DICT[currentLang] || DICT.ko);
      }
    });
  });

  // Pitch video custom play overlay (starts with sound on user gesture)
  const video = $('#pitchVideo');
  const overlay = $('#pitchOverlay');
  if (video && overlay) {
    overlay.addEventListener('click', () => {
      overlay.hidden = true;
      video.muted = false;
      void video.play().catch(() => {
        video.muted = true;
        void video.play().catch(() => { overlay.hidden = false; });
      });
    });
    video.addEventListener('play', () => { overlay.hidden = true; });
    video.addEventListener('ended', () => { overlay.hidden = false; });
  }

  $$('a[href="#pitch-video"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (video && video.paused) {
        setTimeout(() => {
          if (overlay && !overlay.hidden) overlay.click();
        }, 350);
      }
    });
  });

  highlightVisitorOs();
  applyLang(currentLang);

  // If user is already logged in, upgrade secondary Login CTA to Open Workspace.
  if (location.protocol !== 'file:') {
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((meData) => {
        if (meData?.user) {
          signedInAccount = meData;
          applyAuthCtas();
        }
      });
  }
})();
