# Google 로그인 설정

기본값에서는 Google 버튼이 표시되지 않습니다. 기존 로그인, 회원가입/메일 확인, 초대, 워크스페이스와 기존 업무 자료는 그대로 유지됩니다.

1. 팀 소유 Google Cloud 프로젝트에서 **웹 애플리케이션** OAuth 클라이언트를 준비합니다. OAuth 동의 화면/브랜딩 및 테스트 사용자는 운영자가 설정합니다.
2. Google의 승인된 리디렉션 URI에 정확히 `<PUBLIC_BASE_URL>/api/auth/google/callback`을 등록합니다. `PUBLIC_BASE_URL`에는 실제 HTTPS 오리진만 설정합니다. 로컬 개발에서만 HTTP loopback을 허용합니다. 클라이언트 ID와 비밀번호는 서버 환경 `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`에만 각각 넣으세요. 저장소/브라우저에는 넣지 마세요.
3. 먼저 격리된 테스트 환경에서 기존 이메일 로그인, 신규 Google 동의 가입 및 재로그인, Google에서 취소, 동일 주소의 기존 계정 안내를 확인합니다. 기존 계정과 자동 연결되지 않습니다. Google 권한은 `openid email`뿐입니다. Gmail 또는 Google이 관리하는 일치하는 Workspace 메일만 사용됩니다.
4. Google 콜백에는 일회용 코드가 들어옵니다. 앞단 접근 로그/분석에서 이 경로의 쿼리 문자열을 저장하지 않도록 확인하세요. 앱 자체는 경로만 로그에 넣으며, 인증 코드·토큰 또는 제공자 장애 원문은 출력하지 않습니다.
5. 비활성화하려면 두 환경변수를 비우고 서비스 프로세스를 재시작합니다. DB나 데이터 디렉터리를 변경할 필요는 없습니다. Google로 만든 계정의 기존 비밀번호 재설정은 이메일 전송이 구성되어야 사용할 수 있습니다.

스키마는 계정 DB에 Google 주체 연결 및 단기 상태/완료 레코드 테이블만 추가합니다. 기존 계정·세션·워크스페이스를 삭제/교체하지 않습니다. 오래된 OAuth 임시 레코드만 다음 시작 때 정리합니다.

공식 문서: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [ID 토큰 검증](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
