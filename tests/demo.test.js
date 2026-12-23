import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_CLIENT_ACCOUNTS,
  DEMO_FREELANCER_ACCOUNTS,
  acceptPoolRequest,
  addTask,
  applyQuestionReply,
  canUserAccessRequest,
  clearAll,
  deleteTask,
  formatFullReportAsText,
  getActiveRequest,
  getClarityScore,
  getCurrentUser,
  getPoolRequests,
  getSentQuestionsForRequest,
  getState,
  getUnreadQuestionsCountForRequest,
  getVisibleRequestsForUser,
  hasUnsavedWork,
  respondToBriefConfirmation,
  runAnalysis,
  selectRequest,
  sendBriefForConfirmation,
  sendQuestionToClient,
  sendQuestionsToClient,
  sendUpdateToClient,
  signInClient,
  signInFreelancer,
  signOut,
  submitClientRequest,
  undoQuestionReply,
  updateBriefSection,
  updateItemDetails,
  updateItemStatus,
  updateTask,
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

  it('preloads demo requests in the common pool and isolates client requests', () => {
    assert.equal(hasUnsavedWork(), false, 'preloaded demo data alone should not mark session dirty');

    signInFreelancer('freelancer_1@brief.test');
    const pool = getPoolRequests();
    assert.ok(pool.length >= 3, 'should preload sample requests in pool');
    assert.ok(pool.every((r) => r.isDemo && r.freelancerEmail === null));

    // Client_4 submits a new request -> goes to common pool
    signInClient('client_4@brief.test');
    const created = submitClientRequest({
      title: 'Shop Inventory Site',
      text: 'Build a shop website with inventory tracking. Budget is ₹45,000.',
    });
    assert.ok(created);
    assert.equal(created.isDemo, false);
    assert.equal(created.freelancerEmail, null);

    // Client_5 cannot see Client_4's or Client_1's request
    signInClient('client_5@brief.test');
    assert.equal(getVisibleRequestsForUser().length, 0);
    assert.equal(canUserAccessRequest(created.id), false);
    assert.equal(selectRequest(created.id), false);

    // Freelancer_1 sees the new request in the pool
    signInFreelancer('freelancer_1@brief.test');
    assert.ok(getPoolRequests().some((r) => r.id === created.id));
  });

  it('maps accepted pool request to client and freelancer and hides it from other freelancers', () => {
    signInFreelancer('freelancer_1@brief.test');
    const target = getPoolRequests()[0];
    assert.ok(target);

    const acc = acceptPoolRequest(target.id);
    assert.equal(acc.ok, true);
    assert.equal(acc.request.freelancerEmail, 'freelancer_1@brief.test');

    // Removed from pool for everyone
    assert.ok(!getPoolRequests().some((r) => r.id === target.id));

    // Freelancer_2 cannot see or accept it
    signInFreelancer('freelancer_2@brief.test');
    assert.ok(!getPoolRequests().some((r) => r.id === target.id));
    assert.ok(!getVisibleRequestsForUser().some((r) => r.id === target.id));
    assert.equal(canUserAccessRequest(target.id), false);
    assert.equal(selectRequest(target.id), false);
    const dupAccept = acceptPoolRequest(target.id);
    assert.equal(dupAccept.ok, false);

    // Freelancer_1 still sees it mapped, and Client_1 still sees it mapped
    signInFreelancer('freelancer_1@brief.test');
    assert.ok(getVisibleRequestsForUser().some((r) => r.id === target.id));
    signInClient(target.clientEmail);
    const clientReq = getVisibleRequestsForUser().find((r) => r.id === target.id);
    assert.equal(clientReq.freelancerEmail, 'freelancer_1@brief.test');
  });

  it('keeps requests isolated, lets freelancer send questions/updates, and blocks client edits to labels/checklist', () => {
    signInFreelancer('freelancer_1@brief.test');
    const [first, second] = getPoolRequests();
    acceptPoolRequest(first.id);
    acceptPoolRequest(second.id);

    // Edit first request only
    selectRequest(first.id);
    const taskId = getState().checklist[0].id;
    updateTask(taskId, { status: 'Done' });
    sendQuestionsToClient(first.id);
    sendUpdateToClient(first.id);

    // Second request remains untouched
    selectRequest(second.id);
    assert.ok(getState().checklist.every((t) => t.status === 'To Do'));
    assert.equal(getActiveRequest().sentQuestionsToClient, false);
    assert.equal(getActiveRequest().sentUpdatesToClient.length, 0);

    // Client signs in -> sees sent questions and updates, can reply, CANNOT edit labels or checklist
    signInClient(first.clientEmail);
    selectRequest(first.id);
    const reqForClient = getActiveRequest();
    assert.equal(reqForClient.sentQuestionsToClient, true);
    assert.equal(reqForClient.sentUpdatesToClient.length, 1);

    const item = getState().items[0];
    const origStatus = item.status;
    assert.equal(updateItemStatus(item.id, 'excluded'), false);
    assert.equal(updateItemDetails(item.id, { title: 'Hacked' }), false);
    assert.equal(getState().items[0].status, origStatus);

    const origTaskCount = getState().checklist.length;
    assert.equal(addTask({ title: 'Unauthorized task' }), false);
    assert.equal(updateTask(taskId, { status: 'To Do' }), false);
    assert.equal(deleteTask(taskId), false);
    assert.equal(updateBriefSection('budget', 'Hacked'), false);
    assert.equal(getState().checklist.length, origTaskCount);

    // Client CAN answer a question sent to them
    const q = getState().questions[0];
    assert.ok(q);
    const replyRes = applyQuestionReply(q.id, '5');
    assert.ok(replyRes);

    // Sign out and switch back to freelancer -> client reply is preserved!
    signOut();
    signInFreelancer('freelancer_1@brief.test');
    selectRequest(first.id);
    assert.ok(getState().questions.some((itemQ) => itemQ.id === q.id && itemQ.reply?.text === '5'));
  });

  it('completes full round trip: request, accept, send question, reply, confirm, and invalidation on edit', () => {
    // 1. Client submits request
    signInClient('client_6@brief.test');
    const req = submitClientRequest({
      title: 'Local Kirana Website',
      text: 'Build a shop website. Budget is ₹25,000.',
    });
    assert.ok(req);
    assert.equal(req.freelancerEmail, null);

    // 2. Freelancer signs in and accepts request from pool
    signOut();
    signInFreelancer('freelancer_2@brief.test');
    const acc = acceptPoolRequest(req.id);
    assert.equal(acc.ok, true);

    // Initially all questions are Not sent
    assert.ok(getState().questions.every((q) => !q.sentToClient));

    // Send one question (Pages) individually; rest remain Not sent
    const pagesQ = getState().questions.find((q) => q.sourceKey === 'missing:pages');
    assert.ok(pagesQ);
    assert.equal(sendQuestionToClient(pagesQ.id, req.id), true);
    assert.equal(getSentQuestionsForRequest(req).length, 1);

    // Send brief for confirmation and send progress update
    assert.equal(sendBriefForConfirmation(req.id), true);
    assert.equal(req.briefConfirmation.status, 'pending');
    assert.equal(sendUpdateToClient(req.id), true);

    // 3. Sign out and sign back in as client_6 -> sees unread question, brief confirmation, and progress update
    signOut();
    signInClient('client_6@brief.test');
    const clientReq = getActiveRequest();
    assert.equal(clientReq.id, req.id);
    assert.equal(getSentQuestionsForRequest(clientReq).length, 1);
    assert.equal(getUnreadQuestionsCountForRequest(clientReq), 1);
    assert.equal(clientReq.sentUpdatesToClient.length, 1);
    assert.equal(clientReq.briefConfirmation.status, 'pending');

    // Client replies "5" to pages question
    const replyRes = applyQuestionReply(pagesQ.id, '5');
    assert.equal(replyRes.outcomeStatus, 'confirmed');
    assert.equal(getUnreadQuestionsCountForRequest(clientReq), 0);
    assert.match(getState().briefSections.deliverables.value, /5 pages/i);

    // Request changes without comment fails, with comment succeeds
    const badChange = respondToBriefConfirmation(req.id, { decision: 'request_changes', comment: '  ' });
    assert.equal(badChange.ok, false);
    const reqChanges = respondToBriefConfirmation(req.id, { decision: 'request_changes', comment: 'Add contact page' });
    assert.equal(reqChanges.ok, true);
    assert.equal(clientReq.briefConfirmation.status, 'changes_requested');

    // Freelancer signs back in -> sees Answered question & client's brief comment, re-sends brief
    signOut();
    signInFreelancer('freelancer_2@brief.test');
    assert.equal(getActiveRequest().id, req.id);
    assert.equal(getState().questions.find((q) => q.id === pagesQ.id).reply.text, '5');
    assert.equal(getActiveRequest().briefConfirmation.clientComment, 'Add contact page');
    assert.equal(sendBriefForConfirmation(req.id), true);

    // Client confirms the brief
    signOut();
    signInClient('client_6@brief.test');
    const conf = respondToBriefConfirmation(req.id, { decision: 'confirm', comment: 'Approved' });
    assert.equal(conf.ok, true);
    assert.equal(getActiveRequest().briefConfirmation.status, 'confirmed');

    // Freelancer edits brief after confirmation -> marked as needing confirmation again
    signOut();
    signInFreelancer('freelancer_2@brief.test');
    const invalidated = updateBriefSection('deliverables', '- 5 pages\n- Contact page');
    assert.equal(invalidated, true);
    assert.equal(getActiveRequest().briefConfirmation.status, 'needs_reconfirmation');

    // Send all remaining questions
    assert.equal(sendQuestionsToClient(req.id), true);
    assert.ok(getState().questions.every((q) => q.sentToClient));
  });

  it('enforces multi-freelancer and multi-client visibility isolation across pool and accepted requests', () => {
    signInClient('client_7@brief.test');
    const req7 = submitClientRequest({ title: 'Clinic Booking', text: 'Build a clinic website. Budget is ₹40,000.' });
    signInClient('client_8@brief.test');
    const req8 = submitClientRequest({ title: 'Tutor Portal', text: 'Build a portal. Budget is ₹60,000.' });

    // Clients cannot accept pool requests
    assert.equal(acceptPoolRequest(req7.id).ok, false);

    // Freelancer_1 accepts req7; Freelancer_2 accepts req8
    signInFreelancer('freelancer_1@brief.test');
    assert.equal(acceptPoolRequest(req7.id).ok, true);
    signInFreelancer('freelancer_2@brief.test');
    assert.equal(acceptPoolRequest(req8.id).ok, true);

    // Freelancer_3 cannot see either accepted request in pool or accepted list
    signInFreelancer('freelancer_3@brief.test');
    assert.equal(getPoolRequests().some((r) => r.id === req7.id || r.id === req8.id), false);
    assert.equal(getVisibleRequestsForUser().length, 0);
    assert.equal(canUserAccessRequest(req7.id), false);
    assert.equal(canUserAccessRequest(req8.id), false);

    // client_7 only sees req7; client_8 only sees req8
    signInClient('client_7@brief.test');
    assert.deepEqual(getVisibleRequestsForUser().map((r) => r.id), [req7.id]);
    signInClient('client_8@brief.test');
    assert.deepEqual(getVisibleRequestsForUser().map((r) => r.id), [req8.id]);
  });

  it('runs main workflow end-to-end: contradictions, manual category/label, reply undo, checklist, and full report', () => {
    signInClient('client_9@brief.test');
    const req = submitClientRequest({
      title: 'Event Site',
      text: 'Build a modern website. No login needed. Users can sign in. Support alumni spotlight wall.',
    });

    signInFreelancer('freelancer_1@brief.test');
    assert.equal(acceptPoolRequest(req.id).ok, true);

    // Contradiction flagged, unrecognised statement classified by hand
    assert.equal(getState().contradictions.length, 1);
    const unrec = getState().items.find((i) => i.category === 'unclassified');
    assert.ok(unrec);
    updateItemDetails(unrec.id, { category: 'features' });
    updateItemStatus(unrec.id, 'confirmed');

    // Send pages question -> client replies -> undo -> re-reply
    const pagesQ = getState().questions.find((q) => q.sourceKey === 'missing:pages');
    assert.ok(pagesQ);
    sendQuestionToClient(pagesQ.id, req.id);

    signInClient('client_9@brief.test');
    assert.equal(applyQuestionReply(pagesQ.id, '5').outcomeStatus, 'confirmed');
    assert.equal(undoQuestionReply(pagesQ.id), true);
    assert.equal(getUnreadQuestionsCountForRequest(getActiveRequest()), 1);
    assert.equal(applyQuestionReply(pagesQ.id, '6').outcomeStatus, 'confirmed');

    // Freelancer updates checklist status, sends update, and exports full report
    signInFreelancer('freelancer_1@brief.test');
    selectRequest(req.id);
    const task = getState().checklist.find((t) => /6 pages/i.test(t.title));
    assert.ok(task);
    updateTask(task.id, { status: 'Done' });
    sendUpdateToClient(req.id);

    const score = getClarityScore();
    assert.ok(score.settled >= 3);
    const report = formatFullReportAsText();
    assert.match(report, /CLARITY SCORE/);
    assert.match(report, /CONTRADICTIONS FLAGGED/);
    assert.match(report, /Client reply \(confirmed\): "6"/);
    assert.match(report, /\[Done\] 6 pages/);
  });
});
