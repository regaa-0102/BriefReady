import { analyzeRequest, detectContradictions, evaluateClientReply, evaluateMissingChecks } from '../engine/analyzer.js';
import { CATEGORY_MAP, CATEGORY_PRIORITY } from '../engine/rules.js';

const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 };
export const TASK_STATUSES = ['To Do', 'In Progress', 'Done', 'Waiting on Client'];
export const DEMO_CLIENT_ACCOUNTS = Array.from({ length: 9 }, (_, i) => `client_${i + 1}@brief.test`);
export const DEMO_FREELANCER_ACCOUNTS = Array.from({ length: 3 }, (_, i) => `freelancer_${i + 1}@brief.test`);

const CLIENT_SET = new Set(DEMO_CLIENT_ACCOUNTS);
const FREELANCER_SET = new Set(DEMO_FREELANCER_ACCOUNTS);

const BRIEF_SECTIONS = [
  { id: 'projectType', label: 'Project Type' },
  { id: 'features', label: 'Confirmed Features' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'technologies', label: 'Technologies' },
  { id: 'deadlines', label: 'Dates & Deadlines' },
  { id: 'budget', label: 'Budget' },
  { id: 'responsibilities', label: 'Responsibilities & Owners' },
  { id: 'constraints', label: 'Constraints' },
  { id: 'exclusions', label: 'Out of Scope / Exclusions' },
  { id: 'acceptanceCriteria', label: 'Acceptance Criteria' },
];

export { BRIEF_SECTIONS };

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function normalizeTextKey(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function uniqueStrings(list) {
  const seen = new Set();
  const out = [];
  for (const val of list) {
    const clean = String(val || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function buildBriefAutoValues(items) {
  const confirmed = items.filter((i) => i.status === 'confirmed');
  const excluded = items.filter((i) => i.status === 'excluded' || i.isExclusion);

  const byCategory = (cat) => uniqueStrings(confirmed.filter((i) => i.category === cat).map((i) => i.title));

  const formatList = (arr) => (arr.length > 0 ? arr.map((t) => `- ${t}`).join('\n') : 'To be confirmed');

  return {
    projectType: formatList(byCategory('projectType')),
    features: formatList(byCategory('features')),
    deliverables: formatList(byCategory('deliverables')),
    technologies: formatList(byCategory('technologies')),
    deadlines: formatList(byCategory('deadlines')),
    budget: formatList(byCategory('budget')),
    responsibilities: formatList(byCategory('responsibilities')),
    constraints: formatList(byCategory('constraints').filter((t) => !/^Excluded:/i.test(t))),
    exclusions: excluded.length > 0
      ? uniqueStrings(excluded.map((i) => i.exactPhrase)).map((t) => `- ${t}`).join('\n')
      : 'To be confirmed',
    acceptanceCriteria: formatList(byCategory('acceptanceCriteria')),
  };
}

function defaultOwnerForCategory(category) {
  if (category === 'budget' || category === 'deadlines') return 'Client';
  if (category === 'responsibilities') return 'Assigned Party';
  return 'Team';
}

function buildProgressAutoText(tasks) {
  if (!tasks.length) {
    return [
      'Project Progress Update',
      '',
      'No checklist tasks have been created yet. Confirm requirements and add checklist items to generate a status update.',
    ].join('\n');
  }

  const done = tasks.filter((t) => t.status === 'Done');
  const inProgress = tasks.filter((t) => t.status === 'In Progress');
  const waiting = tasks.filter((t) => t.status === 'Waiting on Client');
  const todo = tasks.filter((t) => t.status === 'To Do');

  const lines = [
    'Project Progress Update',
    '',
    `Summary: ${done.length} of ${tasks.length} tasks completed.`,
    '',
    'Completed:',
    ...(done.length > 0 ? done.map((t) => `- ${t.title}`) : ['- No tasks are marked as completed yet.']),
    '',
    'In Progress:',
    ...(inProgress.length > 0 ? inProgress.map((t) => `- ${t.title}`) : ['- None currently in progress.']),
    '',
    'Waiting on Client:',
    ...(waiting.length > 0 ? waiting.map((t) => `- ${t.title}`) : ['- Nothing currently waiting on client input.']),
    '',
    'To Do:',
    ...(todo.length > 0 ? todo.map((t) => `- ${t.title}`) : ['- No remaining To Do tasks.']),
  ];

  return lines.join('\n');
}

function createInitialState() {
  return {
    draftRequest: '',
    analyzed: false,
    rawText: '',
    items: [],
    vagueWords: [],
    missingChecks: [],
    contradictions: [],
    briefSections: Object.fromEntries(
      BRIEF_SECTIONS.map((s) => [s.id, { value: 'To be confirmed', autoValue: 'To be confirmed', userEdited: false }])
    ),
    checklist: [],
    questions: [],
    progressUpdate: {
      text: buildProgressAutoText([]),
      autoText: buildProgressAutoText([]),
      userEdited: false,
    },
    activityLog: [],
    seq: 1,
    hasUserEdits: false,
    // View UI filter state (in memory)
    analysisFilter: 'all',
    analysisCategoryFilter: 'all',
    showAllQuestions: false,
    editDrafts: { analysis: {}, checklist: {}, questions: {} },
  };
}

const DEMO_SEED_SPECS = [
  {
    id: 'demo-req-1',
    title: 'College Event & Registration Website',
    clientEmail: 'client_1@brief.test',
    text: 'Build a college website with student registration and event calendar. Budget is ₹50,000. Launch by 25 December. The client will provide the content.',
  },
  {
    id: 'demo-req-2',
    title: 'Local Bakery Ordering App',
    clientEmail: 'client_2@brief.test',
    text: 'Can you make a simple app ASAP? No payment gateway needed. Users can sign in to track orders. Budget is 5000.',
  },
  {
    id: 'demo-req-3',
    title: 'Coaching Institute Portal',
    clientEmail: 'client_3@brief.test',
    text:
      'Build a responsive web application for university students with login, course catalog, and search filters. ' +
      'Deliverables include Figma wireframes, source code, and 5 pages built with React and PostgreSQL. ' +
      'Target deadline is by 15 March 2027. Approved budget is ₹1,50,000. ' +
      'The client will provide the content and manage hosting on Vercel.',
  },
];

let standaloneState = createInitialState();
let state = standaloneState;
let currentUser = null;
let activeRequestId = null;
let reqSeq = 1;
let userDirty = false;
const listeners = new Set();

function nextId(prefix, ws = state) {
  const id = `${prefix}-${ws.seq}`;
  ws.seq += 1;
  return id;
}

function notify() {
  for (const fn of listeners) {
    fn(state);
  }
}

function logActivity(message, ws = state) {
  ws.activityLog.unshift({
    id: nextId('log', ws),
    time: nowLabel(),
    message,
  });
  if (ws.activityLog.length > 50) {
    ws.activityLog.length = 50;
  }
}

function recomputeMissingChecks(ws = state) {
  ws.missingChecks = evaluateMissingChecks(ws.rawText, ws.items);
}

function recomputeContradictions(ws = state) {
  ws.contradictions = detectContradictions(ws.items);
}

function syncBriefFromItems(ws = state) {
  const autos = buildBriefAutoValues(ws.items);
  for (const section of BRIEF_SECTIONS) {
    const current = ws.briefSections[section.id];
    current.autoValue = autos[section.id];
    if (!current.userEdited) {
      current.value = autos[section.id];
    }
  }
}

function itemEvidenceLabel(source) {
  return source.evidenceSource === 'Client reply'
    ? `Confirmed ${source.categoryLabel.toLowerCase()} — Client reply: "${source.replyText || source.exactPhrase}"`
    : `Confirmed ${source.categoryLabel.toLowerCase()} — from request: "${source.exactPhrase}"`;
}

function syncChecklistFromItems({ isInitial = false, ws = state } = {}) {
  const confirmedItems = ws.items.filter((i) => i.status === 'confirmed');
  const confirmedIds = new Set(confirmedItems.map((i) => i.id));

  // Keep custom tasks, keep user-edited linked tasks (flag outdated if no longer confirmed)
  const kept = [];
  for (const task of ws.checklist) {
    if (!task.sourceItemId) {
      kept.push(task);
      continue;
    }
    if (confirmedIds.has(task.sourceItemId)) {
      const source = confirmedItems.find((i) => i.id === task.sourceItemId);
      kept.push({
        ...task,
        sourceOutdated: false,
        title: task.userEdited ? task.title : source.title,
        description: task.userEdited
          ? task.description
          : itemEvidenceLabel(source),
      });
    } else if (task.userEdited) {
      kept.push({ ...task, sourceOutdated: true });
    }
    // Unedited tasks whose source item is no longer confirmed are removed cleanly.
  }

  // Add tasks for newly confirmed items that do not have a task yet
  const existingSourceIds = new Set(kept.map((t) => t.sourceItemId).filter(Boolean));
  for (const item of confirmedItems) {
    if (existingSourceIds.has(item.id)) continue;
    // On fresh initial analysis, skip duplicate titles inside same category
    if (isInitial) {
      const duplicate = kept.some(
        (t) => t.category === item.category && normalizeTextKey(t.title) === normalizeTextKey(item.title)
      );
      if (duplicate) continue;
    }
    kept.push({
      id: nextId('task', ws),
      sourceItemId: item.id,
      category: item.category,
      title: item.title,
      description: itemEvidenceLabel(item),
      owner: defaultOwnerForCategory(item.category),
      status: 'To Do',
      userEdited: false,
      sourceOutdated: false,
    });
  }

  ws.checklist = kept;
}

function buildGeneratedQuestions(ws = state) {
  const candidates = [];

  for (const item of ws.items) {
    if (item.status !== 'unclear') continue;
    candidates.push({
      sourceKey: `item:${item.id}`,
      sourceType: 'Unclear item',
      priority: item.priority || 'Medium',
      text: item.question || `Please clarify: "${item.exactPhrase}"`,
      reason: item.reason || 'Mentioned in the request but unclear.',
      evidence: item.exactPhrase,
    });
  }

  // Deduplicate vague words by termId
  const seenVague = new Set();
  for (const v of ws.vagueWords) {
    if (seenVague.has(v.termId)) continue;
    seenVague.add(v.termId);
    candidates.push({
      sourceKey: `vague:${v.termId}`,
      sourceType: `Vague word ("${v.term}")`,
      priority: v.termId === 'quickly' || v.termId === 'asap' ? 'High' : 'Medium',
      text: v.question,
      reason: v.why,
      evidence: v.exactPhrase,
    });
  }

  for (const c of ws.contradictions) {
    candidates.push({
      sourceKey: `contradiction:${c.type}:${[c.itemIdA, c.itemIdB].sort().join(':')}`,
      sourceType: 'Contradiction',
      priority: 'High',
      text: c.question,
      reason: `${c.label}: "${c.phraseA}" vs "${c.phraseB}"`,
      evidence: `"${c.phraseA}" vs "${c.phraseB}"`,
    });
  }

  for (const check of ws.missingChecks) {
    if (check.status !== 'missing') continue;
    candidates.push({
      sourceKey: `missing:${check.id}`,
      sourceType: `Missing (${check.label})`,
      priority: check.priority || 'Medium',
      text: check.question,
      reason: check.description,
      evidence: '',
    });
  }

  // Deduplicate by normalized text, keeping highest priority
  const byText = new Map();
  for (const c of candidates) {
    const key = normalizeTextKey(c.text);
    const prev = byText.get(key);
    if (!prev || PRIORITY_ORDER[c.priority] < PRIORITY_ORDER[prev.priority]) {
      byText.set(key, c);
    }
  }

  return Array.from(byText.values());
}

function syncQuestionsFromAnalysis(ws = state) {
  const generated = buildGeneratedQuestions(ws);
  const generatedByKey = new Map(generated.map((g) => [g.sourceKey, g]));

  const kept = [];
  for (const q of ws.questions) {
    if (q.isCustom) {
      kept.push(q);
      continue;
    }
    const fresh = generatedByKey.get(q.sourceKey);
    if (fresh) {
      kept.push({
        ...q,
        sentToClient: Boolean(q.sentToClient),
        sourceOutdated: false,
        text: q.userEdited ? q.text : fresh.text,
        priority: q.userEdited ? q.priority : fresh.priority,
        reason: fresh.reason,
        evidence: fresh.evidence,
        sourceType: fresh.sourceType,
      });
    } else if (q.reply || q.sentToClient) {
      kept.push({ ...q, sentToClient: Boolean(q.sentToClient), sourceOutdated: false });
    } else if (q.userEdited) {
      kept.push({ ...q, sentToClient: Boolean(q.sentToClient), sourceOutdated: true });
    }
  }

  const existingKeys = new Set(kept.map((q) => q.sourceKey).filter(Boolean));
  const existingTextKeys = new Set(kept.map((q) => normalizeTextKey(q.text)));

  for (const g of generated) {
    if (existingKeys.has(g.sourceKey)) continue;
    const tKey = normalizeTextKey(g.text);
    if (existingTextKeys.has(tKey)) continue;
    existingTextKeys.add(tKey);
    kept.push({
      id: nextId('q', ws),
      sourceKey: g.sourceKey,
      sourceType: g.sourceType,
      priority: g.priority,
      text: g.text,
      reason: g.reason,
      evidence: g.evidence,
      sentToClient: false,
      userEdited: false,
      isCustom: false,
      sourceOutdated: false,
    });
  }

  sortQuestions(kept);
  ws.questions = kept;
}

function questionSeqNum(id) {
  const m = String(id || '').match(/(\d+)$/);
  return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
}

function sortQuestions(list) {
  list.sort((a, b) => {
    const pDiff = (PRIORITY_ORDER[a.priority] ?? 1) - (PRIORITY_ORDER[b.priority] ?? 1);
    if (pDiff !== 0) return pDiff;
    const nDiff = questionSeqNum(a.id) - questionSeqNum(b.id);
    if (nDiff !== 0) return nDiff;
    return String(a.id).localeCompare(String(b.id));
  });
}

function syncProgressUpdate(ws = state) {
  const autoText = buildProgressAutoText(ws.checklist);
  ws.progressUpdate.autoText = autoText;
  if (!ws.progressUpdate.userEdited) {
    ws.progressUpdate.text = autoText;
  }
}

function populateWorkspaceFromAnalysis(ws, text) {
  const input = String(text || '');
  const result = analyzeRequest(input);
  ws.draftRequest = input;
  ws.rawText = input;
  ws.analyzed = true;
  ws.items = result.items;
  ws.vagueWords = result.vagueWords;
  ws.missingChecks = result.missingChecks;
  ws.contradictions = result.contradictions;
  ws.analysisFilter = 'all';
  ws.analysisCategoryFilter = 'all';
  ws.showAllQuestions = false;

  ws.briefSections = Object.fromEntries(
    BRIEF_SECTIONS.map((s) => [s.id, { value: 'To be confirmed', autoValue: 'To be confirmed', userEdited: false }])
  );
  ws.checklist = [];
  ws.questions = [];
  ws.progressUpdate = { text: '', autoText: '', userEdited: false };
  ws.editDrafts = { analysis: {}, checklist: {}, questions: {} };
  ws.hasUserEdits = false;

  syncBriefFromItems(ws);
  syncChecklistFromItems({ isInitial: true, ws });
  syncQuestionsFromAnalysis(ws);
  syncProgressUpdate(ws);
  logActivity(
    `Analysed request (${result.counts.confirmed} Confirmed, ${result.counts.unclear} Unclear, ${result.counts.missing} Missing).`,
    ws
  );
  return result;
}

function createInitialBriefConfirmation() {
  return {
    status: 'not_sent',
    sentAt: null,
    sentBy: null,
    sentSnapshot: null,
    respondedAt: null,
    respondedBy: null,
    clientComment: '',
  };
}

function getBriefContentSnapshot(ws = state) {
  return JSON.stringify(
    BRIEF_SECTIONS.map((s) => [s.id, String(ws.briefSections[s.id]?.value || 'To be confirmed').trim()])
  );
}

function invalidateBriefConfirmationIfNeeded(ws = state) {
  const req = demoRequests.find((r) => r.workspace === ws);
  if (!req || !req.briefConfirmation) return false;
  if (req.briefConfirmation.status === 'confirmed') {
    const currentSnap = getBriefContentSnapshot(ws);
    if (currentSnap !== req.briefConfirmation.sentSnapshot) {
      req.briefConfirmation.status = 'needs_reconfirmation';
      logActivity('Brief changed after client confirmation — marked as needing confirmation again.', ws);
      return true;
    }
  }
  return false;
}

function createDemoSeedRequests() {
  return DEMO_SEED_SPECS.map((spec) => {
    const ws = createInitialState();
    populateWorkspaceFromAnalysis(ws, spec.text);
    return {
      id: spec.id,
      title: spec.title,
      clientEmail: spec.clientEmail,
      freelancerEmail: null,
      isDemo: true,
      createdAt: 'Demo data',
      sentQuestionsToClient: false,
      sentUpdatesToClient: [],
      briefConfirmation: createInitialBriefConfirmation(),
      workspace: ws,
    };
  });
}

let demoRequests = createDemoSeedRequests();

function isClientMutationBlocked() {
  return currentUser?.role === 'client';
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCurrentUser() {
  return currentUser;
}

export function signInClient(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) {
    return { ok: false, error: 'Please enter a demo client email (client_1@brief.test to client_9@brief.test).' };
  }
  if (FREELANCER_SET.has(normalized)) {
    return { ok: false, error: 'Freelancer accounts cannot sign in on the Client Login page. Use Freelancer Login instead.' };
  }
  if (!CLIENT_SET.has(normalized)) {
    return { ok: false, error: 'Unknown client email. Allowed accounts: client_1@brief.test to client_9@brief.test.' };
  }
  currentUser = { role: 'client', email: normalized };
  const own = demoRequests.filter((r) => r.clientEmail === normalized);
  if (own.length > 0) {
    const prioritized = own.find(
      (r) =>
        r.workspace.questions.some((q) => q.sentToClient && !q.reply) ||
        r.briefConfirmation?.status === 'pending' ||
        r.briefConfirmation?.status === 'needs_reconfirmation' ||
        Boolean(r.freelancerEmail)
    ) || own[0];
    activeRequestId = prioritized.id;
    state = prioritized.workspace;
  } else {
    activeRequestId = null;
    state = createInitialState();
  }
  notify();
  return { ok: true, user: currentUser };
}

export function signInFreelancer(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) {
    return { ok: false, error: 'Please enter a demo freelancer email (freelancer_1@brief.test to freelancer_3@brief.test).' };
  }
  if (CLIENT_SET.has(normalized)) {
    return { ok: false, error: 'Client accounts cannot sign in on the Freelancer Login page. Use Client Login instead.' };
  }
  if (!FREELANCER_SET.has(normalized)) {
    return { ok: false, error: 'Unknown freelancer email. Allowed accounts: freelancer_1@brief.test to freelancer_3@brief.test.' };
  }
  currentUser = { role: 'freelancer', email: normalized };
  const mine = demoRequests.filter((r) => r.freelancerEmail === normalized);
  if (mine.length > 0) {
    activeRequestId = mine[0].id;
    state = mine[0].workspace;
  } else {
    activeRequestId = null;
    state = standaloneState;
  }
  notify();
  return { ok: true, user: currentUser };
}

export function signOut() {
  currentUser = null;
  activeRequestId = null;
  state = standaloneState;
  notify();
}

export function getPoolRequests() {
  if (currentUser?.role !== 'freelancer') return [];
  return demoRequests.filter((r) => r.freelancerEmail === null);
}

export function getVisibleRequestsForUser(user = currentUser) {
  if (!user) return [];
  if (user.role === 'client') {
    return demoRequests.filter((r) => r.clientEmail === user.email);
  }
  if (user.role === 'freelancer') {
    return demoRequests.filter((r) => r.freelancerEmail === user.email);
  }
  return [];
}

export function canUserAccessRequest(requestId, user = currentUser) {
  const req = demoRequests.find((r) => r.id === requestId);
  if (!req || !user) return false;
  if (user.role === 'client') return req.clientEmail === user.email;
  if (user.role === 'freelancer') return req.freelancerEmail === user.email;
  return false;
}

export function getActiveRequest() {
  if (!activeRequestId) return null;
  return demoRequests.find((r) => r.id === activeRequestId) || null;
}

export function selectRequest(requestId) {
  if (!canUserAccessRequest(requestId, currentUser)) return false;
  const req = demoRequests.find((r) => r.id === requestId);
  activeRequestId = req.id;
  state = req.workspace;
  notify();
  return true;
}

export function submitClientRequest({ title = '', text }) {
  if (currentUser?.role !== 'client') return null;
  const cleanText = String(text || '').trim();
  if (!cleanText) return null;

  const cleanTitle = String(title || '').trim() ||
    (cleanText.length > 52 ? `${cleanText.slice(0, 49).trim()}...` : cleanText);
  const ws = createInitialState();
  populateWorkspaceFromAnalysis(ws, cleanText);

  const req = {
    id: `req-${reqSeq}`,
    title: cleanTitle,
    clientEmail: currentUser.email,
    freelancerEmail: null,
    isDemo: false,
    createdAt: nowLabel(),
    sentQuestionsToClient: false,
    sentUpdatesToClient: [],
    briefConfirmation: createInitialBriefConfirmation(),
    workspace: ws,
  };
  reqSeq += 1;
  demoRequests.unshift(req);
  activeRequestId = req.id;
  state = req.workspace;
  userDirty = true;
  notify();
  return req;
}

export function acceptPoolRequest(requestId) {
  if (currentUser?.role !== 'freelancer') {
    return { ok: false, error: 'Only freelancers can accept requests from the common pool.' };
  }
  const req = demoRequests.find((r) => r.id === requestId && r.freelancerEmail === null);
  if (!req) {
    return { ok: false, error: 'Request is not available in the common pool.' };
  }
  req.freelancerEmail = currentUser.email;
  activeRequestId = req.id;
  state = req.workspace;
  userDirty = true;
  logActivity(`Accepted "${req.title}" from the common pool (${currentUser.email}).`, req.workspace);
  notify();
  return { ok: true, request: req };
}

export function sendQuestionToClient(questionId, requestId = activeRequestId) {
  if (currentUser?.role !== 'freelancer') return false;
  const req = demoRequests.find((r) => r.id === requestId && r.freelancerEmail === currentUser.email);
  if (!req) return false;
  const q = req.workspace.questions.find((item) => item.id === questionId);
  if (!q) return false;
  q.sentToClient = true;
  req.sentQuestionsToClient = true;
  userDirty = true;
  logActivity(`Sent question "${q.text}" to ${req.clientEmail}.`, req.workspace);
  notify();
  return true;
}

export function sendQuestionsToClient(requestId = activeRequestId) {
  if (currentUser?.role !== 'freelancer') return false;
  const req = demoRequests.find((r) => r.id === requestId && r.freelancerEmail === currentUser.email);
  if (!req) return false;
  let count = 0;
  for (const q of req.workspace.questions) {
    if (!q.sentToClient) count += 1;
    q.sentToClient = true;
  }
  req.sentQuestionsToClient = true;
  userDirty = true;
  logActivity(`Sent ${count || req.workspace.questions.length} question(s) to ${req.clientEmail}.`, req.workspace);
  notify();
  return true;
}

export function getSentQuestionsForRequest(req) {
  if (!req || !req.workspace) return [];
  return req.workspace.questions.filter((q) => q.sentToClient);
}

export function getUnreadQuestionsCountForRequest(req) {
  return getSentQuestionsForRequest(req).filter((q) => !q.reply).length;
}

export function sendBriefForConfirmation(requestId = activeRequestId) {
  if (currentUser?.role !== 'freelancer') return false;
  const req = demoRequests.find((r) => r.id === requestId && r.freelancerEmail === currentUser.email);
  if (!req) return false;
  req.briefConfirmation = {
    status: 'pending',
    sentAt: nowLabel(),
    sentBy: currentUser.email,
    sentSnapshot: getBriefContentSnapshot(req.workspace),
    respondedAt: null,
    respondedBy: null,
    clientComment: '',
  };
  userDirty = true;
  logActivity(`Sent project brief to ${req.clientEmail} for confirmation.`, req.workspace);
  notify();
  return true;
}

export function respondToBriefConfirmation(requestId = activeRequestId, { decision, comment = '' } = {}) {
  if (currentUser?.role !== 'client') return { ok: false, error: 'Only the client can confirm or request changes.' };
  const req = demoRequests.find((r) => r.id === requestId && r.clientEmail === currentUser.email);
  if (!req) return { ok: false, error: 'Project request not found for your account.' };
  const cleanComment = String(comment || '').trim();
  if (decision === 'request_changes' && !cleanComment) {
    return { ok: false, error: 'Please add a comment explaining the requested changes.' };
  }
  if (decision !== 'confirm' && decision !== 'request_changes') {
    return { ok: false, error: 'Invalid brief confirmation decision.' };
  }
  req.briefConfirmation = {
    ...req.briefConfirmation,
    status: decision === 'confirm' ? 'confirmed' : 'changes_requested',
    respondedAt: nowLabel(),
    respondedBy: currentUser.email,
    clientComment: cleanComment,
  };
  userDirty = true;
  logActivity(
    decision === 'confirm'
      ? `Client (${currentUser.email}) confirmed the project brief.`
      : `Client (${currentUser.email}) requested brief changes: "${cleanComment}".`,
    req.workspace
  );
  notify();
  return { ok: true, briefConfirmation: req.briefConfirmation };
}

export function sendUpdateToClient(requestId = activeRequestId) {
  if (currentUser?.role !== 'freelancer') return false;
  const req = demoRequests.find((r) => r.id === requestId && r.freelancerEmail === currentUser.email);
  if (!req) return false;
  const text = String(req.workspace.progressUpdate.text || '').trim();
  if (!text) return false;
  req.sentUpdatesToClient.unshift({
    id: nextId('upd', req.workspace),
    time: nowLabel(),
    sentBy: currentUser.email,
    text,
  });
  userDirty = true;
  logActivity(`Sent progress update to ${req.clientEmail}.`, req.workspace);
  notify();
  return true;
}

export function getState() {
  return state;
}

export function hasUnsavedWork() {
  return userDirty || standaloneState.analyzed || standaloneState.draftRequest.trim().length > 0 || standaloneState.hasUserEdits;
}

export function getCounts(ws = state) {
  if (!ws.analyzed) {
    return {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      excluded: 0,
      vagueWords: 0,
      contradictions: 0,
      openQuestions: 0,
      tasksTotal: 0,
      tasksDone: 0,
    };
  }
  const confirmed = ws.items.filter((i) => i.status === 'confirmed').length;
  const unclear = ws.items.filter((i) => i.status === 'unclear').length;
  const excluded = ws.items.filter((i) => i.status === 'excluded').length;
  const missing = ws.missingChecks.filter((c) => c.status === 'missing').length;
  return {
    confirmed,
    unclear,
    missing,
    excluded,
    vagueWords: ws.vagueWords.length,
    contradictions: ws.contradictions.length,
    openQuestions: ws.questions.filter((q) => !q.reply || q.reply.outcomeStatus === 'unclear').length,
    tasksTotal: ws.checklist.length,
    tasksDone: ws.checklist.filter((t) => t.status === 'Done').length,
  };
}

export function getClarityScore(ws = state) {
  if (!ws.analyzed) {
    return { settled: 0, total: 12, pct: 0, decisions: [] };
  }
  const decisions = [
    {
      id: 'projectType',
      label: 'Project Type',
      settled: ws.items.some((i) => i.category === 'projectType' && i.status === 'confirmed'),
    },
    ...ws.missingChecks.map((check) => ({
      id: check.id,
      label: check.label,
      settled: check.status === 'confirmed',
    })),
  ];
  const settled = decisions.filter((d) => d.settled).length;
  const total = decisions.length;
  const pct = total > 0 ? Math.round((settled / total) * 100) : 0;
  return { settled, total, pct, decisions };
}

export function getEditDraft(scope, id) {
  return state.editDrafts[scope]?.[id] || null;
}

export function setEditDraft(scope, id, draft) {
  if (!state.editDrafts[scope]) state.editDrafts[scope] = {};
  state.editDrafts[scope][id] = { ...draft };
  return state.editDrafts[scope][id];
}

export function updateEditDraft(scope, id, patch) {
  const existing = state.editDrafts[scope]?.[id];
  if (!existing) return;
  Object.assign(existing, patch);
}

export function clearEditDraft(scope, id) {
  if (state.editDrafts[scope]) {
    delete state.editDrafts[scope][id];
  }
}

export function setDraftRequest(text) {
  state.draftRequest = String(text ?? '');
  // Don't re-render whole view on every keystroke; notify only if needed
}

export function runAnalysis(text) {
  if (isClientMutationBlocked()) return false;
  const input = String(text ?? state.draftRequest);
  if (!input.trim()) return false;

  populateWorkspaceFromAnalysis(state, input);
  userDirty = true;
  notify();
  return true;
}

export function clearAll() {
  standaloneState = createInitialState();
  state = standaloneState;
  currentUser = null;
  activeRequestId = null;
  reqSeq = 1;
  userDirty = false;
  demoRequests = createDemoSeedRequests();
  notify();
}

export function setAnalysisFilters({ status, category }) {
  if (status !== undefined) state.analysisFilter = status;
  if (category !== undefined) state.analysisCategoryFilter = category;
  notify();
}

export function setShowAllQuestions(showAll) {
  state.showAllQuestions = Boolean(showAll);
  notify();
}

export function updateItemStatus(itemId, newStatus) {
  if (isClientMutationBlocked()) return false;
  const item = state.items.find((i) => i.id === itemId);
  if (!item || item.status === newStatus) return;

  const oldStatus = item.status;
  item.status = newStatus;
  item.isExclusion = newStatus === 'excluded';
  if (newStatus === 'unclear' && !item.question) {
    item.question = `Please clarify: "${item.exactPhrase}"`;
  }
  state.hasUserEdits = true;
  userDirty = true;

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  invalidateBriefConfirmationIfNeeded();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Changed "${item.title}" from ${oldStatus} to ${newStatus}. Synced downstream views.`);
  notify();
}

export function updateItemDetails(itemId, { title, category, reason }) {
  if (isClientMutationBlocked()) return false;
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return;

  const cleanTitle = String(title ?? '').trim();
  if (cleanTitle) item.title = cleanTitle;
  if (category && CATEGORY_MAP[category]) {
    if (item.category === 'unclassified') {
      item.wasUnclassified = true;
    }
    item.category = category;
    item.categoryLabel = CATEGORY_MAP[category];
    item.priority = CATEGORY_PRIORITY[category] || item.priority;
  }
  if (reason !== undefined) item.reason = String(reason).trim();
  item.userEdited = true;
  state.hasUserEdits = true;
  userDirty = true;

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  invalidateBriefConfirmationIfNeeded();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Edited analysis item "${item.title}".`);
  notify();
}

/* Project Brief actions */
export function updateBriefSection(sectionId, value) {
  if (isClientMutationBlocked()) return false;
  const sec = state.briefSections[sectionId];
  if (!sec) return;
  sec.value = String(value);
  sec.userEdited = true;
  state.hasUserEdits = true;
  userDirty = true;
  return invalidateBriefConfirmationIfNeeded();
}

export function resetBriefSection(sectionId) {
  if (isClientMutationBlocked()) return false;
  const sec = state.briefSections[sectionId];
  if (!sec) return;
  sec.value = sec.autoValue;
  sec.userEdited = false;
  invalidateBriefConfirmationIfNeeded();
  logActivity(`Reset brief section "${BRIEF_SECTIONS.find((s) => s.id === sectionId)?.label || sectionId}" from Analysis.`);
  notify();
}

export function formatBriefAsText(ws = state) {
  const lines = [
    'BriefReady – Project Brief',
    'Clarity Before Commitment.',
    `Generated: ${new Date().toLocaleDateString()}`,
    '',
    'Note: Built from confirmed items only. Unconfirmed details are marked "To be confirmed".',
    '',
  ];

  for (const section of BRIEF_SECTIONS) {
    const data = ws.briefSections[section.id];
    lines.push(section.label.toUpperCase());
    lines.push(data.value || 'To be confirmed');
    lines.push('');
  }

  return lines.join('\n').trim();
}

/* Checklist actions */
export function addTask({ title, description = '', owner = 'Team', status = 'To Do' }) {
  if (isClientMutationBlocked()) return false;
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle) return;
  state.checklist.push({
    id: nextId('task'),
    sourceItemId: null,
    category: 'custom',
    title: cleanTitle,
    description: String(description || '').trim(),
    owner: String(owner || 'Team').trim() || 'Team',
    status: TASK_STATUSES.includes(status) ? status : 'To Do',
    userEdited: true,
    sourceOutdated: false,
  });
  state.hasUserEdits = true;
  userDirty = true;
  syncProgressUpdate();
  logActivity(`Added checklist task "${cleanTitle}".`);
  notify();
}

export function updateTask(taskId, patch) {
  if (isClientMutationBlocked()) return false;
  const task = state.checklist.find((t) => t.id === taskId);
  if (!task) return;
  if (patch.title !== undefined && String(patch.title).trim()) {
    task.title = String(patch.title).trim();
    task.userEdited = true;
  }
  if (patch.description !== undefined) {
    task.description = String(patch.description).trim();
    task.userEdited = true;
  }
  if (patch.owner !== undefined) {
    task.owner = String(patch.owner).trim() || 'Unassigned';
    task.userEdited = true;
  }
  if (patch.status !== undefined && TASK_STATUSES.includes(patch.status)) {
    task.status = patch.status;
  }
  state.hasUserEdits = true;
  userDirty = true;
  syncProgressUpdate();
  logActivity(`Updated task "${task.title}" (${task.status}).`);
  notify();
}

export function deleteTask(taskId) {
  if (isClientMutationBlocked()) return false;
  const idx = state.checklist.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  const [removed] = state.checklist.splice(idx, 1);
  clearEditDraft('checklist', taskId);
  state.hasUserEdits = true;
  userDirty = true;
  syncProgressUpdate();
  logActivity(`Deleted checklist task "${removed.title}".`);
  notify();
}

/* Client Questions actions */
export function addQuestion({ text, priority = 'Medium', reason = '' }) {
  if (isClientMutationBlocked()) return false;
  const cleanText = String(text || '').trim();
  if (!cleanText) return;
  const key = normalizeTextKey(cleanText);
  if (state.questions.some((q) => normalizeTextKey(q.text) === key)) {
    return false;
  }
  state.questions.push({
    id: nextId('q'),
    sourceKey: null,
    sourceType: 'Custom question',
    priority: PRIORITY_ORDER[priority] !== undefined ? priority : 'Medium',
    text: cleanText,
    reason: String(reason || '').trim() || 'Added manually.',
    evidence: '',
    sentToClient: false,
    userEdited: true,
    isCustom: true,
    sourceOutdated: false,
  });
  sortQuestions(state.questions);
  state.hasUserEdits = true;
  userDirty = true;
  logActivity('Added a custom client question.');
  notify();
  return true;
}

export function updateQuestion(questionId, { text, priority }) {
  if (isClientMutationBlocked()) return false;
  const q = state.questions.find((item) => item.id === questionId);
  if (!q) return;
  if (text !== undefined && String(text).trim()) q.text = String(text).trim();
  if (priority && PRIORITY_ORDER[priority] !== undefined) q.priority = priority;
  q.userEdited = true;
  sortQuestions(state.questions);
  state.hasUserEdits = true;
  userDirty = true;
  logActivity('Edited a client question.');
  notify();
}

export function deleteQuestion(questionId) {
  if (isClientMutationBlocked()) return false;
  const idx = state.questions.findIndex((q) => q.id === questionId);
  if (idx === -1) return;
  state.questions.splice(idx, 1);
  clearEditDraft('questions', questionId);
  state.hasUserEdits = true;
  userDirty = true;
  logActivity('Deleted a client question.');
  notify();
}

export function applyQuestionReply(questionId, replyText) {
  const q = state.questions.find((item) => item.id === questionId);
  if (!q) return null;
  if (currentUser?.role === 'client' && !q.sentToClient) return null;

  const evalResult = evaluateClientReply(q, replyText, state.items);
  if (!evalResult) return null;

  const undoSnapshot = {
    modifiedItems: [],
    addedItemIds: [],
    prevReply: q.reply ? { ...q.reply } : null,
  };

  if (evalResult.promoteItemId) {
    const target = state.items.find((i) => i.id === evalResult.promoteItemId);
    if (target) {
      undoSnapshot.modifiedItems.push({ id: target.id, prev: { ...target } });
      if (!target.originalPhrase) {
        target.originalPhrase = target.exactPhrase;
      }
      target.status = evalResult.promoteStatus;
      target.isExclusion = evalResult.promoteStatus === 'excluded';
      target.evidenceSource = 'Client reply';
      target.replyText = evalResult.replyText;
      if (!target.userEdited && evalResult.newItems.length === 1 && evalResult.newItems[0].title) {
        target.title = evalResult.newItems[0].title;
      }
      target.reason = evalResult.promoteStatus === 'confirmed'
        ? 'Confirmed from client reply.'
        : evalResult.promoteStatus === 'excluded'
          ? 'Excluded per client reply.'
          : target.reason;
      if (evalResult.promoteStatus !== 'unclear') {
        target.question = '';
      }
    }
  } else {
    for (const newItem of evalResult.newItems) {
      const id = nextId('item-reply');
      state.items.push({ ...newItem, id });
      undoSnapshot.addedItemIds.push(id);
    }
  }

  q.reply = {
    text: evalResult.replyText,
    outcomeStatus: evalResult.outcomeStatus,
    summary: evalResult.summary,
    appliedAt: nowLabel(),
    undoSnapshot,
  };
  state.hasUserEdits = true;
  userDirty = true;

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  invalidateBriefConfirmationIfNeeded();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Applied client reply ("${evalResult.replyText}") — ${evalResult.outcomeStatus}.`);
  notify();
  return q.reply;
}

export function undoQuestionReply(questionId) {
  const q = state.questions.find((item) => item.id === questionId);
  if (!q || !q.reply || !q.reply.undoSnapshot) return false;

  const snap = q.reply.undoSnapshot;
  if (snap.addedItemIds.length > 0) {
    const removeIds = new Set(snap.addedItemIds);
    state.items = state.items.filter((item) => !removeIds.has(item.id));
  }
  for (const mod of snap.modifiedItems) {
    const idx = state.items.findIndex((i) => i.id === mod.id);
    if (idx !== -1) {
      state.items[idx] = { ...mod.prev };
    }
  }
  q.reply = snap.prevReply;

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  invalidateBriefConfirmationIfNeeded();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Undid client reply for "${q.text}".`);
  notify();
  return true;
}

export function formatQuestionsAsText() {
  if (!state.questions.length) return 'No open client questions.';
  const lines = ['Client Clarification Questions', ''];
  state.questions.forEach((q, idx) => {
    lines.push(`${idx + 1}. [${q.priority}] ${q.text}`);
    if (q.reply) {
      lines.push(`   Client reply (${q.reply.outcomeStatus}): "${q.reply.text}"`);
    }
  });
  return lines.join('\n');
}

export function formatFullReportAsText() {
  const clarity = getClarityScore();
  const sections = [
    'BriefReady – Full Project Review Report',
    'Clarity Before Commitment.',
    `Generated: ${new Date().toLocaleDateString()}`,
    'Note: Data is kept in browser memory only and is cleared on refresh.',
    '',
    'ORIGINAL REQUEST',
    state.rawText || '(None)',
    '',
    'CLARITY SCORE',
    `${clarity.settled} of ${clarity.total} important decisions settled (${clarity.pct}%)`,
  ];

  if (state.contradictions.length > 0) {
    sections.push('', 'CONTRADICTIONS FLAGGED');
    state.contradictions.forEach((c, idx) => {
      sections.push(`${idx + 1}. ${c.label}: "${c.phraseA}" vs "${c.phraseB}"`);
    });
  }

  sections.push(
    '',
    '========================================',
    formatBriefAsText(),
    '',
    '========================================',
    'CHECKLIST',
    ...(state.checklist.length > 0
      ? state.checklist.map((t) => `- [${t.status}] ${t.title} (Owner: ${t.owner})`)
      : ['- No checklist tasks yet.']),
    '',
    '========================================',
    formatQuestionsAsText(),
    '',
    '========================================',
    state.progressUpdate.text || 'No progress update yet.'
  );

  return sections.join('\n');
}

/* Progress Update actions */
export function updateProgressText(text) {
  if (isClientMutationBlocked()) return false;
  state.progressUpdate.text = String(text);
  state.progressUpdate.userEdited = true;
  state.hasUserEdits = true;
  userDirty = true;
}

export function resetProgressUpdate() {
  if (isClientMutationBlocked()) return false;
  state.progressUpdate.text = state.progressUpdate.autoText;
  state.progressUpdate.userEdited = false;
  logActivity('Reset progress update from current checklist statuses.');
  notify();
}
