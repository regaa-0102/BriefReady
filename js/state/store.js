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

let state = createInitialState();
let currentUser = null;
const listeners = new Set();

function nextId(prefix) {
  const id = `${prefix}-${state.seq}`;
  state.seq += 1;
  return id;
}

function notify() {
  for (const fn of listeners) {
    fn(state);
  }
}

function logActivity(message) {
  state.activityLog.unshift({
    id: nextId('log'),
    time: nowLabel(),
    message,
  });
  if (state.activityLog.length > 50) {
    state.activityLog.length = 50;
  }
}

function recomputeMissingChecks() {
  state.missingChecks = evaluateMissingChecks(state.rawText, state.items);
}

function recomputeContradictions() {
  state.contradictions = detectContradictions(state.items);
}

function syncBriefFromItems() {
  const autos = buildBriefAutoValues(state.items);
  for (const section of BRIEF_SECTIONS) {
    const current = state.briefSections[section.id];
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

function syncChecklistFromItems({ isInitial = false } = {}) {
  const confirmedItems = state.items.filter((i) => i.status === 'confirmed');
  const confirmedIds = new Set(confirmedItems.map((i) => i.id));

  // Keep custom tasks, keep user-edited linked tasks (flag outdated if no longer confirmed)
  const kept = [];
  for (const task of state.checklist) {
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
      id: nextId('task'),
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

  state.checklist = kept;
}

function buildGeneratedQuestions() {
  const candidates = [];

  for (const item of state.items) {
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
  for (const v of state.vagueWords) {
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

  for (const c of state.contradictions) {
    candidates.push({
      sourceKey: `contradiction:${c.type}:${[c.itemIdA, c.itemIdB].sort().join(':')}`,
      sourceType: 'Contradiction',
      priority: 'High',
      text: c.question,
      reason: `${c.label}: "${c.phraseA}" vs "${c.phraseB}"`,
      evidence: `"${c.phraseA}" vs "${c.phraseB}"`,
    });
  }

  for (const check of state.missingChecks) {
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

function syncQuestionsFromAnalysis() {
  const generated = buildGeneratedQuestions();
  const generatedByKey = new Map(generated.map((g) => [g.sourceKey, g]));

  const kept = [];
  for (const q of state.questions) {
    if (q.isCustom) {
      kept.push(q);
      continue;
    }
    const fresh = generatedByKey.get(q.sourceKey);
    if (fresh) {
      kept.push({
        ...q,
        sourceOutdated: false,
        text: q.userEdited ? q.text : fresh.text,
        priority: q.userEdited ? q.priority : fresh.priority,
        reason: fresh.reason,
        evidence: fresh.evidence,
        sourceType: fresh.sourceType,
      });
    } else if (q.reply) {
      kept.push({ ...q, sourceOutdated: false });
    } else if (q.userEdited) {
      kept.push({ ...q, sourceOutdated: true });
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
      id: nextId('q'),
      sourceKey: g.sourceKey,
      sourceType: g.sourceType,
      priority: g.priority,
      text: g.text,
      reason: g.reason,
      evidence: g.evidence,
      userEdited: false,
      isCustom: false,
      sourceOutdated: false,
    });
  }

  sortQuestions(kept);
  state.questions = kept;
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

function syncProgressUpdate() {
  const autoText = buildProgressAutoText(state.checklist);
  state.progressUpdate.autoText = autoText;
  if (!state.progressUpdate.userEdited) {
    state.progressUpdate.text = autoText;
  }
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
  notify();
  return { ok: true, user: currentUser };
}

export function signOut() {
  currentUser = null;
  notify();
}

export function getState() {
  return state;
}

export function hasUnsavedWork() {
  return state.analyzed || state.draftRequest.trim().length > 0 || state.hasUserEdits;
}

export function getCounts() {
  if (!state.analyzed) {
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
  const confirmed = state.items.filter((i) => i.status === 'confirmed').length;
  const unclear = state.items.filter((i) => i.status === 'unclear').length;
  const excluded = state.items.filter((i) => i.status === 'excluded').length;
  const missing = state.missingChecks.filter((c) => c.status === 'missing').length;
  return {
    confirmed,
    unclear,
    missing,
    excluded,
    vagueWords: state.vagueWords.length,
    contradictions: state.contradictions.length,
    openQuestions: state.questions.filter((q) => !q.reply || q.reply.outcomeStatus === 'unclear').length,
    tasksTotal: state.checklist.length,
    tasksDone: state.checklist.filter((t) => t.status === 'Done').length,
  };
}

export function getClarityScore() {
  if (!state.analyzed) {
    return { settled: 0, total: 12, pct: 0, decisions: [] };
  }
  const decisions = [
    {
      id: 'projectType',
      label: 'Project Type',
      settled: state.items.some((i) => i.category === 'projectType' && i.status === 'confirmed'),
    },
    ...state.missingChecks.map((check) => ({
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
  const input = String(text ?? state.draftRequest);
  if (!input.trim()) return false;

  const result = analyzeRequest(input);
  state.draftRequest = input;
  state.rawText = input;
  state.analyzed = true;
  state.items = result.items;
  state.vagueWords = result.vagueWords;
  state.missingChecks = result.missingChecks;
  state.contradictions = result.contradictions;
  state.analysisFilter = 'all';
  state.analysisCategoryFilter = 'all';
  state.showAllQuestions = false;

  // Reset derived outputs cleanly for the new analysis
  state.briefSections = Object.fromEntries(
    BRIEF_SECTIONS.map((s) => [s.id, { value: 'To be confirmed', autoValue: 'To be confirmed', userEdited: false }])
  );
  state.checklist = [];
  state.questions = [];
  state.progressUpdate = { text: '', autoText: '', userEdited: false };
  state.editDrafts = { analysis: {}, checklist: {}, questions: {} };
  state.hasUserEdits = false;

  syncBriefFromItems();
  syncChecklistFromItems({ isInitial: true });
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(
    `Analysed request (${result.counts.confirmed} Confirmed, ${result.counts.unclear} Unclear, ${result.counts.missing} Missing).`
  );
  notify();
  return true;
}

export function clearAll() {
  state = createInitialState();
  currentUser = null;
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
  const item = state.items.find((i) => i.id === itemId);
  if (!item || item.status === newStatus) return;

  const oldStatus = item.status;
  item.status = newStatus;
  item.isExclusion = newStatus === 'excluded';
  if (newStatus === 'unclear' && !item.question) {
    item.question = `Please clarify: "${item.exactPhrase}"`;
  }
  state.hasUserEdits = true;

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Changed "${item.title}" from ${oldStatus} to ${newStatus}. Synced downstream views.`);
  notify();
}

export function updateItemDetails(itemId, { title, category, reason }) {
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

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
  syncChecklistFromItems();
  syncQuestionsFromAnalysis();
  syncProgressUpdate();

  logActivity(`Edited analysis item "${item.title}".`);
  notify();
}

/* Project Brief actions */
export function updateBriefSection(sectionId, value) {
  const sec = state.briefSections[sectionId];
  if (!sec) return;
  sec.value = String(value);
  sec.userEdited = true;
  state.hasUserEdits = true;
}

export function resetBriefSection(sectionId) {
  const sec = state.briefSections[sectionId];
  if (!sec) return;
  sec.value = sec.autoValue;
  sec.userEdited = false;
  logActivity(`Reset brief section "${BRIEF_SECTIONS.find((s) => s.id === sectionId)?.label || sectionId}" from Analysis.`);
  notify();
}

export function formatBriefAsText() {
  const lines = [
    'BriefReady – Project Brief',
    'Clarity Before Commitment.',
    `Generated: ${new Date().toLocaleDateString()}`,
    '',
    'Note: Built from confirmed items only. Unconfirmed details are marked "To be confirmed".',
    '',
  ];

  for (const section of BRIEF_SECTIONS) {
    const data = state.briefSections[section.id];
    lines.push(section.label.toUpperCase());
    lines.push(data.value || 'To be confirmed');
    lines.push('');
  }

  return lines.join('\n').trim();
}

/* Checklist actions */
export function addTask({ title, description = '', owner = 'Team', status = 'To Do' }) {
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
  syncProgressUpdate();
  logActivity(`Added checklist task "${cleanTitle}".`);
  notify();
}

export function updateTask(taskId, patch) {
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
  syncProgressUpdate();
  logActivity(`Updated task "${task.title}" (${task.status}).`);
  notify();
}

export function deleteTask(taskId) {
  const idx = state.checklist.findIndex((t) => t.id === taskId);
  if (idx === -1) return;
  const [removed] = state.checklist.splice(idx, 1);
  clearEditDraft('checklist', taskId);
  state.hasUserEdits = true;
  syncProgressUpdate();
  logActivity(`Deleted checklist task "${removed.title}".`);
  notify();
}

/* Client Questions actions */
export function addQuestion({ text, priority = 'Medium', reason = '' }) {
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
    userEdited: true,
    isCustom: true,
    sourceOutdated: false,
  });
  sortQuestions(state.questions);
  state.hasUserEdits = true;
  logActivity('Added a custom client question.');
  notify();
  return true;
}

export function updateQuestion(questionId, { text, priority }) {
  const q = state.questions.find((item) => item.id === questionId);
  if (!q) return;
  if (text !== undefined && String(text).trim()) q.text = String(text).trim();
  if (priority && PRIORITY_ORDER[priority] !== undefined) q.priority = priority;
  q.userEdited = true;
  sortQuestions(state.questions);
  state.hasUserEdits = true;
  logActivity('Edited a client question.');
  notify();
}

export function deleteQuestion(questionId) {
  const idx = state.questions.findIndex((q) => q.id === questionId);
  if (idx === -1) return;
  state.questions.splice(idx, 1);
  clearEditDraft('questions', questionId);
  state.hasUserEdits = true;
  logActivity('Deleted a client question.');
  notify();
}

export function applyQuestionReply(questionId, replyText) {
  const q = state.questions.find((item) => item.id === questionId);
  if (!q) return null;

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

  recomputeMissingChecks();
  recomputeContradictions();
  syncBriefFromItems();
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
  state.progressUpdate.text = String(text);
  state.progressUpdate.userEdited = true;
  state.hasUserEdits = true;
}

export function resetProgressUpdate() {
  state.progressUpdate.text = state.progressUpdate.autoText;
  state.progressUpdate.userEdited = false;
  logActivity('Reset progress update from current checklist statuses.');
  notify();
}
