// 아차 다국어 서비스 소개 · 피칭 영상 랜딩 페이지 동작 (KO / EN / JA · CSP script-src 'self' 준수)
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
    'nav.features': '핵심 기능',
    'nav.howto': '사용 방법',
    'nav.start': '시작하기',
    'cta.login': '로그인',
    'cta.signupShort': '무료 시작',
    'cta.googleOneSec': 'Google로 1초 만에 시작하기',
    'cta.startFree': '10초 만에 무료 가입하기',
    'cta.loginAccount': '로그인',
    'cta.watchPitch': '▶ 30초 피칭 영상 보기',
    'cta.createWorkspace': '지금 내 매장 작업공간 만들기',
    'cta.signupBig': '무료 회원가입하고 바로 시작',
    'cta.trialInquiry': '도입 문의 · 무료 체험 신청',
    'cta.openWorkspace': '내 작업공간 열기',
    'cta.switchWorkspace': '작업공간 선택',
    'hero.eyebrow': '자동차 부품 · 정비 실무 AI 전화 주문 워크스페이스',
    'hero.title': '걸려온 주문 전화,<br>놓치지 않고 주문서와 원음 근거로.',
    'hero.sub': '앞범퍼·뒷범퍼 오주문 분쟁부터 밀린 콜백, 현장 은어까지. 녹음만 올리면 AI가 주문 카드와 타임스탬프 원음 근거를 즉시 정리합니다.',
    'trust.instant': '가입 즉시 내 작업공간 생성',
    'trust.private': '가짜 데이터 없는 매장 전용 DB',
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
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '현장 실무자가 매일 쓰는 6가지 핵심 기능',
    'feat.sub': '부품 대리점·정비공장 실무 워크플로에 맞춰 설계된 모든 기능을 로그인 즉시 사용할 수 있습니다.',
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
    'howto.title': '설치 없이 4단계로 바로 시작하는 사용 방법',
    'howto.sub': '복잡한 도입 절차 없이 웹 브라우저에서 가입하고 녹음 파일을 올리기만 하면 됩니다.',
    'howto.s1.title': '30초 회원가입 & 매장 생성',
    'howto.s1.desc': '이메일(또는 Google)로 가입하고 매장 이름을 입력하면, 가짜 데이터가 전혀 없는 내 매장 전용 비공개 작업공간이 즉시 열립니다.',
    'howto.s2.title': '실시간 녹음 또는 대량 업로드',
    'howto.s2.desc': '통화 중 바로 받아쓰거나, 휴대폰·녹음기에 쌓인 mp3/m4a/wav 파일을 최대 20개까지 한 번에 끌어다 올립니다.',
    'howto.s3.title': '주문 카드 확인 & 구간 반복',
    'howto.s3.desc': '자동 정리된 차종·부품·수량을 확인하고, 분쟁이나 애매한 발음은 힌트 검색과 A-B 구간 반복으로 원음을 즉시 검증합니다.',
    'howto.s4.title': '출고 확정 & 운영 현황 점검',
    'howto.s4.desc': '확정·출고 처리 후 운영 현황 대시보드와 캘린더에서 30분+ 콜백 지연과 긴급 납기를 누락 없이 관리합니다.',
    'final.title': '오늘 걸려온 주문 전화부터<br>확실한 원음 근거로 남기세요.',
    'final.sub': '가입 즉시 비공개 작업공간이 생성됩니다. 팀원 초대, 용어팩 설치, 분쟁 녹음 찾기까지 지금 바로 써보세요.',
    'final.note': '별도 프로그램 설치 불필요 · PC·모바일 브라우저 지원 · 언제든 데이터 JSON 내보내기 가능',
    'footer.copy': '자동차 부품·정비 실무 전화 주문 AI 워크스페이스',
    'footer.privacy': '개인정보 처리방침',
    'footer.trial': '무료 체험 신청',
  },
  en: {
    pageTitle: 'Ahcha — Turn Phone Orders Into Verified Order Cards & Audio Proof',
    skip: 'Skip to main content',
    'nav.video': 'Pitch Video',
    'nav.features': 'Features',
    'nav.howto': 'How It Works',
    'nav.start': 'Get Started',
    'cta.login': 'Log In',
    'cta.signupShort': 'Start Free',
    'cta.googleOneSec': 'Continue with Google (1s)',
    'cta.startFree': 'Sign Up Free (10s)',
    'cta.loginAccount': 'Log In',
    'cta.watchPitch': '▶ Watch 30s Pitch Video',
    'cta.createWorkspace': 'Create Your Shop Workspace Now',
    'cta.signupBig': 'Sign Up Free & Launch Now',
    'cta.trialInquiry': 'Enterprise / Pilot Inquiry',
    'cta.openWorkspace': 'Open My Workspace',
    'cta.switchWorkspace': 'Workspaces',
    'hero.eyebrow': 'AI Phone-Order Workspace for Auto Parts & Repair Shops',
    'hero.title': 'Every phone order captured<br>with timestamped audio proof.',
    'hero.sub': 'End front-vs-rear bumper disputes, missed callbacks, and shop-slang mistakes. Drop in call recordings and get structured order cards with exact audio evidence in seconds.',
    'trust.instant': 'Instant private workspace on signup',
    'trust.private': 'Zero dummy data — dedicated shop DB',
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
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '6 production tools built for real counter staff',
    'feat.sub': 'Designed around auto parts dealers and repair shops — ready to use the moment you sign up.',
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
    'howto.title': 'Go live in 4 simple steps — no install required',
    'howto.sub': 'Sign up right in your browser, create your private shop workspace, and start organizing real orders immediately.',
    'howto.s1.title': 'Sign Up & Name Your Shop (30s)',
    'howto.s1.desc': 'Register with email (or Google) and enter your shop name to launch a clean, private workspace with zero dummy calls.',
    'howto.s2.title': 'Record Live or Batch Upload',
    'howto.s2.desc': 'Transcribe calls live or drag-and-drop up to 20 mp3/m4a/wav recordings at once with an optional search hint.',
    'howto.s3.title': 'Verify Order Cards & Loop Audio',
    'howto.s3.desc': 'Review extracted vehicle, parts, and due dates — use hint search and A-B loop to double-check any unclear phrase.',
    'howto.s4.title': 'Ship & Track Live Operations',
    'howto.s4.desc': 'Confirm shipments and monitor overdue callbacks, urgent deadlines, and return disputes from the Operations Dashboard.',
    'final.title': 'Turn today’s phone orders into<br>airtight records and audio proof.',
    'final.sub': 'Your private workspace is provisioned instantly upon signup. Invite teammates, install glossary packs, and verify calls today.',
    'final.note': 'No desktop installer needed · Works on PC & mobile browsers · Full JSON data export anytime',
    'footer.copy': 'AI Phone-Order Workspace for Auto Parts & Repair Operations',
    'footer.privacy': 'Privacy Policy',
    'footer.trial': 'Request Pilot',
  },
  ja: {
    pageTitle: 'アチャ(Ahcha) — 電話注文を注文書と音声根拠へ自動整理',
    skip: '本文へスキップ',
    'nav.video': 'ピッチ動画',
    'nav.features': '主な機能',
    'nav.howto': '使い方',
    'nav.start': 'はじめる',
    'cta.login': 'ログイン',
    'cta.signupShort': '無料で始める',
    'cta.googleOneSec': 'Googleで1秒スタート',
    'cta.startFree': '10秒で無料登録',
    'cta.loginAccount': 'ログイン',
    'cta.watchPitch': '▶ 30秒ピッチ動画を見る',
    'cta.createWorkspace': '今すぐ店舗ワークスペースを作成',
    'cta.signupBig': '無料会員登録してすぐ開始',
    'cta.trialInquiry': '導入相談・トライアル申請',
    'cta.openWorkspace': 'マイワークスペースを開く',
    'cta.switchWorkspace': 'ワークスペース切替',
    'hero.eyebrow': '自動車部品・整備現場のための AI 電話注文ワークスペース',
    'hero.title': 'かかってきた注文電話を、<br>注文書と音声根拠として即座に整理。',
    'hero.sub': '前後バンパーの誤発注トラブルから折り返し漏れ、現場用語まで。録音を入れるだけで注文カードと発言タイムスタンプが数秒で完成します。',
    'trust.instant': '登録直後に専用ワークスペース作成',
    'trust.private': 'ダミーデータなしの完全専用DB',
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
    'feat.kicker': 'CORE CAPABILITIES',
    'feat.title': '現場スタッフが毎日使う6つの実務機能',
    'feat.sub': '部品商・整備工場のワークフローに最適化した全機能をログイン後すぐにご利用いただけます。',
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
    'howto.title': 'インストール不要、4ステップですぐ開始',
    'howto.sub': 'ブラウザで会員登録して録音ファイルをドラッグ＆ドロップするだけで使い始められます。',
    'howto.s1.title': '30秒で会員登録 & 店舗作成',
    'howto.s1.desc': 'メール（またはGoogle）で登録し店舗名を入力すると、ダミーデータ0件の専用ワークスペースが即座に開きます。',
    'howto.s2.title': 'リアルタイム録音 / 一括アップロード',
    'howto.s2.desc': '通話中のリアルタイム文字起こし、またはmp3/m4a/wav録音ファイル最大20件の一括アップロードに対応します。',
    'howto.s3.title': '注文カード確認 & 区間リピート検証',
    'howto.s3.desc': '抽出された車種・部品・数量を確認し、聞き取りづらい箇所はヒント検索とA-Bリピートで音声を即確認します。',
    'howto.s4.title': '出荷確定 & 運営状況チェック',
    'howto.s4.desc': '確定・出荷後は運営ダッシュボードとカレンダーで30分超の遅延や至急納期を漏れなく管理します。',
    'final.title': '今日の注文電話から、<br>確かな音声根拠として残しましょう。',
    'final.sub': '登録と同時に非公開ワークスペースが開設されます。チーム招待・用語パック導入・証拠検索を今すぐお試しください。',
    'final.note': 'アプリインストール不要 · PC/スマホブラウザ対応 · いつでもJSONデータ出力可能',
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

  let currentLang = detectLang();
  let signedInAccount = null;

  function applyAuthCtas() {
    if (!signedInAccount?.user) return;
    const t = DICT[currentLang] || DICT.ko;
    const hasWorkspace = Boolean(signedInAccount.access && !signedInAccount.access.demo);
    const primaryHref = hasWorkspace ? '/#/' : '/workspaces';
    const primaryLabel = hasWorkspace ? t['cta.openWorkspace'] : t['cta.switchWorkspace'];
    $$('[data-auth-primary]').forEach((el) => {
      el.href = primaryHref;
      el.textContent = primaryLabel;
    });
    $$('[data-auth-secondary]').forEach((el) => {
      el.href = '/workspaces';
      el.textContent = t['cta.switchWorkspace'];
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
    $$('[data-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
    });
    applyAuthCtas();
  }

  $$('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => applyLang(btn.dataset.lang));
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

  // Smooth jump to video & auto-play when clicking "Watch Pitch Video"
  $$('a[href="#pitch-video"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (video && video.paused) {
        setTimeout(() => {
          if (overlay && !overlay.hidden) overlay.click();
        }, 350);
      }
    });
  });

  applyLang(currentLang);

  // If user is already logged in, upgrade Signup/Login CTAs to Open Workspace.
  // Otherwise, enable 1-click Google Start CTA when server Google OIDC is configured.
  if (location.protocol !== 'file:') {
    Promise.all([
      fetch('/api/auth/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/auth/google/config', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([meData, googleCfg]) => {
      if (meData?.user) {
        signedInAccount = meData;
        applyAuthCtas();
        return;
      }
      if (!googleCfg?.enabled) return;
      const googleButtons = $$('[data-google-start]');
      const errorBoxes = $$('[data-google-error]');
      let googleStartInFlight = false;
      const resetGoogleButtons = () => {
        googleStartInFlight = false;
        googleButtons.forEach((b) => { b.disabled = false; });
      };
      window.addEventListener('pageshow', (event) => {
        if (event.persisted) resetGoogleButtons();
      });
      googleButtons.forEach((btn) => {
        btn.hidden = false;
        btn.addEventListener('click', async () => {
          if (googleStartInFlight) return;
          googleStartInFlight = true;
          googleButtons.forEach((b) => { b.disabled = true; });
          errorBoxes.forEach((box) => { box.hidden = true; box.textContent = ''; });
          const localErrBox = btn.closest('section')?.querySelector('[data-google-error]') || $('#introGoogleError');
          try {
            const res = await fetch('/api/auth/google/start', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: '{}',
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.authorizationUrl) throw new Error(data.message || 'Google 로그인을 시작하지 못했습니다.');
            const destination = new URL(data.authorizationUrl);
            if (destination.origin !== 'https://accounts.google.com' || destination.pathname !== '/o/oauth2/v2/auth') {
              throw new Error('Google 로그인 주소를 확인할 수 없습니다.');
            }
            location.assign(destination);
          } catch (err) {
            resetGoogleButtons();
            if (localErrBox) {
              localErrBox.textContent = err.message || 'Google 로그인을 시작하지 못했습니다.';
              localErrBox.hidden = false;
            }
          }
        });
      });
    });
  }
})();
