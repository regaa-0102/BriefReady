import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRequest, evaluateClientReply } from '../js/engine/analyzer.js';
import { MISSING_CHECKS } from '../js/engine/rules.js';

describe('BriefReady analysis engine', () => {
  it('returns empty analysis with all 11 missing checks for blank input', () => {
    const result = analyzeRequest('   ');
    assert.equal(result.items.length, 0);
    assert.equal(result.vagueWords.length, 0);
    assert.equal(result.missingChecks.length, 11);
    assert.equal(result.counts.missing, 11);
  });

  it('Case 1: "Build a modern website quickly."', () => {
    const input = 'Build a modern website quickly.';
    const result = analyzeRequest(input);

    // Exact vague words flagged with explanations and follow-up questions
    const vagueTerms = result.vagueWords.map((v) => v.term);
    assert.ok(vagueTerms.includes('modern'), 'should flag "modern"');
    assert.ok(vagueTerms.includes('quickly'), 'should flag "quickly"');
    for (const v of result.vagueWords) {
      assert.ok(v.why.length > 10, `vague word "${v.term}" needs explanation`);
      assert.ok(v.question.length > 10, `vague word "${v.term}" needs follow-up question`);
      assert.equal(input.slice(v.start, v.end), v.exactPhrase);
    }

    // Timing hint should be Unclear, never Confirmed
    const deadlines = result.items.filter((i) => i.category === 'deadlines');
    assert.ok(deadlines.length >= 1);
    assert.ok(deadlines.every((d) => d.status === 'unclear'));

    // Budget should be Missing (not mentioned at all)
    const budgetCheck = result.missingChecks.find((c) => c.id === 'budget');
    assert.equal(budgetCheck.status, 'missing');

    // No confirmed invented features or deadlines
    assert.equal(result.items.filter((i) => i.category === 'features' && i.status === 'confirmed').length, 0);
    assert.equal(result.items.filter((i) => i.category === 'budget' && i.status === 'confirmed').length, 0);
  });

  it('Case 2: "Build a college website with student registration by 25 December."', () => {
    const input = 'Build a college website with student registration by 25 December.';
    const result = analyzeRequest(input);

    const projectType = result.items.find((i) => i.category === 'projectType' && i.status === 'confirmed');
    assert.ok(projectType, 'should extract confirmed project type');
    assert.match(projectType.exactPhrase, /college website/i);

    const feature = result.items.find((i) => i.category === 'features' && i.status === 'confirmed');
    assert.ok(feature, 'should extract confirmed feature');
    assert.match(feature.exactPhrase, /student registration/i);

    const deadline = result.items.find((i) => i.category === 'deadlines' && i.status === 'confirmed');
    assert.ok(deadline, 'should extract confirmed deadline');
    assert.match(deadline.exactPhrase, /25 December/i);

    // Every confirmed/unclear item preserves exact text slice
    for (const item of result.items) {
      assert.equal(input.slice(item.start, item.end), item.exactPhrase);
    }

    // Budget and hosting remain missing
    assert.equal(result.missingChecks.find((c) => c.id === 'budget').status, 'missing');
    assert.equal(result.missingChecks.find((c) => c.id === 'hosting').status, 'missing');
  });

  it('Case 3: "We might use React. No payment gateway needed."', () => {
    const input = 'We might use React. No payment gateway needed.';
    const result = analyzeRequest(input);

    // React must be Unclear because of "might"
    const reactItem = result.items.find((i) => i.category === 'technologies' && /react/i.test(i.exactPhrase));
    assert.ok(reactItem, 'should detect React technology');
    assert.equal(reactItem.status, 'unclear');

    // Payment gateway must be Excluded, NOT a Confirmed feature
    const confirmedPayment = result.items.find(
      (i) => i.category === 'features' && i.status === 'confirmed' && /payment/i.test(i.exactPhrase)
    );
    assert.equal(confirmedPayment, undefined, 'negated payment gateway must not be a confirmed feature');

    const excludedPayment = result.items.find((i) => i.isExclusion && /payment gateway/i.test(i.exactPhrase));
    assert.ok(excludedPayment, 'should record payment gateway as excluded');
    assert.equal(excludedPayment.status, 'excluded');
  });

  it('Case 4: "Can you make a simple app ASAP? We will provide the content."', () => {
    const input = 'Can you make a simple app ASAP? We will provide the content.';
    const result = analyzeRequest(input);

    // Question items must be Unclear
    const appItem = result.items.find((i) => i.category === 'projectType');
    assert.ok(appItem, 'should detect app project type');
    assert.equal(appItem.status, 'unclear', 'project type inside a question must be Unclear');

    // Vague words flagged
    const vagueTerms = result.vagueWords.map((v) => v.term);
    assert.ok(vagueTerms.includes('simple'));
    assert.ok(vagueTerms.includes('ASAP'));

    // Content responsibility confirmed
    const resp = result.items.find((i) => i.category === 'responsibilities' && /content/i.test(i.exactPhrase));
    assert.ok(resp, 'should detect content ownership');
    assert.equal(resp.status, 'confirmed');
    assert.equal(result.missingChecks.find((c) => c.id === 'content').status, 'confirmed');
  });

  it('Case 5: detailed request with budget, deadline, owners, and acceptance criteria', () => {
    const input = [
      'Build a responsive web application for university students with login, course catalog, and search filters.',
      'Deliverables include Figma wireframes, source code, and 5 pages built with React and PostgreSQL.',
      'Target deadline is by 15 March 2027. Approved budget is $8,500.',
      'The client will provide the content and manage hosting on Vercel.',
      'We will handle design, development, and 2 rounds of revisions.',
      'Acceptance criteria: tested on Chrome and mobile Safari with zero console errors.',
    ].join(' ');

    const result = analyzeRequest(input);

    assert.ok(result.items.some((i) => i.category === 'projectType' && i.status === 'confirmed'));
    assert.ok(result.items.some((i) => i.category === 'features' && i.status === 'confirmed'));
    assert.ok(result.items.some((i) => i.category === 'deliverables' && i.status === 'confirmed'));
    assert.ok(result.items.some((i) => i.category === 'technologies' && i.status === 'confirmed'));
    assert.ok(result.items.some((i) => i.category === 'deadlines' && i.status === 'confirmed' && /15 March 2027/i.test(i.exactPhrase)));
    assert.ok(result.items.some((i) => i.category === 'budget' && i.status === 'confirmed' && /\$8,500/.test(i.exactPhrase)));
    assert.ok(result.items.some((i) => i.category === 'responsibilities' && i.status === 'confirmed'));
    assert.ok(result.items.some((i) => i.category === 'acceptanceCriteria' && i.status === 'confirmed'));

    // Most of the 11 checks should be confirmed on a detailed brief
    const confirmedChecks = result.missingChecks.filter((c) => c.status === 'confirmed').length;
    assert.ok(confirmedChecks >= 9, `expected >= 9 confirmed checks, got ${confirmedChecks}`);
  });

  it('never drops unmatched sentences and classifies them as Unclear', () => {
    const input = 'The office relocated to Pune last Tuesday. Build a blog.';
    const result = analyzeRequest(input);

    const unmatched = result.items.find((i) => i.exactPhrase === 'The office relocated to Pune last Tuesday.');
    assert.ok(unmatched, 'unmatched sentence must be retained');
    assert.equal(unmatched.status, 'unclear');
    assert.equal(unmatched.category, 'unclassified');
  });

  it('handles mixed positive and negated clauses in one sentence', () => {
    const input = 'Build a website with search, no login needed.';
    const result = analyzeRequest(input);

    assert.ok(result.items.some((i) => i.category === 'features' && i.status === 'confirmed' && /search/i.test(i.exactPhrase)));
    assert.ok(result.items.some((i) => i.status === 'excluded' && /login/i.test(i.exactPhrase)));
    assert.ok(!result.items.some((i) => i.category === 'features' && i.status === 'confirmed' && /login/i.test(i.exactPhrase)));
  });

  it('splits "and no ..." mixed clauses while excluding compound negations like "no login and signup"', () => {
    const mixed = analyzeRequest('Build a website with search and no login needed.');
    assert.ok(mixed.items.some((i) => i.category === 'projectType' && i.status === 'confirmed' && /website/i.test(i.exactPhrase)));
    assert.ok(mixed.items.some((i) => i.category === 'features' && i.status === 'confirmed' && /search/i.test(i.exactPhrase)));
    assert.ok(mixed.items.some((i) => i.status === 'excluded' && /login/i.test(i.exactPhrase)));
    assert.ok(!mixed.items.some((i) => i.status === 'confirmed' && /login/i.test(i.exactPhrase)));

    const compound = analyzeRequest('no login and signup');
    assert.equal(compound.items.filter((i) => i.status === 'confirmed').length, 0);
    const excluded = compound.items.find((i) => i.status === 'excluded' && i.isExclusion);
    assert.ok(excluded, 'compound negation should produce an excluded item');
    assert.match(excluded.exactPhrase, /login/i);
    assert.match(excluded.exactPhrase, /signup/i);
  });

  it('records negated project types and deliverables as excluded', () => {
    const input = 'Build a website not a mobile app. No mobile app. Without wireframes.';
    const result = analyzeRequest(input);

    assert.ok(result.items.some((i) => i.category === 'projectType' && i.status === 'confirmed' && /website/i.test(i.exactPhrase)));
    assert.ok(!result.items.some((i) => i.status === 'confirmed' && /mobile app|wireframes/i.test(i.exactPhrase)));

    const excludedMobile = result.items.filter((i) => i.status === 'excluded' && i.isExclusion && /mobile app/i.test(i.exactPhrase));
    assert.equal(excludedMobile.length, 2, 'both inline and standalone negated project types must be excluded');

    const excludedWireframes = result.items.find((i) => i.status === 'excluded' && i.isExclusion && /wireframes/i.test(i.exactPhrase));
    assert.ok(excludedWireframes, 'negated deliverable must be excluded');
  });

  it('does not split sentences at periods inside URLs, domains, or emails', () => {
    const input = 'Reference https://example.com/about and acme.co.uk. Email john.doe@sub.college.edu for assets.';
    const result = analyzeRequest(input);

    assert.equal(result.items.length, 2, 'should produce exactly 2 sentences without splitting on URL, domain, or email dots');
    assert.equal(result.items[0].exactPhrase, 'Reference https://example.com/about and acme.co.uk.');
    assert.equal(result.items[1].exactPhrase, 'Email john.doe@sub.college.edu for assets.');
  });

  it('does not match technologies or project types from words inside URLs or emails', () => {
    const input = 'Check https://portal.example.com/react/blog.html and email dev@node-app.com. Build a website with Next.js.';
    const result = analyzeRequest(input);

    assert.ok(!result.items.some((i) => i.category === 'projectType' && /portal|blog|app/i.test(i.exactPhrase)), 'must not match project types inside URLs or emails');
    assert.ok(!result.items.some((i) => i.category === 'technologies' && /react|html|node/i.test(i.exactPhrase)), 'must not match technologies inside URLs or emails');
    assert.ok(result.items.some((i) => i.category === 'projectType' && /website/i.test(i.exactPhrase)));
    assert.ok(result.items.some((i) => i.category === 'technologies' && /Next\.js/i.test(i.exactPhrase)));
  });

  it('detects contradictions across login, budgets, and deadlines without choosing a winner', () => {
    const loginConflict = analyzeRequest('No login needed. Users can sign in with their email.');
    assert.ok(loginConflict.contradictions.some((c) => c.type === 'scope'));
    const scopeConflict = loginConflict.contradictions.find((c) => c.type === 'scope');
    assert.match(scopeConflict.phraseA, /no login needed/i);
    assert.match(scopeConflict.phraseB, /sign in/i);
    assert.ok(loginConflict.items.some((i) => i.status === 'excluded' && /login/i.test(i.exactPhrase)));
    assert.ok(loginConflict.items.some((i) => i.status === 'confirmed' && /sign in/i.test(i.exactPhrase)));

    const budgetConflict = analyzeRequest('Budget is ₹50,000. Also budget is ₹80,000.');
    const bConflict = budgetConflict.contradictions.find((c) => c.type === 'budget');
    assert.ok(bConflict, 'should flag two different budgets');
    assert.match(bConflict.phraseA, /50,000/);
    assert.match(bConflict.phraseB, /80,000/);
    assert.equal(budgetConflict.items.filter((i) => i.category === 'budget' && i.status === 'confirmed').length, 2, 'must keep both budget items without choosing one');

    const deadlineConflict = analyzeRequest('Launch by 25 December. Delivery on 15 January.');
    const dConflict = deadlineConflict.contradictions.find((c) => c.type === 'deadline');
    assert.ok(dConflict, 'should flag two different deadlines');
    assert.match(dConflict.phraseA, /25 December/i);
    assert.match(dConflict.phraseB, /15 January/i);
    assert.equal(deadlineConflict.items.filter((i) => i.category === 'deadlines' && i.status === 'confirmed').length, 2, 'must keep both deadlines without choosing one');
  });

  it('marks budgets without a written currency as Unclear and asks whether they are in rupees', () => {
    for (const input of ['Budget is 5000.', 'budget: 10k']) {
      const result = analyzeRequest(input);
      const budgetItem = result.items.find((i) => i.category === 'budget');
      assert.ok(budgetItem, `should detect budget in "${input}"`);
      assert.equal(budgetItem.status, 'unclear');
      assert.ok(!/[$£€₹]|\b(?:usd|eur|gbp|inr|rupees?)\b/i.test(budgetItem.title), 'must not guess or insert a currency');
      assert.match(budgetItem.question, /rupees/i, 'must ask whether the budget is in rupees');
      assert.equal(result.missingChecks.find((c) => c.id === 'budget').status, 'unclear');
    }
  });

  it('supports Indian rupee budget formats and preserves exact written text without conversion', () => {
    const confirmedCases = [
      { input: 'Budget is ₹5,000.', expected: '₹5,000' },
      { input: 'Approved budget is ₹1,50,000.', expected: '₹1,50,000' },
      { input: 'Budget is Rs. 5000.', expected: 'Rs. 5000' },
      { input: 'Budget is INR 5000.', expected: 'INR 5000' },
      { input: 'Budget is 50k rupees.', expected: '50k rupees' },
      { input: 'Budget is ₹1.5 lakh.', expected: '₹1.5 lakh' },
      { input: 'Budget is 2 crore rupees.', expected: '2 crore rupees' },
    ];

    for (const { input, expected } of confirmedCases) {
      const result = analyzeRequest(input);
      const budgetItem = result.items.find((i) => i.category === 'budget');
      assert.ok(budgetItem, `should detect budget in "${input}"`);
      assert.equal(budgetItem.status, 'confirmed', `expected confirmed for "${input}"`);
      assert.ok(budgetItem.title.includes(expected), `expected exact text "${expected}" in "${budgetItem.title}"`);
      assert.equal(result.missingChecks.find((c) => c.id === 'budget').status, 'confirmed');
    }

    for (const { input, expected } of [
      { input: 'Budget is 1.5 lakh.', expected: '1.5 lakh' },
      { input: 'Budget is 2 crore.', expected: '2 crore' },
    ]) {
      const result = analyzeRequest(input);
      const budgetItem = result.items.find((i) => i.category === 'budget');
      assert.ok(budgetItem, `should detect budget in "${input}"`);
      assert.equal(budgetItem.status, 'unclear', `no currency written in "${input}" must be Unclear`);
      assert.ok(budgetItem.title.includes(expected), `expected exact text "${expected}" in "${budgetItem.title}"`);
      assert.match(budgetItem.question, /rupees/i);
    }

    // Outside budget context, "1.5 lakh" and "2 crore" must not be treated as budgets
    const nonBudget = analyzeRequest('The app must support up to 1.5 lakh users and 2 crore records.');
    assert.equal(nonBudget.items.filter((i) => i.category === 'budget').length, 0);
  });

  it('keeps support for $, £, and € without converting currencies', () => {
    for (const { input, symbol } of [
      { input: 'Approved budget is $8,500.', symbol: '$8,500' },
      { input: 'Budget is £2,000.', symbol: '£2,000' },
      { input: 'Budget is €3,500.', symbol: '€3,500' },
    ]) {
      const result = analyzeRequest(input);
      const budgetItem = result.items.find((i) => i.category === 'budget');
      assert.ok(budgetItem, `should detect ${symbol}`);
      assert.equal(budgetItem.status, 'confirmed');
      assert.ok(budgetItem.title.includes(symbol), `must keep "${symbol}" exact`);
      assert.ok(!/₹|rupees|inr/i.test(budgetItem.title), 'must not convert currency');
    }
  });

  it('flags all 9 required vague words', () => {
    const input = 'Make it modern, simple, attractive, quickly, ASAP, user-friendly, professional, high quality, and easy to use.';
    const result = analyzeRequest(input);
    const terms = new Set(result.vagueWords.map((v) => v.term));

    for (const required of ['modern', 'simple', 'attractive', 'quickly', 'ASAP', 'user-friendly', 'professional', 'high quality', 'easy to use']) {
      assert.ok(terms.has(required), `missing vague word detection for "${required}"`);
    }
  });

  it('covers all 11 required missing checks', () => {
    assert.equal(MISSING_CHECKS.length, 11);
    const labels = MISSING_CHECKS.map((c) => c.id);
    for (const id of ['pages', 'features', 'targetUsers', 'deadline', 'budget', 'content', 'design', 'hosting', 'revisions', 'testing', 'acceptanceCriteria']) {
      assert.ok(labels.includes(id), `missing check "${id}" not configured`);
    }
  });

  it('evaluates client replies in question context (short "5" for pages vs vague replies)', () => {
    const pagesQ = { sourceKey: 'missing:pages', text: 'Which specific pages, screens, or views need to be included in this project?' };
    const clearPages = evaluateClientReply(pagesQ, '5', []);
    assert.equal(clearPages.outcomeStatus, 'confirmed');
    assert.equal(clearPages.newItems[0].category, 'deliverables');
    assert.match(clearPages.newItems[0].title, /5 pages/i);
    assert.equal(clearPages.newItems[0].evidenceSource, 'Client reply');

    const deadlineQ = { sourceKey: 'missing:deadline', text: 'What is the target delivery date?' };
    const vagueDeadline = evaluateClientReply(deadlineQ, 'maybe next month', []);
    assert.equal(vagueDeadline.outcomeStatus, 'unclear');
    assert.equal(vagueDeadline.newItems[0].status, 'unclear');

    const budgetQ = { sourceKey: 'missing:budget', text: 'What is the approved budget?' };
    const bareBudget = evaluateClientReply(budgetQ, '5000', []);
    assert.equal(bareBudget.outcomeStatus, 'unclear');
    const rupeeBudget = evaluateClientReply(budgetQ, '₹50,000', []);
    assert.equal(rupeeBudget.outcomeStatus, 'confirmed');
    assert.equal(rupeeBudget.newItems[0].title, '₹50,000');
  });
});
