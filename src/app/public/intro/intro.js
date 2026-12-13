// 아차 다국어 메인 랜딩 · 아차 라이트(.exe/.dmg) 다운로드 · Waiting List 동작 (KO / EN / JA · CSP script-src 'self' 준수)
const CONFIG = {
  productName: '아차',
  contactUrl: 'https://www.instagram.com/acha_lab_/',
  // 체험 신청 안내 정책 문구(회귀 테스트 계약 유지): 확인 메일은 자동 발송되지 않으며, 별도 안내 후 처리됩니다.
  trialNotice: '확인 메일은 자동 발송되지 않으며, 팀 검토 후 안내드립니다.',
};

const DICT = {
  ko: {
    pageTitle: '아차, 전화 주문을 주문서로',
    skip: '본문으로 건너뛰기',
    'nav.video': '30초 영상',
    'nav.parts': '부품 찾기',
    'nav.features': '하는 일',
    'nav.howto': '쓰는 법',
    'nav.waitlist': '오픈 알림 받기',
    'cta.login': '로그인',
    'cta.loginAccount': '기존 계정 로그인',
    'cta.trialInquiry': '써 보고 싶어요',
    'cta.openWorkspace': '내 작업공간 열기',
    'cta.switchWorkspace': '작업공간 선택',
    'hero.title': '앞범퍼랬는데<br>뒷범퍼가 나갔다고요?',
    'hero.sub': '통화 녹음을 올려 두세요. 누가, 어떤 차에, 뭘 몇 개 시켰는지 아차가 적어 둡니다. 말이 서로 다르면 그 대목만 다시 들어 보면 됩니다.',
    'dl.win': 'Windows',
    'dl.mac': 'macOS',
    'dl.lite': '아차 라이트',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'wl.heroDesc': '이메일을 남겨 두시면 열리는 날 알려 드리겠습니다.',
    'wl.emailLabel': '이메일 주소',
    'wl.placeholder': '이메일 (예: owner@shop.co.kr)',
    'wl.submit': '알림 받기',
    'wl.submitting': '보내는 중…',
    'wl.consentText': '오픈 안내를 받으려고 이메일을 남기는 데 동의합니다.',
    'wl.errEmail': '이메일 주소를 다시 확인해 주세요.',
    'wl.errConsent': '동의 칸에 체크해 주세요.',
    'wl.errRateLimit': '잠깐 사이에 여러 번 눌렸습니다. 조금 뒤에 다시 해 주세요.',
    'wl.errServer': '지금은 등록이 안 됩니다. 조금 뒤에 다시 해 주세요.',
    'wl.success': '받아 두었습니다. 열리면 이 주소로 알려 드리겠습니다.',
    'video.caption': '30초 영상 보기 (소리 납니다)',
    'metrics.m1.desc': '녹음을 한 번에 올릴 수 있습니다.',
    'metrics.m2.desc': '데루등, 쇼바, 렘포더. 현장에서 쓰는 말을 모아 두었습니다.',
    'metrics.m3.desc': '넘게 다시 걸지 못한 전화는 따로 모아 보여 줍니다.',
    'pain.title': '이런 날, 있으셨죠',
    'pain.sub': '부품 가게에서 자주 나오는 세 장면입니다.',
    'pain.beforeBadge': '지금까지',
    'pain.afterBadge': '아차가 있으면',
    'pain.b1t': '“앞범퍼 시킨 적 없는데요”',
    'pain.b1': '어느 통화였는지부터 찾아야 합니다.',
    'pain.a1t': '“여기서 말씀하셨어요”',
    'pain.a1': '앞범퍼라고 치면 그 말이 나온 곳부터 들려줍니다.',
    'pain.b2t': '“칠칠 뭐라고요?”',
    'pain.b2': '품번 한 줄 때문에 처음부터 또 듣습니다.',
    'pain.a2t': '그 한 줄만 다시',
    'pain.a2': '눌러 두면 알아들을 때까지 천천히 되풀이합니다.',
    'pain.b3t': '“전화 주신다면서요”',
    'pain.b3': '바빠서 깜빡했고, 손님은 기다렸습니다.',
    'pain.a3t': '아직 안 건 전화 3통',
    'pain.a3': '30분이 지나면 눈에 띄게 올려 둡니다.',
    'parts.title': '왼쪽이에요, 오른쪽이에요?',
    'parts.sub': '헷갈리는 부품은 되물어 봅니다. 아래에서 직접 골라 보세요.',
    'parts.sampleBadge': '지어낸 예시',
    'parts.flowTitle': '통화 한 통에서 품번까지',
    'parts.s1.t': '전화로 들은 말',
    'parts.s1.d': '“세단 2020년식 뒤쪽 브레이크 패드랑 캘리퍼 좀 봐주세요. 차대번호는 AAA******00000001입니다.”',
    'parts.s1.time': '녹음 18초에서',
    'parts.s2.t': '차부터 확인',
    'parts.s2.d': '차대번호를 넣으면 어떤 차인지 찾습니다. 화면에는 가운데 여섯 자리를 가리고 보여 줍니다.',
    'parts.s3.t': '어느 쪽인지 묻기',
    'parts.s3.d': '운전석 쪽인지 조수석 쪽인지 고르면 품번과 도면 자리가 나옵니다.',
    'parts.disclaimer': '차대번호, 품번, 도면 모두 지어낸 것입니다. 실제 조회는 허용된 계정으로 로그인했을 때만 됩니다.',
    'parts.ariaChoices': '부품 보기 선택',
    'parts.ariaDiagram': '뒤쪽 브레이크 도면 예시',
    'parts.chatTitle': '부품 전문가',
    'parts.carBadge': '세단 2020년식 (지어낸 차)',
    'parts.reset': '처음으로',
    'parts.m1': '세단 2020년식이네요. 어떤 부품 찾으세요?',
    'parts.m2': '뒤쪽 브레이크 패드랑 캘리퍼',
    'parts.m3': '캘리퍼는 좌우가 따로 나옵니다. 필요한 걸 다 골라 주세요.',
    'parts.c.pad': '뒤쪽 브레이크 패드 세트',
    'parts.c.lh': '뒤 좌측 캘리퍼 (운전석 쪽)',
    'parts.c.rh': '뒤 우측 캘리퍼 (조수석 쪽)',
    'parts.tag.rear': '뒤쪽 세트',
    'parts.tag.lh': '좌측(운전석)',
    'parts.tag.rh': '우측(조수석)',
    'parts.note.pad': '지어낸 품번 · 좌우 4장 한 세트',
    'parts.note.lh': '지어낸 품번 · 운전석 쪽',
    'parts.note.rh': '지어낸 품번 · 조수석 쪽',
    'parts.empty': '위에서 하나 골라 보세요.',
    'parts.diagramTitle': '도면에서 자리',
    'parts.summaryInit': '2개 선택됨',
    'parts.summaryCount': '{n}개 선택됨',
    'feat.title': '전화 끊고 나서 할 일을<br>덜어 드립니다',
    'feat.sub': '옆으로 넘겨 보세요.',
    'feat.f1.title': '“그때 뭐라 그랬더라”',
    'feat.f1.desc': '기억나는 단어 하나면 됩니다. 쌓인 녹음에서 그 통화를 찾아 그 자리부터 들려줍니다.',
    'feat.f2.title': '안 들리면, 거기만 또',
    'feat.f2.desc': '듣고 싶은 데만 묶어 되풀이합니다. 느리게도, 3초 뒤로도 갑니다.',
    'feat.f3.title': '다시 걸 전화를 챙깁니다',
    'feat.f3.desc': '오래 기다린 손님을 따로 모아 보여 줍니다. 오늘 나갈 물건이 얼마나 남았는지도 같이 나옵니다.',
    'feat.f4.title': '언제까지랬지?',
    'feat.f4.desc': '통화에서 나온 날짜를 달력에 적어 둡니다. 쉬는 날도 표시됩니다.',
    'feat.f5.title': '현장 말을 알아듣습니다',
    'feat.f5.desc': '우리 가게에서만 쓰는 말도 한 번 가르쳐 두면 다음부터 그대로 알아듣습니다.',
    'feat.f6.title': '문자까지 써 둡니다',
    'feat.f6.desc': '손님에게 보낼 확인 문자를 통화 내용대로 적어 둡니다. 읽어 보고 보내세요.',
    'howto.title': '오늘 받은 전화부터 해 보세요',
    'howto.sub': '설치하고 녹음을 끌어다 놓으면 됩니다.',
    'howto.s1.title': '내려받기',
    'howto.s1.desc': '윈도우와 맥에서 됩니다. 가입은 없습니다.',
    'howto.s2.title': '녹음 끌어다 놓기',
    'howto.s2.desc': '휴대폰에 쌓인 통화 녹음을 여러 개 한꺼번에 넣어도 됩니다.',
    'howto.s3.title': '읽고 들어 보기',
    'howto.s3.desc': '받아 적은 글에서 이상한 단어를 누르면 그때 목소리가 나옵니다.',
    'howto.s4.title': '팀이 같이 쓰려면',
    'howto.s4.desc': '주문서와 출고 목록을 함께 보는 웹 버전이 나옵니다. 이메일을 남겨 두세요.',
    'final.title': '아차 싶기 전에,<br>적어 두세요.',
    'final.sub': '웹 버전이 열리면 이메일로 알려 드리겠습니다. PC 앱은 지금 바로 쓸 수 있습니다.',
    'final.note': '윈도우 10·11, 애플 실리콘 맥에서 됩니다. 처음 켤 때 음성 모델 814MB를 한 번 내려받습니다. 아차 라이트는 음성을 외부(NVIDIA)로 보내므로 실제 고객 통화는 넣지 마세요.',
    'footer.copy': '자동차 부품 가게의 전화 주문 노트',
    'footer.privacy': '개인정보 처리방침',
    'footer.trial': '써 보고 싶어요',
    'footer.status': '서비스 상태',
    'hero.free': '무료입니다. 가입도 필요 없습니다.',
    'story.b1': '아침 8시 12분, 전화가 옵니다.',
    'story.word': '앞범퍼 하나요',
    'story.b2': '손에는 다른 부품을 들고 있고, 적을 종이는 저쪽에 있습니다.',
    'story.c1': '적지 못한 주문도<br>주문서로 남습니다',
    'story.c2': '녹음에서 거래처와 차, 부품, 수량을 뽑아 둡니다. 맞는지는 사람이 보고 정합니다. 주문서는 웹 버전에서 만들어집니다.',
    'sheet.title': '주문서',
    'sheet.fake': '지어낸 예시',
    'sheet.k1': '거래처',
    'sheet.v1': '대한카센터',
    'sheet.k2': '차',
    'sheet.v2': '투싼 TL',
    'sheet.k3': '부품',
    'sheet.v3': '앞범퍼',
    'sheet.k4': '수량',
    'sheet.v4': '1개',
    'sheet.said': '“앞범퍼 하나요”',
    'wl.heroTitle': '웹 버전은 준비 중입니다',
    'metrics.m1.unit': '개',
    'metrics.m2.unit': '개',
    'metrics.m3.unit': '분',
    'pic.q': '앞범퍼',
    'pic.r1': '새한카센터',
    'pic.r2': '대한카센터',
    'pic.r3': '한성정비',
    'pic.late': '42분째',
    'pic.lateWho': '새한카센터가 기다립니다',
    'pic.w1a': '데루등',
    'pic.w1b': '테일램프',
    'pic.w2a': '쇼바',
    'pic.w2b': '쇽업소버',
    'pic.w3a': '다마',
    'pic.w3b': '전구',
    'pic.sms': '투싼 TL 앞범퍼 1개 맞으시죠? 오늘 오후에 보내 드리겠습니다.',
    'rail.prev': '이전 카드',
    'rail.next': '다음 카드',
  },
  en: {
    pageTitle: 'Ahcha: phone orders, written down',
    skip: 'Skip to main content',
    'nav.video': '30-second video',
    'nav.parts': 'Find a part',
    'nav.features': 'What it does',
    'nav.howto': 'How to use',
    'nav.waitlist': 'Notify me',
    'cta.login': 'Log In',
    'cta.loginAccount': 'Log In',
    'cta.trialInquiry': 'I’d like to try it',
    'cta.openWorkspace': 'Open Workspace',
    'cta.switchWorkspace': 'Workspaces',
    'hero.title': 'They said front bumper.<br>You shipped the rear?',
    'hero.sub': 'Drop in the call recording. Ahcha writes down who ordered what, for which car, and how many. If stories differ, play that moment back.',
    'dl.win': 'Windows',
    'dl.mac': 'macOS',
    'dl.lite': 'Ahcha Lite',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'wl.heroDesc': 'Leave your email and we’ll write to you the day it opens.',
    'wl.emailLabel': 'Email address',
    'wl.placeholder': 'Email (e.g. owner@shop.com)',
    'wl.submit': 'Notify me',
    'wl.submitting': 'Sending…',
    'wl.consentText': 'I agree to leave my email to hear about the opening.',
    'wl.errEmail': 'Please check the email address.',
    'wl.errConsent': 'Please tick the consent box.',
    'wl.errRateLimit': 'Too many tries in a row. Please wait a little.',
    'wl.errServer': 'It didn’t go through. Please try again shortly.',
    'wl.success': 'Got it. We’ll write to this address when it opens.',
    'video.caption': 'Watch 30 seconds (with sound)',
    'metrics.m1.desc': 'Recordings you can upload in one go.',
    'metrics.m2.desc': 'Shop slang we’ve already taught it.',
    'metrics.m3.desc': 'Past this, a missed callback gets its own list.',
    'pain.title': 'You’ve had days like this',
    'pain.sub': 'Three scenes every parts counter knows.',
    'pain.beforeBadge': 'Until now',
    'pain.afterBadge': 'With Ahcha',
    'pain.b1t': '“I never ordered a front bumper”',
    'pain.b1': 'First you have to find which call it was.',
    'pain.a1t': '“Here’s where you said it”',
    'pain.a1': 'Type “front bumper” and it plays from that word.',
    'pain.b2t': '“Seven seven what?”',
    'pain.b2': 'You replay the whole call for one part number.',
    'pain.a2t': 'Just that line, again',
    'pain.a2': 'It loops, slowly, until you’ve got it.',
    'pain.b3t': '“You said you’d call back”',
    'pain.b3': 'You got busy. They kept waiting.',
    'pain.a3t': '3 calls still to return',
    'pain.a3': 'After 30 minutes they stand out.',
    'parts.title': 'Left side or right side?',
    'parts.sub': 'When a part is ambiguous, it asks. Try picking one below.',
    'parts.sampleBadge': 'Made-up example',
    'parts.flowTitle': 'From one call to the part number',
    'parts.s1.t': 'What they said on the phone',
    'parts.s1.d': '“Check rear brake pads and caliper for a 2020 Sedan. VIN is AAA******00000001.”',
    'parts.s1.time': '18 seconds in',
    'parts.s2.t': 'Check the car first',
    'parts.s2.d': 'Enter the VIN and it finds the car. Six digits in the middle stay hidden on screen.',
    'parts.s3.t': 'Ask which side',
    'parts.s3.d': 'Pick driver or passenger side and you get the number and its place on the diagram.',
    'parts.disclaimer': 'The VIN, part numbers and diagram are all made up. Real lookups only work for approved, signed-in accounts.',
    'parts.ariaChoices': 'Select rear brake parts',
    'parts.ariaDiagram': 'Synthetic rear brake diagram preview',
    'parts.chatTitle': 'Parts Expert',
    'parts.carBadge': '2020 sedan (made up)',
    'parts.reset': 'Reset',
    'parts.m1': 'That’s a 2020 sedan. Which part do you need?',
    'parts.m2': 'Rear brake pads and caliper',
    'parts.m3': 'Calipers come separately for left and right. Pick everything you need.',
    'parts.c.pad': 'Rear Brake Pad Set',
    'parts.c.lh': 'Rear Left Caliper (Driver)',
    'parts.c.rh': 'Rear Right Caliper (Passenger)',
    'parts.tag.rear': 'Rear Set',
    'parts.tag.lh': 'Left (LH)',
    'parts.tag.rh': 'Right (RH)',
    'parts.note.pad': 'Made-up number · set of 4',
    'parts.note.lh': 'Made-up number · driver side',
    'parts.note.rh': 'Made-up number · passenger side',
    'parts.empty': 'Pick one above.',
    'parts.diagramTitle': 'Where it sits',
    'parts.summaryInit': '2 selected',
    'parts.summaryCount': '{n} selected',
    'feat.title': 'Less to do<br>after you hang up',
    'feat.sub': 'Swipe through.',
    'feat.f1.title': '“What did they say again?”',
    'feat.f1.desc': 'One word you remember is enough. It finds the call and plays from that spot.',
    'feat.f2.title': 'Can’t hear it? Loop it',
    'feat.f2.desc': 'Mark the bit you need and it repeats. Slow it down or skip back 3 seconds.',
    'feat.f3.title': 'It remembers who to call back',
    'feat.f3.desc': 'People who’ve waited too long get their own list, along with what still has to ship today.',
    'feat.f4.title': 'When was that due?',
    'feat.f4.desc': 'Dates from the call go on the calendar, holidays included.',
    'feat.f5.title': 'It speaks shop slang',
    'feat.f5.desc': 'Teach it a word only your shop uses, and it knows it from then on.',
    'feat.f6.title': 'The text is already drafted',
    'feat.f6.desc': 'A confirmation text based on the call. Read it, then send it.',
    'howto.title': 'Start with today’s calls',
    'howto.sub': 'Install it, then drag a recording in.',
    'howto.s1.title': 'Download',
    'howto.s1.desc': 'Windows or Mac. No account.',
    'howto.s2.title': 'Drag recordings in',
    'howto.s2.desc': 'Several at once is fine.',
    'howto.s3.title': 'Read and listen',
    'howto.s3.desc': 'Click a word that looks off and you’ll hear that moment.',
    'howto.s4.title': 'Using it as a team',
    'howto.s4.desc': 'A shared web version is coming. Leave your email.',
    'final.title': 'Write it down<br>before it slips.',
    'final.sub': 'We’ll email you when the web version opens. The desktop app works today.',
    'final.note': 'Works on Windows 10/11 and Apple Silicon Macs. The first launch downloads an 814MB voice model once. Ahcha Lite sends audio to an outside service (NVIDIA), so don’t use real customer calls with it.',
    'footer.copy': 'A phone-order notebook for auto parts shops',
    'footer.privacy': 'Privacy Policy',
    'footer.trial': 'Try it',
    'footer.status': 'Service Status',
    'hero.free': 'Free. No sign-up.',
    'story.b1': '8:12 a.m. The phone rings.',
    'story.word': 'one front bumper',
    'story.b2': 'Your hands are full, and the notepad is across the room.',
    'story.c1': 'The order you couldn’t<br>write down is still there',
    'story.c2': 'Ahcha pulls the shop, car, part and quantity from the recording. A person checks it and confirms. Order sheets are part of the web version.',
    'sheet.title': 'Order',
    'sheet.fake': 'Made-up example',
    'sheet.k1': 'Shop',
    'sheet.v1': 'Daehan Garage',
    'sheet.k2': 'Car',
    'sheet.v2': 'Tucson TL',
    'sheet.k3': 'Part',
    'sheet.v3': 'Front bumper',
    'sheet.k4': 'Qty',
    'sheet.v4': '1',
    'sheet.said': '“one front bumper”',
    'wl.heroTitle': 'The web version is on its way',
    'metrics.m1.unit': 'files',
    'metrics.m2.unit': 'words',
    'metrics.m3.unit': 'min',
    'pic.q': 'front bumper',
    'pic.r1': 'Saehan Garage',
    'pic.r2': 'Daehan Garage',
    'pic.r3': 'Hansung Auto',
    'pic.late': '42 min',
    'pic.lateWho': 'Saehan Garage is waiting',
    'pic.w1a': 'shocks',
    'pic.w1b': 'shock absorber',
    'pic.w2a': 'rotor',
    'pic.w2b': 'brake disc',
    'pic.w3a': 'bulb',
    'pic.w3b': 'lamp bulb',
    'pic.sms': 'One front bumper for the Tucson TL, right? It ships this afternoon.',
    'rail.prev': 'Previous card',
    'rail.next': 'Next card',
  },
  ja: {
    pageTitle: 'アチャ 電話の注文を注文書に',
    skip: '本文へスキップ',
    'nav.video': '30秒動画',
    'nav.parts': '部品を探す',
    'nav.features': 'できること',
    'nav.howto': '使い方',
    'nav.waitlist': '公開通知を受け取る',
    'cta.login': 'ログイン',
    'cta.loginAccount': '既存アカウントログイン',
    'cta.trialInquiry': '試してみたい',
    'cta.openWorkspace': 'ワークスペースを開く',
    'cta.switchWorkspace': 'ワークスペース切替',
    'hero.title': 'フロントと言ったのに<br>リアが届いた?',
    'hero.sub': '通話の録音を入れておくだけ。誰が、どの車に、何をいくつ頼んだか、アチャが書き留めます。話が食い違ったら、その場面を聞き直せます。',
    'dl.win': 'Windows',
    'dl.mac': 'macOS',
    'dl.lite': 'アチャライト',
    'dl.winFullShort': 'Windows (.exe)',
    'dl.macShort': 'macOS (.dmg)',
    'wl.heroDesc': 'メールを残していただければ、公開した日にお知らせします。',
    'wl.emailLabel': 'メールアドレス',
    'wl.placeholder': 'メール(例: owner@shop.co.jp)',
    'wl.submit': '通知を受け取る',
    'wl.submitting': '送信中…',
    'wl.consentText': '公開のお知らせのためにメールを預けることに同意します。',
    'wl.errEmail': 'メールアドレスをもう一度ご確認ください。',
    'wl.errConsent': '同意欄にチェックを入れてください。',
    'wl.errRateLimit': '続けて何度も押されました。少し待ってからお試しください。',
    'wl.errServer': 'ただいま登録できません。少し待ってからお試しください。',
    'wl.success': '受け付けました。公開したらこのアドレスにお知らせします。',
    'video.caption': '30秒動画を見る(音が出ます)',
    'metrics.m1.desc': '録音を一度に入れられます。',
    'metrics.m2.desc': 'ショバ、レムフォーダー。現場の言葉を先に覚えさせました。',
    'metrics.m3.desc': '以上折り返していない電話は、別にまとめて見せます。',
    'pain.title': 'こんな日、ありますよね',
    'pain.sub': '部品店でよくある三つの場面です。',
    'pain.beforeBadge': 'これまで',
    'pain.afterBadge': 'アチャがあれば',
    'pain.b1t': '「フロントバンパーは頼んでません」',
    'pain.b1': 'どの通話だったか、探すところからです。',
    'pain.a1t': '「ここでおっしゃいました」',
    'pain.a1': '「フロントバンパー」と入れると、その言葉から流れます。',
    'pain.b2t': '「七七…何ですか?」',
    'pain.b2': '品番ひとつのために、最初からまた聞きます。',
    'pain.a2t': 'その一行だけもう一度',
    'pain.a2': '押しておけば、聞き取れるまでゆっくり繰り返します。',
    'pain.b3t': '「折り返すって言いましたよね」',
    'pain.b3': '忙しくて忘れ、お客さんは待っていました。',
    'pain.a3t': 'まだかけていない電話 3件',
    'pain.a3': '30分たつと、目立つところに出します。',
    'parts.title': '左ですか、右ですか?',
    'parts.sub': '紛らわしい部品は聞き返します。下で選んでみてください。',
    'parts.sampleBadge': '架空の例',
    'parts.flowTitle': '一本の電話から品番まで',
    'parts.s1.t': '電話で聞いた言葉',
    'parts.s1.d': '「セダン2020年式のリアブレーキパッドとキャリパーをお願いします。車台番号は AAA******00000001 です。」',
    'parts.s1.time': '録音の18秒から',
    'parts.s2.t': 'まず車を確認',
    'parts.s2.d': '車台番号を入れると車種がわかります。画面では真ん中の6桁を隠します。',
    'parts.s3.t': 'どちら側かを聞く',
    'parts.s3.d': '運転席側か助手席側かを選ぶと、品番と図面の位置が出ます。',
    'parts.disclaimer': '車台番号、品番、図面はすべて架空です。実際の照会は、許可されたアカウントでログインしたときだけ使えます。',
    'parts.ariaChoices': 'リアブレーキ部品の選択',
    'parts.ariaDiagram': 'リアブレーキ図面のダミープレビュー',
    'parts.chatTitle': '部品エキスパート',
    'parts.carBadge': 'セダン 2020年式(架空)',
    'parts.reset': '最初に戻す',
    'parts.m1': 'セダン2020年式ですね。どの部品をお探しですか?',
    'parts.m2': 'リアのブレーキパッドとキャリパー',
    'parts.m3': 'キャリパーは左右が別々です。必要なものを全部選んでください。',
    'parts.c.pad': 'リア ブレーキパッドセット',
    'parts.c.lh': 'リア左 キャリパー（運転席側）',
    'parts.c.rh': 'リア右 キャリパー（助手席側）',
    'parts.tag.rear': 'リアセット',
    'parts.tag.lh': '左側 (LH)',
    'parts.tag.rh': '右側 (RH)',
    'parts.note.pad': '架空の品番 · 左右4枚で1セット',
    'parts.note.lh': '架空の品番 · 運転席側',
    'parts.note.rh': '架空の品番 · 助手席側',
    'parts.empty': '上から一つ選んでみてください。',
    'parts.diagramTitle': '図面での位置',
    'parts.summaryInit': '2点選択中',
    'parts.summaryCount': '{n}点選択中',
    'feat.title': '電話を切ったあとの<br>仕事を減らします',
    'feat.sub': '横にめくってみてください。',
    'feat.f1.title': '「あのとき何て言ったっけ」',
    'feat.f1.desc': '覚えている言葉ひとつで十分です。録音の中からその通話を探し、その場所から流します。',
    'feat.f2.title': '聞こえなければ、そこだけ',
    'feat.f2.desc': '聞きたいところだけを繰り返します。ゆっくりにも、3秒戻しにもできます。',
    'feat.f3.title': '折り返す電話を覚えています',
    'feat.f3.desc': '長く待っているお客さんを別にまとめます。今日出す荷物の残りも一緒に見えます。',
    'feat.f4.title': 'いつまでだっけ?',
    'feat.f4.desc': '通話に出た日付をカレンダーに書いておきます。休日もわかります。',
    'feat.f5.title': '現場の言葉がわかります',
    'feat.f5.desc': 'うちの店だけの言葉も、一度教えれば次からそのまま通じます。',
    'feat.f6.title': 'メッセージも下書きします',
    'feat.f6.desc': '通話の内容どおりに確認メッセージを書いておきます。読んでから送ってください。',
    'howto.title': '今日の電話から試してみてください',
    'howto.sub': 'インストールして、録音をドラッグするだけです。',
    'howto.s1.title': 'ダウンロード',
    'howto.s1.desc': 'WindowsとMacで使えます。登録は不要です。',
    'howto.s2.title': '録音をドラッグ',
    'howto.s2.desc': '携帯にたまった通話録音を、まとめて入れても大丈夫です。',
    'howto.s3.title': '読んで、聞いてみる',
    'howto.s3.desc': '書き起こしで気になる言葉を押すと、そのときの声が流れます。',
    'howto.s4.title': 'チームで使うなら',
    'howto.s4.desc': '注文書と出荷リストを一緒に見られるWeb版が出ます。メールを残しておいてください。',
    'final.title': '「あっ」となる前に、<br>残しておきましょう。',
    'final.sub': 'Web版が公開されたらメールでお知らせします。PCアプリは今すぐ使えます。',
    'final.note': 'Windows 10/11とApple Silicon搭載Macで使えます。初回起動時に814MBの音声モデルを一度だけダウンロードします。アチャライトは音声を外部(NVIDIA)に送るため、実際のお客さまの通話は入れないでください。',
    'footer.copy': '自動車部品店の電話注文ノート',
    'footer.privacy': 'プライバシーポリシー',
    'footer.trial': '試してみたい',
    'footer.status': 'サービス稼働状況',
    'hero.free': '無料です。会員登録もいりません。',
    'story.b1': '朝8時12分、電話が鳴ります。',
    'story.word': 'フロントバンパー一つ',
    'story.b2': '手はふさがっていて、メモ用紙は向こうの机の上です。',
    'story.c1': '書けなかった注文も<br>注文書に残ります',
    'story.c2': '録音から取引先、車、部品、数量を抜き出します。合っているかは人が見て決めます。注文書はWeb版で作られます。',
    'sheet.title': '注文書',
    'sheet.fake': '架空の例',
    'sheet.k1': '取引先',
    'sheet.v1': 'テハン整備',
    'sheet.k2': '車',
    'sheet.v2': 'ツーソン TL',
    'sheet.k3': '部品',
    'sheet.v3': 'フロントバンパー',
    'sheet.k4': '数量',
    'sheet.v4': '1個',
    'sheet.said': '「フロントバンパー一つ」',
    'wl.heroTitle': 'Web版は準備中です',
    'metrics.m1.unit': '件',
    'metrics.m2.unit': '語',
    'metrics.m3.unit': '分',
    'pic.q': 'フロントバンパー',
    'pic.r1': 'セハン整備',
    'pic.r2': 'テハン整備',
    'pic.r3': 'ハンソン整備',
    'pic.late': '42分',
    'pic.lateWho': 'セハン整備が待っています',
    'pic.w1a': 'ショバ',
    'pic.w1b': 'ショックアブソーバー',
    'pic.w2a': 'ローター',
    'pic.w2b': 'ブレーキディスク',
    'pic.w3a': '玉',
    'pic.w3b': '電球',
    'pic.sms': 'ツーソンTLのフロントバンパー1個でよろしいですか?今日の午後に発送します。',
    'rail.prev': '前のカード',
    'rail.next': '次のカード',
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
      video.parentElement.classList.add('is-on');
      overlay.hidden = true;
      video.muted = false;
      void video.play().catch(() => {
        video.muted = true;
        void video.play().catch(() => { overlay.hidden = false; });
      });
    });
    video.addEventListener('play', () => { video.parentElement.classList.add('is-on'); overlay.hidden = true; });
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
