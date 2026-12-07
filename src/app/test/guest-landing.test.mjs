import test from 'node:test';
import assert from 'node:assert/strict';
import { guestLandingRedirect } from '../public/js/guest-landing.js';

test('non-logged-in app root visit on live domain routes to clean main landing / (no /intro/ suffix)', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
      pathname: '/app',
    }),
    '/',
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '#/',
      search: '?src=ig',
      hostname: 't07.3-39-67-126.sslip.io',
      pathname: '/app',
    }),
    '/?src=ig',
  );
});

test('signed-in user on live domain stays inside real workspace', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: { user: { id: 'u_1' }, workspace: { id: 'ws_1' } }, demo: false },
      hash: '#/',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    null,
  );
});

test('localhost/127.0.0.1 and explicit ?demo=1 keep demo workspace directly accessible for local/CI tests', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '',
      search: '',
      hostname: '127.0.0.1',
    }),
    null,
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '',
      search: '?demo=1',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    null,
  );
});

test('DEMO_MODE=0 anonymous deep link routes to clean /login with next, while localhost root routes to /intro/', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: null, demo: false },
      account: { user: null },
      hash: '#/calls/123',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/login?next=%2Fcalls%2F123',
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: null, demo: false },
      account: { user: null },
      hash: '',
      search: '',
      hostname: '127.0.0.1',
    }),
    '/intro/',
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: null, demo: false },
      account: { user: null },
      hash: '',
      search: '?demo=1&src=ig',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/?src=ig',
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: null, demo: false },
      account: { user: { id: 'u_1' } },
      hash: '',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/workspaces',
  );
});

test('auth and public routes (both clean path and hash) never redirect away from Montage', () => {
  for (const hash of ['#/login', '#/signup', '#/workspaces', '#/trial', '#/terms', '#/privacy', '#/invite/abc-123']) {
    assert.equal(
      guestLandingRedirect({
        meta: { access: null, demo: false },
        account: { user: null },
        hash,
        search: '',
        hostname: 't07.3-39-67-126.sslip.io',
      }),
      null,
      `expected null for ${hash}`,
    );
  }
  for (const pathname of ['/login', '/signup', '/workspaces', '/trial', '/terms', '/privacy', '/invite/abc-123']) {
    assert.equal(
      guestLandingRedirect({
        meta: { access: null, demo: false },
        account: { user: null },
        hash: '',
        search: '',
        hostname: 't07.3-39-67-126.sslip.io',
        pathname,
      }),
      null,
      `expected null for ${pathname}`,
    );
  }
});
