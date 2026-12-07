import test from 'node:test';
import assert from 'node:assert/strict';
import { guestLandingRedirect } from '../public/js/guest-landing.js';

test('non-logged-in root visit on live domain redirects to /intro/ even if server DEMO_MODE=1', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/intro/',
  );
  assert.equal(
    guestLandingRedirect({
      meta: { access: { workspace: { id: 'demo' } }, demo: true },
      hash: '#/',
      search: '?src=ig',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/intro/?src=ig',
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

test('DEMO_MODE=0 anonymous deep link routes to login with next, while root routes to /intro/', () => {
  assert.equal(
    guestLandingRedirect({
      meta: { access: null, demo: false },
      account: { user: null },
      hash: '#/calls/123',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/#/login?next=%2Fcalls%2F123',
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
      account: { user: { id: 'u_1' } },
      hash: '',
      search: '',
      hostname: 't07.3-39-67-126.sslip.io',
    }),
    '/#/workspaces',
  );
});

test('auth and public routes never redirect away from Montage root', () => {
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
});
