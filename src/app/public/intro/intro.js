// 아차 다국어 메인 랜딩 · 아차 라이트(.exe/.dmg) 다운로드 · Waiting List 동작 (KO / EN / JA · CSP script-src 'self' 준수)
const CONFIG = {
  productName: '아차',
  contactUrl: 'https://www.instagram.com/acha_lab_/',
  // 체험 신청 안내 정책 문구(회귀 테스트 계약 유지): 확인 메일은 자동 발송되지 않으며, 별도 안내 후 처리됩니다.
  trialNotice: '확인 메일은 자동 발송되지 않으며, 팀 검토 후 안내드립니다.',
};

const DICT = {
  ko: {
    pageTitle: '아차 — 전화 주문을 주문서와 원음 근거로',
    skip: '본문으로 건너뛰기',
    'nav.video': '피칭 영상',
    'nav.parts': '부품 전문가',
    'nav.features': '핵심 기능',
    'nav.howto': '사용 방법',
    'nav.waitlist': 'Waiting List',
    'cta.login': '로그인',
    'cta.loginAccount': '기존 계정 로그인',
    'cta.watchPitch': '▶ 30초 피칭 영상 보기',
    'cta.trialInquiry': '도입 문의 · 무료 체험 신청',
    'cta.openWorkspace': '내 작업공간 열기',
    'cta.switchWorkspace': '작업공간 선택',
    'hero.eyebrow': '자동차 부품 · 정비 실무 AI 전화 주문 워크스페이스',
    'hero.title': '걸려온 주문 전화,<br>놓치지 않고 주문서와 원음 근거로.',
    'hero.sub': '앞범퍼·뒷범퍼 오주문 분쟁부터 밀린 콜백, 현장 은어까지. 녹음만 올리면 AI가 주문 카드와 타임스탬프 원음 근거를 즉시 정리합니다.',
    'dl.compactLabel': 'PC 앱 바로 받기 (v0.2.1)',
    'dl.recommended': '추천',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'dl.winLiteShort': '아차 라이트 (.exe · 17MB)',
    'dl.compactNote': '오프라인 앱(.exe · Apple Silicon .dmg)은 첫 실행 시 814MB 모델 1회 다운로드 · 아차 라이트(17MB)는 음성이 외부 NVIDIA API로 전송되므로 가짜 녹음·시연 전용(실제 고객 통화 금지)',
    'dl.installGuide': 'Windows · macOS 첫 실행 설치 안내',
    'dl.installNote': '설치 참고: Windows에서 「PC 보호」 창이 뜨면 ‘추가 정보 → 실행’을 눌러주세요. macOS 테스트본(Apple Silicon 전용)은 Apple 첫 실행 안내(시스템 설정 → 개인정보 보호 및 보안 → 확인 없이 열기)에 따라 실행할 수 있습니다.',
    'lite.releaseNotes': 'v0.2.1 릴리스 노트',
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
    'trust.lite': 'PC 앱 회원가입 없이 무료 다운로드',
    'trust.glossary': '155개 자동차 부품 기본 단어장 기본 탑재',
    'trust.multilang': '한국어 · English · 日本語 지원',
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
    'parts.kicker': 'PARTS EXPERT · 가짜 예시',
    'parts.title': '통화 원음 들으면서,<br>차대번호로 부품 찾기까지 한 번에.',
    'parts.sub': '상담 주문 접수(음성) → 원음 다시 듣기 → 부품 전문가에게 차대번호로 물어보며 좌/우·세부 부품을 확인하는 흐름을 가짜 예시로 직접 눌러보세요.',
    'parts.sampleBadge': '가짜 시연 예시 · Synthetic Preview',
    'parts.flowTitle': '음성 접수부터 품번·도면 확인까지',
    'parts.s1.t': '상담 주문 접수 (음성)',
    'parts.s1.d': '“세단 2020년식 뒤쪽 브레이크 패드랑 캘리퍼 좀 봐주세요. 차대번호는 AAA******00000001입니다.”',
    'parts.s1.time': '원음 타임스탬프 예시 · 00:18',
    'parts.s2.t': '차대번호 자동 마스킹 · 차량 확인',
    'parts.s2.d': '17자리 차대번호를 넣으면 화면에서는 가운데 6자리를 자동 가리고(AAA******00000001) 차량·연식을 확인합니다.',
    'parts.s3.t': '좌/우 보기 선택 → 품번 · 도면 확인',
    'parts.s3.d': '운전석(좌)·조수석(우)처럼 헷갈리는 부품은 선택 단추로 짚어 오주문을 줄이고 품번과 도면 위치를 확인합니다.',
    'parts.disclaimer': '※ 표시된 차대번호·차량·품번·도면은 모두 가짜 시연 예시입니다. 실제 차대번호 조회 및 도면 확인은 데모가 아닌 워크스페이스에 로그인한 허용 계정에서 동작합니다.',
    'parts.ariaChoices': '부품 보기 선택',
    'parts.ariaDiagram': '뒤쪽 브레이크 도면 예시',
    'parts.chatTitle': '부품 전문가',
    'parts.carBadge': '세단 2020년식 (가짜 예시) · 차대번호 확인',
    'parts.reset': '기본 선택으로',
    'parts.m1': '조회했습니다. 세단 2020년식 (가짜 예시 · 2020-03 생산) 기준으로 찾아 드리겠습니다. 어떤 부품이 필요하신가요?',
    'parts.m2': '뒤쪽 브레이크 패드랑 캘리퍼',
    'parts.m3': '뒤쪽에 필요한 부품을 모두 골라 주세요. 캘리퍼는 좌측(운전석 쪽)과 우측(조수석 쪽)이 따로입니다.',
    'parts.c.pad': '뒤쪽 브레이크 패드 세트',
    'parts.c.lh': '뒤 좌측 캘리퍼 (운전석 쪽)',
    'parts.c.rh': '뒤 우측 캘리퍼 (조수석 쪽)',
    'parts.tag.rear': '뒤쪽 세트',
    'parts.tag.lh': '좌측(운전석)',
    'parts.tag.rh': '우측(조수석)',
    'parts.note.pad': '가짜 예시 품번 · 좌/우 4매 1세트 구성',
    'parts.note.lh': '가짜 예시 품번 · 뒤 차축 운전석 방향',
    'parts.note.rh': '가짜 예시 품번 · 뒤 차축 조수석 방향',
    'parts.empty': '위 보기에서 필요한 부품을 눌러 가짜 예시 품번과 도면 위치를 확인해 보세요.',
    'parts.diagramTitle': '가짜 예시 도면 위치 미리보기',
    'parts.summaryInit': '2개 선택됨',
    'parts.summaryCount': '{n}개 선택됨',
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
    'footer.status': '서비스 상태',
  },
  en: {
    pageTitle: 'Ahcha — Phone Orders with Timestamped Audio Proof',
    skip: 'Skip to main content',
    'nav.video': 'Pitch Video',
    'nav.parts': 'Parts Expert',
    'nav.features': 'Features',
    'nav.howto': 'How It Works',
    'nav.waitlist': 'Waiting List',
    'cta.login': 'Log In',
    'cta.loginAccount': 'Log In',
    'cta.watchPitch': '▶ Watch 30s Pitch Video',
    'cta.trialInquiry': 'Enterprise / Pilot Inquiry',
    'cta.openWorkspace': 'Open Workspace',
    'cta.switchWorkspace': 'Workspaces',
    'hero.eyebrow': 'AI Phone-Order Workspace for Auto Parts & Repair Shops',
    'hero.title': 'Every phone order captured<br>with timestamped audio proof.',
    'hero.sub': 'End front-vs-rear bumper disputes, missed callbacks, and shop-slang mistakes. Drop in call recordings and get structured order cards with exact audio evidence in seconds.',
    'dl.compactLabel': 'Desktop App (v0.2.1)',
    'dl.recommended': 'Best fit',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'dl.winLiteShort': 'Ahcha Lite (.exe · 17MB)',
    'dl.compactNote': 'Offline apps (.exe · Apple Silicon .dmg) download an 814MB model once on first launch · Ahcha Lite (17MB) sends audio externally via your NVIDIA API key — synthetic/demo recordings only (do not use real customer calls)',
    'dl.installGuide': 'Windows & macOS first-run install guide',
    'dl.installNote': 'Install note: On Windows SmartScreen, click "More info → Run anyway". On macOS Apple Silicon preview builds, try opening the app once, then go to System Settings → Privacy & Security → Open Anyway.',
    'lite.releaseNotes': 'v0.2.1 Release Notes',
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
    'trust.lite': 'Free desktop app download — no signup',
    'trust.glossary': '155 built-in auto parts glossary terms',
    'trust.multilang': 'Korean · English · Japanese UI',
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
    'parts.kicker': 'PARTS EXPERT · SYNTHETIC PREVIEW',
    'parts.title': 'Replay the call,<br>pinpoint parts by VIN in one flow.',
    'parts.sub': 'Click through this synthetic preview of how counter staff move from voice order intake to audio replay and guided VIN parts lookup.',
    'parts.sampleBadge': 'Synthetic Example · Fake Demo Data',
    'parts.flowTitle': 'From voice order to part number & diagram',
    'parts.s1.t': 'Voice Order Intake',
    'parts.s1.d': '“Check rear brake pads and caliper for a 2020 Sedan. VIN is AAA******00000001.”',
    'parts.s1.time': 'Sample audio timestamp · 00:18',
    'parts.s2.t': 'Auto-Masked VIN & Spec Check',
    'parts.s2.d': 'Middle 6 characters are masked on screen (AAA******00000001) while identifying the vehicle model and build spec.',
    'parts.s3.t': 'Left / Right Choice → Part & Diagram',
    'parts.s3.d': 'Guided side selection (driver LH vs. passenger RH) prevents wrong-side shipments before copying part numbers.',
    'parts.disclaimer': '* All VINs, vehicle specs, part numbers, and diagram sketches shown here are synthetic demo examples. Live VIN lookup and diagram inspection work for allowlisted signed-in accounts in a non-demo workspace.',
    'parts.ariaChoices': 'Select rear brake parts',
    'parts.ariaDiagram': 'Synthetic rear brake diagram preview',
    'parts.chatTitle': 'Parts Expert',
    'parts.carBadge': '2020 Sedan (Demo) · VIN Verified',
    'parts.reset': 'Reset',
    'parts.m1': 'Vehicle found: 2020 Sedan (Synthetic Example · Built 2020-03). Which parts do you need?',
    'parts.m2': 'Rear brake pads and caliper',
    'parts.m3': 'Select all rear parts needed. Calipers are ordered separately for Left (Driver) and Right (Passenger).',
    'parts.c.pad': 'Rear Brake Pad Set',
    'parts.c.lh': 'Rear Left Caliper (Driver)',
    'parts.c.rh': 'Rear Right Caliper (Passenger)',
    'parts.tag.rear': 'Rear Set',
    'parts.tag.lh': 'Left (LH)',
    'parts.tag.rh': 'Right (RH)',
    'parts.note.pad': 'Demo part # · 4-pad rear axle set',
    'parts.note.lh': 'Demo part # · Rear driver side',
    'parts.note.rh': 'Demo part # · Rear passenger side',
    'parts.empty': 'Click any part choice above to preview synthetic part cards and diagram highlights.',
    'parts.diagramTitle': 'Synthetic Diagram Highlight Preview',
    'parts.summaryInit': '2 selected',
    'parts.summaryCount': '{n} selected',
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
    'footer.status': 'Service Status',
  },
  ja: {
    pageTitle: 'アチャ(Ahcha) — 注文電話をそのまま注文書と音声根拠へ',
    skip: '本文へスキップ',
    'nav.video': 'ピッチ動画',
    'nav.parts': '部品エキスパート',
    'nav.features': '主な機能',
    'nav.howto': '使い方',
    'nav.waitlist': 'Waiting List',
    'cta.login': 'ログイン',
    'cta.loginAccount': '既存アカウントログイン',
    'cta.watchPitch': '▶ 30秒ピッチ動画を見る',
    'cta.trialInquiry': '導入相談・トライアル申請',
    'cta.openWorkspace': 'ワークスペースを開く',
    'cta.switchWorkspace': 'ワークスペース切替',
    'hero.eyebrow': '自動車部品・整備現場のための AI 電話注文ワークスペース',
    'hero.title': 'かかってきた注文電話を、<br>注文書と音声根拠として即座に整理。',
    'hero.sub': '前後バンパーの誤発注トラブルから折り返し漏れ、現場用語まで。録音を入れるだけで注文カードと発言タイムスタンプが数秒で完成します。',
    'dl.compactLabel': 'PCアプリ無料取得 (v0.2.1)',
    'dl.recommended': '推奨',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'dl.winLiteShort': 'アチャライト (.exe · 17MB)',
    'dl.compactNote': 'オフライン版(.exe・Apple Silicon .dmg)は初回814MBモデルを1回取得 · アチャライト(17MB)は音声が外部NVIDIA APIへ送信されるため合成音声・デモ専用（実通話不可）',
    'dl.installGuide': 'Windows・macOS 初回起動インストール案内',
    'dl.installNote': 'インストール案内: Windowsの保護画面が出た場合は「詳細情報 → 実行」を選択してください。macOSテスト版（Apple Silicon専用）は一度アプリを開いた後、「システム設定 → プライバシーとセキュリティ → このまま開く」から許可してください。',
    'lite.releaseNotes': 'v0.2.1 リリースノート',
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
    'trust.lite': '会員登録なしでPCアプリ無料ダウンロード',
    'trust.glossary': '自動車部品 155語の基本辞書を標準搭載',
    'trust.multilang': '한국어 · English · 日本語 対応',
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
    'parts.kicker': 'PARTS EXPERT · デモ用ダミー例',
    'parts.title': '通話音声を聞きながら、<br>車台番号で部品特定までワンストップ。',
    'parts.sub': '電話注文の受付（音声）→ 音声の聞き直し → 部品エキスパートに車台番号で左右・詳細部品を確認する流れをダミー例でお試しいただけます。',
    'parts.sampleBadge': 'デモ用ダミーデータ · Synthetic Preview',
    'parts.flowTitle': '音声受付から品番・図面位置の確認まで',
    'parts.s1.t': '音声での注文受付',
    'parts.s1.d': '「セダン2020年式のリアブレーキパッドとキャリパーをお願いします。車台番号は AAA******00000001 です。」',
    'parts.s1.time': '音声タイムスタンプ例 · 00:18',
    'parts.s2.t': '車台番号の自動マスク・車種確認',
    'parts.s2.d': '17桁の車台番号は画面上で中央6文字を自動マスク（AAA******00000001）して車種・年式を確認します。',
    'parts.s3.t': '左右の選択 → 品番・図面位置を確認',
    'parts.s3.d': '運転席側（左）・助手席側（右）などの取り違えを選択ボタンで防ぎ、品番と図面位置を確認できます。',
    'parts.disclaimer': '※ 表示の車台番号・車両・品番・図面はすべてデモ用ダミー例です。実際の車台番号照会および図面確認は、デモ以外のワークスペースにログインした許可アカウントで動作します。',
    'parts.ariaChoices': 'リアブレーキ部品の選択',
    'parts.ariaDiagram': 'リアブレーキ図面のダミープレビュー',
    'parts.chatTitle': '部品エキスパート',
    'parts.carBadge': 'セダン 2020年式（ダミー例）・照会済み',
    'parts.reset': '初期選択に戻す',
    'parts.m1': '照会しました。セダン 2020年式（ダミー例・2020-03生産）基準でお探しします。どの部品が必要ですか？',
    'parts.m2': 'リアのブレーキパッドとキャリパー',
    'parts.m3': 'リアに必要な部品をすべて選んでください。キャリパーは左側（運転席側）と右側（助手席側）で別品番です。',
    'parts.c.pad': 'リア ブレーキパッドセット',
    'parts.c.lh': 'リア左 キャリパー（運転席側）',
    'parts.c.rh': 'リア右 キャリパー（助手席側）',
    'parts.tag.rear': 'リアセット',
    'parts.tag.lh': '左側 (LH)',
    'parts.tag.rh': '右側 (RH)',
    'parts.note.pad': 'ダミー品番 · リア左右4枚セット',
    'parts.note.lh': 'ダミー品番 · リア運転席側',
    'parts.note.rh': 'ダミー品番 · リア助手席側',
    'parts.empty': '上のボタンから部品を選ぶと、ダミー品番カードと図面ハイライトが表示されます。',
    'parts.diagramTitle': 'ダミー図面ハイライト プレビュー',
    'parts.summaryInit': '2点選択中',
    'parts.summaryCount': '{n}点選択中',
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
    'footer.status': 'サービス稼働状況',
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
    $$('[data-i18n-aria]').forEach((el) => {
      const key = el.dataset.i18nAria;
      if (t[key]) el.setAttribute('aria-label', t[key]);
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
    updatePartsDemoSummary();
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

  // Interactive Parts Expert synthetic preview (choice toggle + diagram highlight)
  const partsDemoRoot = $('[data-parts-demo]');
  const partsChoiceBtns = partsDemoRoot ? $$('[data-parts-choice]', partsDemoRoot) : [];
  const partsCards = partsDemoRoot ? $$('[data-parts-card]', partsDemoRoot) : [];
  const partsMarks = partsDemoRoot ? $$('[data-parts-mark]', partsDemoRoot) : [];
  const partsEmptyHint = partsDemoRoot ? $('[data-parts-empty]', partsDemoRoot) : null;
  const partsSummary = partsDemoRoot ? $('[data-parts-summary]', partsDemoRoot) : null;
  const partsResetBtn = partsDemoRoot ? $('[data-parts-reset]', partsDemoRoot) : null;
  const partsPicked = new Set(['pad', 'lh']);

  function updatePartsDemoSummary() {
    if (!partsSummary) return;
    const t = DICT[currentLang] || DICT.ko;
    partsSummary.textContent = (t['parts.summaryCount'] || '{n}개 선택됨').replace('{n}', String(partsPicked.size));
  }

  function renderPartsDemo() {
    if (!partsDemoRoot) return;
    partsChoiceBtns.forEach((btn) => {
      const id = btn.dataset.partsChoice;
      const on = partsPicked.has(id);
      btn.classList.toggle('is-picked', on);
      btn.setAttribute('aria-pressed', String(on));
      const check = btn.querySelector('.parts-choice-check');
      if (check) check.textContent = on ? '✓' : '+';
    });
    partsCards.forEach((card) => {
      card.hidden = !partsPicked.has(card.dataset.partsCard);
    });
    partsMarks.forEach((mark) => {
      mark.classList.toggle('is-active', partsPicked.has(mark.dataset.partsMark));
    });
    if (partsEmptyHint) partsEmptyHint.hidden = partsPicked.size > 0;
    updatePartsDemoSummary();
  }

  partsChoiceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.partsChoice;
      if (!id) return;
      if (partsPicked.has(id)) partsPicked.delete(id);
      else partsPicked.add(id);
      renderPartsDemo();
    });
  });
  if (partsResetBtn) {
    partsResetBtn.addEventListener('click', () => {
      partsPicked.clear();
      partsPicked.add('pad');
      partsPicked.add('lh');
      renderPartsDemo();
    });
  }

  highlightVisitorOs();
  renderPartsDemo();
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

// 첫 화면의 음성 파형(모양은 홈 화면과 같은 파일에서 온다)
import('/js/voice-wave.js').then(({ voiceWave }) => { document.getElementById('heroWave').innerHTML = voiceWave(96); }).catch(() => {});
