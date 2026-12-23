import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_CLIENT_ACCOUNTS,
  DEMO_FREELANCER_ACCOUNTS,
  clearAll,
  getCurrentUser,
  getState,
  runAnalysis,
  signInClient,
  signInFreelancer,
  signOut,
} from '../js/state/store.js';
import {
  getDefaultRouteForUser,
  getVisibleRoutesForUser,
  isRouteAllowed,
} from '../js/router.js';

describe('BriefReady Demo Mode authentication & role restrictions', () => {
  beforeEach(() => {
    clearAll();
  });

  it('validates demo client accounts (client_1..9) and rejects freelancer or unknown emails', () => {
    assert.equal(DEMO_CLIENT_ACCOUNTS.length, 9);
    for (const email of DEMO_CLIENT_ACCOUNTS) {
      const res = signInClient(email);
      assert.equal(res.ok, true);
      assert.deepEqual(getCurrentUser(), { role: 'client', email });
    }

    const cross = signInClient('freelancer_1@brief.test');
    assert.equal(cross.ok, false);
    assert.match(cross.error, /Freelancer accounts cannot sign in/i);

    const outOfRange = signInClient('client_10@brief.test');
    assert.equal(outOfRange.ok, false);
    assert.match(outOfRange.error, /client_1@brief\.test to client_9@brief\.test/i);

    const unknown = signInClient('someone@example.com');
    assert.equal(unknown.ok, false);
  });

  it('validates demo freelancer accounts (freelancer_1..3) and rejects client or unknown emails', () => {
    assert.equal(DEMO_FREELANCER_ACCOUNTS.length, 3);
    for (const email of DEMO_FREELANCER_ACCOUNTS) {
      const res = signInFreelancer(email);
      assert.equal(res.ok, true);
      assert.deepEqual(getCurrentUser(), { role: 'freelancer', email });
    }

    const cross = signInFreelancer('client_2@brief.test');
    assert.equal(cross.ok, false);
    assert.match(cross.error, /Client accounts cannot sign in/i);

    const outOfRange = signInFreelancer('freelancer_4@brief.test');
    assert.equal(outOfRange.ok, false);
    assert.match(outOfRange.error, /freelancer_1@brief\.test to freelancer_3@brief\.test/i);
  });

  it('signs out to landing without losing in-memory data', () => {
    signInFreelancer('freelancer_1@brief.test');
    runAnalysis('Build a college website. Budget is ₹50,000.');
    assert.equal(getState().analyzed, true);

    signOut();
    assert.equal(getCurrentUser(), null);
    assert.equal(getDefaultRouteForUser(null), 'landing');
    assert.equal(getState().analyzed, true, 'signOut must preserve in-memory data');
  });

  it('blocks clients from freelancer URLs and freelancers from client URLs', () => {
    // Signed-out user can access public landing/logins and help, not dashboards or workspaces
    assert.equal(isRouteAllowed('landing', null), true);
    assert.equal(isRouteAllowed('client-login', null), true);
    assert.equal(isRouteAllowed('freelancer-login', null), true);
    assert.equal(isRouteAllowed('client-dashboard', null), false);
    assert.equal(isRouteAllowed('freelancer-dashboard', null), false);
    assert.equal(isRouteAllowed('analysis', null), false);

    // Client user
    const clientUser = { role: 'client', email: 'client_1@brief.test' };
    assert.equal(getDefaultRouteForUser(clientUser), 'client-dashboard');
    assert.equal(isRouteAllowed('client-dashboard', clientUser), true);
    assert.equal(isRouteAllowed('client-brief', clientUser), true);
    assert.equal(isRouteAllowed('client-questions', clientUser), true);
    assert.equal(isRouteAllowed('client-updates', clientUser), true);
    for (const fRoute of ['freelancer-dashboard', 'overview', 'new-request', 'analysis', 'missing-details', 'brief', 'checklist', 'questions', 'progress-update']) {
      assert.equal(isRouteAllowed(fRoute, clientUser), false, `client must not access ${fRoute}`);
    }

    // Freelancer user
    const freelancerUser = { role: 'freelancer', email: 'freelancer_1@brief.test' };
    assert.equal(getDefaultRouteForUser(freelancerUser), 'freelancer-dashboard');
    assert.equal(isRouteAllowed('freelancer-dashboard', freelancerUser), true);
    assert.equal(isRouteAllowed('analysis', freelancerUser), true);
    assert.equal(isRouteAllowed('checklist', freelancerUser), true);
    for (const cRoute of ['client-dashboard', 'client-brief', 'client-questions', 'client-updates']) {
      assert.equal(isRouteAllowed(cRoute, freelancerUser), false, `freelancer must not access ${cRoute}`);
    }

    // Role sidebar menus stay separated
    const clientMenuIds = getVisibleRoutesForUser(clientUser).map((r) => r.id);
    assert.ok(clientMenuIds.includes('client-dashboard'));
    assert.ok(!clientMenuIds.includes('freelancer-dashboard'));
    assert.ok(!clientMenuIds.includes('checklist'));

    const freelancerMenuIds = getVisibleRoutesForUser(freelancerUser).map((r) => r.id);
    assert.ok(freelancerMenuIds.includes('freelancer-dashboard'));
    assert.ok(!freelancerMenuIds.includes('client-dashboard'));
  });
});
