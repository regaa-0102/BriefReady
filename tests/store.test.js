import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  addQuestion,
  addTask,
  applyQuestionReply,
  clearAll,
  formatBriefAsText,
  formatFullReportAsText,
  formatQuestionsAsText,
  getClarityScore,
  getCounts,
  getState,
  hasUnsavedWork,
  resetBriefSection,
  resetProgressUpdate,
  runAnalysis,
  setShowAllQuestions,
  undoQuestionReply,
  updateBriefSection,
  updateItemDetails,
  updateItemStatus,
  updateProgressText,
  updateQuestion,
  updateTask,
} from '../js/state/store.js';

describe('BriefReady store sync & edit protection', () => {
  beforeEach(() => {
    clearAll();
  });

  it('starts empty with no fake data and no unsaved work', () => {
    const state = getState();
    assert.equal(state.analyzed, false);
    assert.equal(hasUnsavedWork(), false);
    assert.deepEqual(getCounts(), {
      confirmed: 0,
      unclear: 0,
      missing: 0,
      excluded: 0,
      vagueWords: 0,
      contradictions: 0,
      openQuestions: 0,
      tasksTotal: 0,
      tasksDone: 0,
    });
  });

  it('builds brief strictly from Confirmed items and marks rest "To be confirmed"', () => {
    runAnalysis('We might use React. No payment gateway needed.');
    const state = getState();

    // React is unclear, so technologies brief section must be "To be confirmed"
    assert.equal(state.briefSections.technologies.value, 'To be confirmed');
    assert.equal(state.briefSections.budget.value, 'To be confirmed');
    assert.equal(state.briefSections.features.value, 'To be confirmed');
    // Excluded item appears in exclusions
    assert.match(state.briefSections.exclusions.value, /payment gateway/i);

    const txt = formatBriefAsText();
    assert.match(txt, /To be confirmed/);
  });

  it('syncs downstream views when relabelling without overwriting hand-edited text', () => {
    runAnalysis('We might use React. Build a website.');
    let state = getState();
    const reactItem = state.items.find((i) => /react/i.test(i.exactPhrase));
    assert.ok(reactItem);
    assert.equal(reactItem.status, 'unclear');

    // Hand-edit the technologies brief section AND the React question
    updateBriefSection('technologies', 'Custom note: waiting on team vote.');
    const reactQ = state.questions.find((q) => q.sourceKey === `item:${reactItem.id}`);
    assert.ok(reactQ);
    updateQuestion(reactQ.id, { text: 'Custom edited question about React?' });

    // Relabel React from unclear -> confirmed
    updateItemStatus(reactItem.id, 'confirmed');
    state = getState();

    // Brief autoValue updated to include React, BUT user-edited value is preserved!
    assert.match(state.briefSections.technologies.autoValue, /React/i);
    assert.equal(state.briefSections.technologies.value, 'Custom note: waiting on team vote.');
    assert.equal(state.briefSections.technologies.userEdited, true);

    // Checklist received a new task for React automatically
    assert.ok(state.checklist.some((t) => t.sourceItemId === reactItem.id));

    // Hand-edited question was kept and flagged sourceOutdated instead of silently deleted
    const preservedQ = state.questions.find((q) => q.id === reactQ.id);
    assert.ok(preservedQ);
    assert.equal(preservedQ.text, 'Custom edited question about React?');
    assert.equal(preservedQ.sourceOutdated, true);

    // Explicit reset restores regenerated brief text
    resetBriefSection('technologies');
    assert.match(getState().briefSections.technologies.value, /React/i);
  });

  it('only describes Done tasks as completed in Progress Update', () => {
    runAnalysis('Build a college website with student registration by 25 December.');
    let state = getState();
    assert.ok(state.checklist.length >= 2);

    // Initially none are Done
    assert.match(state.progressUpdate.text, /No tasks are marked as completed yet/i);

    const [first, second] = state.checklist;
    updateTask(first.id, { status: 'In Progress' });
    updateTask(second.id, { status: 'Waiting on Client' });
    state = getState();

    // Still zero completed!
    assert.match(state.progressUpdate.text, /0 of \d+ tasks completed/i);
    assert.match(state.progressUpdate.text, /No tasks are marked as completed yet/i);

    // Mark only the first task Done
    updateTask(first.id, { status: 'Done' });
    state = getState();
    assert.match(state.progressUpdate.text, /1 of \d+ tasks completed/i);

    const completedSection = state.progressUpdate.text.split('In Progress:')[0];
    assert.ok(completedSection.includes(first.title));
    assert.ok(!completedSection.includes(second.title));

    // Hand-edit progress update, then change another task -> must NOT overwrite hand edit
    updateProgressText('My custom client note.');
    updateTask(second.id, { status: 'Done' });
    state = getState();
    assert.equal(state.progressUpdate.text, 'My custom client note.');
    assert.match(state.progressUpdate.autoText, /2 of \d+ tasks completed/i);

    // Explicit reset brings latest real status back
    resetProgressUpdate();
    assert.match(getState().progressUpdate.text, /2 of \d+ tasks completed/i);
  });

  it('deduplicates questions and sorts High / Medium / Low', () => {
    runAnalysis('Build a modern website quickly.');
    const addedDup = addQuestion({ text: '  what is the approved budget or spending limit for this project  ', priority: 'Low' });
    assert.equal(addedDup, false, 'duplicate question should be rejected');

    addQuestion({ text: 'Will analytics be required?', priority: 'Low' });
    const qs = getState().questions;
    const rank = { High: 0, Medium: 1, Low: 2 };
    for (let i = 1; i < qs.length; i += 1) {
      assert.ok(rank[qs[i - 1].priority] <= rank[qs[i].priority], 'questions must be sorted High -> Medium -> Low');
    }

    const formatted = formatQuestionsAsText();
    assert.match(formatted, /\[High\]/);
    assert.match(formatted, /\[Low\]/);
  });

  it('sorts questions numerically within each priority (q-2 before q-10)', () => {
    runAnalysis('Build a modern website quickly.');
    // Add enough Medium questions so sequence IDs cross 10+
    for (let i = 0; i < 10; i += 1) {
      addQuestion({ text: `Extra clarification question ${i + 1}?`, priority: 'Medium' });
    }
    const mediumIds = getState()
      .questions
      .filter((q) => q.priority === 'Medium')
      .map((q) => q.id);

    assert.ok(mediumIds.length >= 4, 'expected multiple Medium questions');
    const nums = mediumIds.map((id) => Number(id.match(/(\d+)$/)[1]));
    assert.ok(nums.some((n) => n >= 10), `expected IDs >= 10, got ${mediumIds.join(', ')}`);
    for (let i = 1; i < nums.length; i += 1) {
      assert.ok(nums[i - 1] < nums[i], `expected ascending numeric IDs, got ${mediumIds.join(', ')}`);
    }
  });

  it('supports adding custom tasks and tracks unsaved work', () => {
    assert.equal(hasUnsavedWork(), false);
    addTask({ title: 'Send kickoff agenda', owner: 'Team', status: 'To Do' });
    assert.equal(hasUnsavedWork(), true);
    assert.equal(getState().checklist.length, 1);
  });

  it('adds High-priority client questions for detected contradictions', () => {
    runAnalysis('No login needed. Users can sign in with email.');
    const state = getState();
    assert.equal(getCounts().contradictions, 1);
    const conflictQ = state.questions.find((q) => q.sourceType === 'Contradiction');
    assert.ok(conflictQ, 'should generate a Contradiction question');
    assert.equal(conflictQ.priority, 'High');
    assert.match(conflictQ.text, /no login needed/i);
    assert.match(conflictQ.text, /sign in/i);
  });

  it('applies client replies with Client reply evidence, supports Undo, and keeps manual edits', () => {
    const original = 'Build a modern website quickly.';
    runAnalysis(original);

    // Manually edit Project Brief features section before applying a client reply
    updateBriefSection('features', 'My hand-edited features note.');

    const pagesQ = getState().questions.find((q) => q.sourceKey === 'missing:pages');
    assert.ok(pagesQ);

    const applied = applyQuestionReply(pagesQ.id, '5');
    assert.equal(applied.outcomeStatus, 'confirmed');

    let state = getState();
    assert.equal(state.rawText, original, 'original request text must stay unchanged');
    const pagesItem = state.items.find((i) => i.evidenceSource === 'Client reply' && /5 pages/i.test(i.title));
    assert.ok(pagesItem, 'should add confirmed 5 pages item from reply');
    assert.equal(pagesItem.status, 'confirmed');
    assert.equal(pagesItem.replyText, '5');
    assert.equal(state.missingChecks.find((c) => c.id === 'pages').status, 'confirmed');
    assert.match(state.briefSections.deliverables.value, /5 pages/i);
    assert.ok(state.checklist.some((t) => /5 pages/i.test(t.title)));
    assert.equal(state.briefSections.features.value, 'My hand-edited features note.');

    // Undo restores previous state while keeping manual brief edit intact
    const undone = undoQuestionReply(pagesQ.id);
    assert.equal(undone, true);
    state = getState();
    assert.equal(state.rawText, original);
    assert.equal(state.items.some((i) => i.evidenceSource === 'Client reply'), false);
    assert.equal(state.missingChecks.find((c) => c.id === 'pages').status, 'missing');
    assert.equal(state.briefSections.deliverables.value, 'To be confirmed');
    assert.equal(state.briefSections.features.value, 'My hand-edited features note.');
  });

  it('computes Clarity Score counting only Confirmed important decisions', () => {
    assert.deepEqual(getClarityScore(), { settled: 0, total: 12, pct: 0, decisions: [] });

    runAnalysis('Build a modern website quickly.');
    // Only Project Type ("website") is Confirmed; all 11 checks are Unclear/Missing
    let score = getClarityScore();
    assert.equal(score.total, 12);
    assert.equal(score.settled, 1);
    assert.equal(score.decisions.find((d) => d.id === 'projectType').settled, true);
    assert.equal(score.decisions.find((d) => d.id === 'budget').settled, false);

    // Confirming Pages via reply increases settled count to 2
    const pagesQ = getState().questions.find((q) => q.sourceKey === 'missing:pages');
    applyQuestionReply(pagesQ.id, '5');
    score = getClarityScore();
    assert.equal(score.settled, 2);
    assert.equal(score.decisions.find((d) => d.id === 'pages').settled, true);
  });

  it('tracks showAllQuestions toggle and resets it on new analysis', () => {
    runAnalysis('Build a modern website quickly.');
    assert.ok(getState().questions.length > 5);
    assert.equal(getState().showAllQuestions, false);

    setShowAllQuestions(true);
    assert.equal(getState().showAllQuestions, true);

    runAnalysis('Build a college website.');
    assert.equal(getState().showAllQuestions, false);
  });

  it('keeps unrecognised phrasing Unclear and lets user assign category and label by hand', () => {
    runAnalysis('Include alumni spotlight wall on launch.');
    let state = getState();
    const unrec = state.items.find((i) => i.category === 'unclassified');
    assert.ok(unrec, 'unrecognised phrasing must be kept as unclassified');
    assert.equal(unrec.status, 'unclear');

    updateItemDetails(unrec.id, { category: 'features' });
    updateItemStatus(unrec.id, 'confirmed');

    state = getState();
    assert.equal(state.items[0].category, 'features');
    assert.equal(state.items[0].status, 'confirmed');
    assert.match(state.briefSections.features.value, /alumni spotlight wall/i);
    assert.ok(state.checklist.some((t) => /alumni spotlight wall/i.test(t.title)));
    assert.equal(state.missingChecks.find((c) => c.id === 'features').status, 'confirmed');
  });

  it('formats full report containing brief, checklist, questions, and progress update', () => {
    runAnalysis('Build a college website with student registration by 25 December.');
    const report = formatFullReportAsText();
    assert.match(report, /ORIGINAL REQUEST/);
    assert.match(report, /CLARITY SCORE/);
    assert.match(report, /BriefReady – Project Brief/);
    assert.match(report, /CHECKLIST/);
    assert.match(report, /Client Clarification Questions/);
    assert.match(report, /Project Progress Update/);
  });
});
