// 공개 상태 페이지(/status/)가 읽는 자료: GET /api/status (로그인 없이)
import { publicStatus, startStatusChecks } from '../lib/status.mjs';

export function register(router) {
  router.get('/api/status', () => publicStatus());
}

export function start() { startStatusChecks(); }
