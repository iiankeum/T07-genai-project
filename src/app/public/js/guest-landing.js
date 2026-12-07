// 비로그인 첫 방문자(또는 운영 호스트의 데모 폴백 세션)를 소개 랜딩 페이지(/intro/)로 안내한다.
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const PUBLIC_AUTH_RE = /^\/(login|signup|verify|reset|password\/reset|workspaces|trial|terms|privacy|invite\/[^/]+)$/;

export function isAuthOrPublicPath(rawPath) {
  return PUBLIC_AUTH_RE.test(String(rawPath || ''));
}

export function guestLandingRedirect({ meta, account = null, hash = '', search = '', hostname = '', pathname = '/' }) {
  const rawHash = String(hash || '').replace(/^#/, '').split('?')[0];
  const cleanPath = String(pathname || '/').replace(/\/+$/, '') || '/';
  if (isAuthOrPublicPath(rawHash) || (!rawHash && isAuthOrPublicPath(cleanPath))) return null;
  const isRoot = !rawHash || rawHash === '/' || rawHash === '/today';
  const params = new URLSearchParams(search || '');
  const explicitDemo = params.get('demo') === '1' || params.get('from') === 'intro';
  const isLocal = LOCAL_HOSTS.has(String(hostname || '').toLowerCase());
  const cleanParams = new URLSearchParams(search || '');
  cleanParams.delete('demo');
  cleanParams.delete('from');
  const cleanSearch = cleanParams.size ? '?' + cleanParams.toString() : '';
  const landingUrl = (isLocal ? '/intro/' : '/') + cleanSearch;

  if (!meta?.access) {
    if (account?.user) return '/workspaces';
    if (isRoot) return landingUrl;
    return '/login?next=' + encodeURIComponent(String(hash || '').replace(/^#/, '') || '/');
  }

  // 운영 도메인에서 로그인하지 않은 데모 폴백 세션이 루트로 진입하면 메인 소개 페이지(/)로 보낸다.
  if (meta.demo === true && isRoot && !isLocal && !explicitDemo) {
    return landingUrl;
  }

  return null;
}
