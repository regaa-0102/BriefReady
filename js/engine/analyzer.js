import {
  ACCEPTANCE_CRITERIA_PATTERNS,
  BUDGET_PATTERNS,
  CATEGORY_MAP,
  CATEGORY_PRIORITY,
  CONSTRAINT_PATTERNS,
  CURRENCY_MARKER_PATTERN,
  DEADLINE_PATTERNS,
  DELIVERABLE_PATTERNS,
  FEATURE_PATTERNS,
  MISSING_CHECKS,
  NEGATION_PATTERN,
  PROJECT_TYPE_PATTERNS,
  QUESTION_START_PATTERN,
  RESPONSIBILITY_PATTERNS,
  TECHNOLOGY_PATTERNS,
  UNCERTAINTY_PATTERN,
  VAGUE_TIME_PATTERN,
  VAGUE_WORDS,
} from './rules.js';

const ABBREVIATIONS = /(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|prof|jr|sr|approx|inc|ltd)\./i;

function isDotInsideUrlDomainOrEmail(text, dotIndex) {
  let tokenStart = dotIndex;
  while (tokenStart > 0 && !/[\s"'()[\]<>]/.test(text[tokenStart - 1])) {
    tokenStart -= 1;
  }
  let tokenEnd = dotIndex + 1;
  while (tokenEnd < text.length && !/[\s"'()[\]<>]/.test(text[tokenEnd])) {
    tokenEnd += 1;
  }
  if (dotIndex + 1 >= tokenEnd || /[.,!?;:]/.test(text[dotIndex + 1])) {
    return false;
  }
  const core = text.slice(tokenStart, tokenEnd).replace(/[.,!?;:]+$/, '');
  if (/^(?:https?:\/\/|ftp:\/\/|www\.)/i.test(core)) {
    return true;
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(core)) {
    return true;
  }
  return (
    /^(?:[a-z0-9-]+\.)+[a-z]{2,10}(?::\d+)?(?:[\/?#][^\s]*)?$/i.test(core) &&
    /\.[a-z]{2,10}(?::\d+)?(?:[\/?#]|$)/.test(core)
  );
}

/**
 * Split text into sentences while retaining exact start/end indices in rawText.
 */
function splitSentences(text) {
  const sentences = [];
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const isLineBreak = ch === '\n';
    const isEndPunct = ch === '.' || ch === '!' || ch === '?';

    if (isEndPunct) {
      // Skip decimals like 2.5 or 1,000.00
      if (ch === '.' && i > 0 && i + 1 < text.length && /\d/.test(text[i - 1]) && /\d/.test(text[i + 1])) {
        continue;
      }
      // Skip periods inside URLs, domains, or emails
      if (ch === '.' && isDotInsideUrlDomainOrEmail(text, i)) {
        continue;
      }
      // Skip common abbreviations like "e.g." or "Mr.", and "Rs." before a number
      if (ch === '.') {
        const before = text.slice(Math.max(0, i - 8), i + 1);
        if (ABBREVIATIONS.test(before)) continue;
        if (/\brs\.$/i.test(before) && /^\s*\d/.test(text.slice(i + 1))) continue;
      }
      // Skip consecutive punctuation
      while (i + 1 < text.length && (text[i + 1] === '.' || text[i + 1] === '!' || text[i + 1] === '?')) {
        i += 1;
      }
      pushTrimmedSegment(sentences, text, start, i + 1);
      start = i + 1;
    } else if (isLineBreak) {
      pushTrimmedSegment(sentences, text, start, i);
      start = i + 1;
    }
  }

  if (start < text.length) {
    pushTrimmedSegment(sentences, text, start, text.length);
  }

  return sentences;
}

function pushTrimmedSegment(target, fullText, rawStart, rawEnd) {
  let start = rawStart;
  let end = rawEnd;
  while (start < end && /\s/.test(fullText[start])) start += 1;
  while (end > start && /\s/.test(fullText[end - 1])) end -= 1;
  if (end <= start) return;

  // Strip leading bullet markers while keeping accurate offsets
  const bulletMatch = fullText.slice(start, end).match(/^(?:[-*•]+|\d+[.)])\s+/);
  if (bulletMatch) {
    start += bulletMatch[0].length;
    while (start < end && /\s/.test(fullText[start])) start += 1;
  }
  if (end <= start) return;

  target.push({
    text: fullText.slice(start, end),
    start,
    end,
    isQuestion: fullText.slice(start, end).trim().endsWith('?') || QUESTION_START_PATTERN.test(fullText.slice(start, end).trim()),
  });
}

/**
 * Split a sentence into smaller clauses so mixed positive/negative clauses
 * like "Include search, no login needed." are handled accurately.
 */
function splitClauses(sentence) {
  const clauses = [];
  const separatorRegex = /;\s*|,\s*(?:and\s+|or\s+)?(?=(?:no|not|without|don'?t|do\s+not|exclude|excluding|skip|omit|avoid|but|however|although|except|we\s+might|maybe|possibly|perhaps)\b)|\s+(?:and|or|with)\s+(?=(?:no|not|without|don'?t|do\s+not|exclude|excluding|skip|omit|avoid)\b)|\s+(?=without\b)|\s+\b(?:but|however|although|except)\b\s+/gi;

  let cursor = 0;
  let match;
  while ((match = separatorRegex.exec(sentence.text)) !== null) {
    const segText = sentence.text.slice(cursor, match.index);
    addClause(clauses, segText, sentence.start + cursor, sentence.isQuestion);
    cursor = match.index + match[0].length;
  }

  addClause(clauses, sentence.text.slice(cursor), sentence.start + cursor, sentence.isQuestion);
  return clauses.length ? clauses : [sentence];
}

function addClause(target, rawText, baseOffset, parentIsQuestion) {
  let lead = 0;
  let trail = rawText.length;
  while (lead < trail && /\s/.test(rawText[lead])) lead += 1;
  while (trail > lead && /[\s,]/.test(rawText[trail - 1])) trail -= 1;
  if (trail <= lead) return;

  const text = rawText.slice(lead, trail);
  target.push({
    text,
    start: baseOffset + lead,
    end: baseOffset + trail,
    isQuestion: parentIsQuestion || text.trim().endsWith('?') || QUESTION_START_PATTERN.test(text.trim()),
  });
}

function normalizeValue(str) {
  return String(str || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.;:,]+$/, '')
    .trim();
}

function findUrlEmailSpans(clause) {
  const spans = [];
  const patterns = [
    /(?:https?:\/\/|ftp:\/\/|www\.)[^\s"'()[\]<>]+/gi,
    /[^\s@"'()[\]<>]+@[^\s@"'()[\]<>]+\.[^\s@"'()[\]<>]+/gi,
    /\b(?:[a-z0-9-]+\.)+(?:com|org|edu|gov|io|co|uk|in|dev|app|ai|me|us|ca|de|fr|au|info|biz|tech|xyz|site|online|store)(?:\.[a-z]{2,4})?(?::\d+)?(?:[\/?#][^\s"'()[\]<>]*)?/gi,
  ];
  for (const baseRegex of patterns) {
    const regex = new RegExp(baseRegex.source, baseRegex.flags);
    let m;
    while ((m = regex.exec(clause.text)) !== null) {
      if (!m[0]) break;
      const start = clause.start + m.index;
      spans.push({ start, end: start + m[0].length });
    }
  }
  return spans;
}

function overlapsExcludedSpan(match, excludeSpans) {
  if (!excludeSpans || excludeSpans.length === 0) return false;
  return excludeSpans.some((s) => match.start < s.end && match.end > s.start);
}

function findMatchesInClause(clause, patterns, excludeSpans = []) {
  const matches = [];
  for (const baseRegex of patterns) {
    const regex = new RegExp(baseRegex.source, baseRegex.flags);
    let m;
    while ((m = regex.exec(clause.text)) !== null) {
      if (!m[0]) break;
      const trimmed = normalizeValue(m[0]);
      if (!trimmed) continue;
      const leadOffset = m[0].indexOf(trimmed);
      const start = clause.start + m.index + (leadOffset >= 0 ? leadOffset : 0);
      const end = start + trimmed.length;
      const candidate = { value: trimmed, start, end };
      if (overlapsExcludedSpan(candidate, excludeSpans)) continue;
      matches.push(candidate);
    }
  }
  return dedupeOverlappingMatches(matches);
}

function dedupeOverlappingMatches(matches) {
  if (matches.length <= 1) return matches;
  const sorted = [...matches].sort((a, b) => {
    const lenDiff = (b.end - b.start) - (a.end - a.start);
    if (lenDiff !== 0) return lenDiff;
    return a.start - b.start;
  });

  const kept = [];
  for (const candidate of sorted) {
    const overlaps = kept.some((k) => candidate.start < k.end && candidate.end > k.start);
    if (!overlaps) kept.push(candidate);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/**
 * Determine if a specific matched phrase inside a clause is directly negated.
 */
function isMatchNegated(clauseText, localStart) {
  const prefix = clauseText.slice(Math.max(0, localStart - 40), localStart);
  if (/\b(?:no|not|without|don'?t\s+(?:need|want|include|add|build|create|make|develop)|do\s+not\s+(?:need|want|include|add|build|create|make|develop)|exclude|excluding|skip|omit|avoid|no\s+need\s+for)\s+(?:a\s+|an\s+|the\s+|any\s+)?$/i.test(prefix)) {
    return true;
  }
  if (/^\s*(?:no|not|without|exclude|skip|omit|avoid)\b/i.test(clauseText) && NEGATION_PATTERN.test(clauseText)) {
    return true;
  }
  return false;
}

function getNegatedSpan(clause, m) {
  const localStart = m.start - clause.start;
  const prefixStart = Math.max(0, localStart - 40);
  const prefix = clause.text.slice(prefixStart, localStart);
  const negMatch = prefix.match(/\b(?:no\s+need\s+for|don'?t\s+(?:need|want|include|add|build|create|make|develop)|do\s+not\s+(?:need|want|include|add|build|create|make|develop)|no|not|without|exclude|excluding|skip|omit|avoid)\s+(?:a\s+|an\s+|the\s+|any\s+)?$/i);
  if (negMatch) {
    const start = clause.start + prefixStart + negMatch.index;
    const end = m.end;
    return {
      exactPhrase: clause.text.slice(start - clause.start, end - clause.start),
      start,
      end,
    };
  }
  return { exactPhrase: clause.text, start: clause.start, end: clause.end };
}

/**
 * Detect whether a clause is primarily an exclusion/negation statement.
 */
function isExclusionClause(clauseText) {
  if (/^\s*(?:no|without|exclude|excluding|skip|omit|avoid|don'?t|do\s+not|not\s+needed|not\s+required|out\s+of\s+scope)\b/i.test(clauseText)) {
    return true;
  }
  if (/\b(?:not\s+needed|not\s+required|no\s+need\s+for|out\s+of\s+scope|is\s+excluded|are\s+excluded|won'?t\s+be\s+included|will\s+not\s+be\s+included|don'?t\s+(?:need|want|include|build|add)|do\s+not\s+(?:need|want|include|build|add))\b/i.test(clauseText)) {
    return true;
  }
  return false;
}

/**
 * Detect all vague words across the entire request with exact character offsets.
 */
function detectVagueWords(rawText) {
  const findings = [];
  for (const spec of VAGUE_WORDS) {
    const regex = new RegExp(spec.pattern.source, spec.pattern.flags);
    let m;
    while ((m = regex.exec(rawText)) !== null) {
      if (!m[0]) break;
      findings.push({
        id: `vague-${spec.id}-${m.index}`,
        termId: spec.id,
        term: spec.term,
        exactPhrase: m[0],
        start: m.index,
        end: m.index + m[0].length,
        why: spec.why,
        question: spec.question,
      });
    }
  }
  return findings.sort((a, b) => a.start - b.start);
}

/**
 * Analyze whether a clause contains uncertain wording.
 */
function getUncertaintyReason(clause) {
  if (clause.isQuestion) {
    return 'Phrased as a question rather than a confirmed requirement.';
  }
  const uncMatch = clause.text.match(UNCERTAINTY_PATTERN);
  if (uncMatch) {
    return `Contains uncertain wording ("${uncMatch[0]}").`;
  }
  return '';
}

function buildQuestionForItem(category, phrase, reason) {
  const shortPhrase = phrase.length > 90 ? `${phrase.slice(0, 87)}...` : phrase;
  switch (category) {
    case 'projectType':
      return `Please confirm the exact project type and scope meant by "${shortPhrase}".`;
    case 'features':
      return `Should "${shortPhrase}" be included in this scope, and how should it behave?`;
    case 'deliverables':
      return `Please confirm whether "${shortPhrase}" is an agreed deliverable and what format is expected.`;
    case 'technologies':
      return `Please confirm whether "${shortPhrase}" is a required technology or just a suggestion.`;
    case 'deadlines':
      return `What exact target date corresponds to "${shortPhrase}"?`;
    case 'budget':
      return `Please confirm the approved budget figure for "${shortPhrase}".`;
    case 'responsibilities':
      return `Please confirm who is responsible for "${shortPhrase}" and when it will be ready.`;
    case 'constraints':
      return `Please clarify the requirement behind "${shortPhrase}".`;
    case 'acceptanceCriteria':
      return `How will "${shortPhrase}" be verified and signed off as complete?`;
    default:
      return reason
        ? `Please clarify this statement (${reason.toLowerCase()}): "${shortPhrase}"`
        : `Please clarify how this statement affects the project scope: "${shortPhrase}"`;
  }
}

/**
 * Main rule-based analysis function. Pure and DOM-free so Node tests run directly.
 *
 * @param {string} rawText
 * @returns {object} structured analysis result
 */
export function analyzeRequest(rawText) {
  const text = typeof rawText === 'string' ? rawText : '';
  const trimmed = text.trim();

  if (!trimmed) {
    return {
      rawText: text,
      items: [],
      vagueWords: [],
      missingChecks: MISSING_CHECKS.map((check) => ({
        ...check,
        status: 'missing',
        evidence: '',
        reason: check.description,
      })),
      missingItems: MISSING_CHECKS.map((check) => ({
        ...check,
        status: 'missing',
        evidence: '',
        reason: check.description,
      })),
      counts: {
        confirmed: 0,
        unclear: 0,
        missing: MISSING_CHECKS.length,
        excluded: 0,
        vagueWords: 0,
      },
    };
  }

  const vagueWords = detectVagueWords(text);
  const sentences = splitSentences(text);
  const rawItems = [];
  const seenKey = new Set();

  const addItem = ({ category, title, status, exactPhrase, start, end, reason = '', isExclusion = false, question = '' }) => {
    const cleanPhrase = exactPhrase.trim();
    if (!cleanPhrase) return;
    const key = `${category}|${status}|${cleanPhrase.toLowerCase()}|${start}`;
    if (seenKey.has(key)) return;
    seenKey.add(key);

    rawItems.push({
      id: `item-${rawItems.length + 1}`,
      category,
      categoryLabel: CATEGORY_MAP[category] || category,
      title: normalizeValue(title) || cleanPhrase,
      status,
      exactPhrase: cleanPhrase,
      start,
      end,
      reason,
      isExclusion,
      wasUnclassified: category === 'unclassified',
      priority: CATEGORY_PRIORITY[category] || 'Medium',
      question:
        status === 'unclear'
          ? question || buildQuestionForItem(category, cleanPhrase, reason)
          : '',
      userEdited: false,
    });
  };

  for (const sentence of sentences) {
    const clauses = splitClauses(sentence);

    for (const clause of clauses) {
      let matchedInClause = false;
      const uncertaintyReason = getUncertaintyReason(clause);
      const isUncertain = Boolean(uncertaintyReason);
      const exclusion = isExclusionClause(clause.text);
      const urlEmailSpans = findUrlEmailSpans(clause);

      // 1. Handle explicit exclusions/negations first so they are never misclassified as features.
      if (exclusion) {
        matchedInClause = true;
        addItem({
          category: 'constraints',
          title: `Excluded: ${clause.text.replace(/[.;!?]+$/, '')}`,
          status: 'excluded',
          exactPhrase: clause.text,
          start: clause.start,
          end: clause.end,
          reason: 'Explicitly marked as excluded or not needed.',
          isExclusion: true,
        });
        continue;
      }

      // Check clause-level vague timing cues when no concrete date exists
      const dateMatches = findMatchesInClause(clause, DEADLINE_PATTERNS);
      if (dateMatches.length > 0) {
        matchedInClause = true;
        for (const m of dateMatches) {
          addItem({
            category: 'deadlines',
            title: m.value,
            status: isUncertain ? 'unclear' : 'confirmed',
            exactPhrase: m.value,
            start: m.start,
            end: m.end,
            reason: isUncertain
              ? uncertaintyReason
              : 'Explicit date or timeframe stated in the request.',
          });
        }
      } else {
        const vagueTimeMatch = clause.text.match(VAGUE_TIME_PATTERN);
        if (vagueTimeMatch) {
          matchedInClause = true;
          const start = clause.start + vagueTimeMatch.index;
          const end = start + vagueTimeMatch[0].length;
          addItem({
            category: 'deadlines',
            title: `Timing hint: "${vagueTimeMatch[0]}"`,
            status: 'unclear',
            exactPhrase: vagueTimeMatch[0],
            start,
            end,
            reason: `Timing is vague ("${vagueTimeMatch[0]}") — no concrete date was given.`,
            question: `What exact target delivery date is required instead of "${vagueTimeMatch[0]}"?`,
          });
        }
      }

      // 2. Acceptance criteria
      const acMatches = findMatchesInClause(clause, ACCEPTANCE_CRITERIA_PATTERNS);
      for (const m of acMatches) {
        matchedInClause = true;
        addItem({
          category: 'acceptanceCriteria',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Explicit acceptance or sign-off criteria stated.',
        });
      }

      // 3. Budget
      const budgetMatches = findMatchesInClause(clause, BUDGET_PATTERNS);
      for (const m of budgetMatches) {
        matchedInClause = true;
        const vagueBudget = /\b(?:tbd|to\s+be\s+(?:confirmed|decided|discussed)|open|not\s+set|unknown|flexible|tight|limited|low|small)\b/i.test(m.value);
        const hasNumericAmount = /\d/.test(m.value);
        const missingCurrency = hasNumericAmount && !CURRENCY_MARKER_PATTERN.test(m.value);
        const status = isUncertain || vagueBudget || missingCurrency ? 'unclear' : 'confirmed';
        const reason = status === 'unclear'
          ? (vagueBudget
            ? 'Budget is mentioned but no specific approved amount is confirmed.'
            : isUncertain
              ? uncertaintyReason
              : 'Budget amount was stated without a currency.')
          : 'Explicit budget figure stated in the request.';
        const question = missingCurrency && !isUncertain
          ? `Please confirm whether "${m.value}" is in rupees (INR) or another currency.`
          : '';
        addItem({
          category: 'budget',
          title: m.value,
          status,
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason,
          question,
        });
      }

      // 4. Responsibilities / Owners
      const respMatches = findMatchesInClause(clause, RESPONSIBILITY_PATTERNS);
      for (const m of respMatches) {
        const localStart = m.start - clause.start;
        if (isMatchNegated(clause.text, localStart)) continue;
        // Skip generic "I want / we want / we need" — those are not ownership assignments
        if (/\b(?:we|i|client)\s+(?:want|need|would\s+like)\b/i.test(m.value)) continue;
        // Skip pure uncertainty like "we might use React"
        if (/^\s*(?:we|i|they)\s+(?:might|could|may)\b/i.test(m.value)) continue;
        matchedInClause = true;
        addItem({
          category: 'responsibilities',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Responsibility or ownership explicitly assigned.',
        });
      }

      // 5. Technologies
      const techMatches = findMatchesInClause(clause, TECHNOLOGY_PATTERNS, urlEmailSpans);
      for (const m of techMatches) {
        const localStart = m.start - clause.start;
        if (isMatchNegated(clause.text, localStart)) {
          matchedInClause = true;
          addItem({
            category: 'constraints',
            title: `Excluded technology: ${m.value}`,
            status: 'excluded',
            exactPhrase: clause.text,
            start: clause.start,
            end: clause.end,
            reason: 'Explicitly excluded from technology stack.',
            isExclusion: true,
          });
          continue;
        }
        matchedInClause = true;
        addItem({
          category: 'technologies',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Technology explicitly named in the request.',
        });
      }

      // 6. Project Type
      const projectMatches = findMatchesInClause(clause, PROJECT_TYPE_PATTERNS, urlEmailSpans);
      for (const m of projectMatches) {
        const localStart = m.start - clause.start;
        if (isMatchNegated(clause.text, localStart)) {
          matchedInClause = true;
          const span = getNegatedSpan(clause, m);
          addItem({
            category: 'constraints',
            title: `Excluded project type: ${m.value}`,
            status: 'excluded',
            exactPhrase: span.exactPhrase,
            start: span.start,
            end: span.end,
            reason: 'Explicitly excluded from project scope.',
            isExclusion: true,
          });
          continue;
        }
        matchedInClause = true;
        const clauseVagueWords = vagueWords.filter((v) => v.start >= clause.start && v.end <= clause.end);
        const note = isUncertain
          ? uncertaintyReason
          : clauseVagueWords.length > 0
            ? `Project type is stated, though accompanied by vague wording (${clauseVagueWords.map((v) => `"${v.exactPhrase}"`).join(', ')}).`
            : 'Project type explicitly stated in the request.';
        addItem({
          category: 'projectType',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: note,
        });
      }

      // 7. Features
      const featureMatches = findMatchesInClause(clause, FEATURE_PATTERNS, urlEmailSpans);
      for (const m of featureMatches) {
        const localStart = m.start - clause.start;
        if (isMatchNegated(clause.text, localStart)) {
          matchedInClause = true;
          addItem({
            category: 'constraints',
            title: `Excluded feature: ${m.value}`,
            status: 'excluded',
            exactPhrase: clause.text,
            start: clause.start,
            end: clause.end,
            reason: 'Explicitly excluded from feature scope.',
            isExclusion: true,
          });
          continue;
        }
        // Avoid duplicating project type word (e.g. "dashboard" or "blog") if exact same span already captured
        const sameSpan = rawItems.some((existing) => existing.start === m.start && existing.end === m.end);
        if (sameSpan) continue;
        matchedInClause = true;
        addItem({
          category: 'features',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Feature explicitly requested.',
        });
      }

      // 8. Deliverables
      const deliverableMatches = findMatchesInClause(clause, DELIVERABLE_PATTERNS, urlEmailSpans);
      for (const m of deliverableMatches) {
        const localStart = m.start - clause.start;
        if (isMatchNegated(clause.text, localStart)) {
          matchedInClause = true;
          const span = getNegatedSpan(clause, m);
          addItem({
            category: 'constraints',
            title: `Excluded deliverable: ${m.value}`,
            status: 'excluded',
            exactPhrase: span.exactPhrase,
            start: span.start,
            end: span.end,
            reason: 'Explicitly excluded from deliverables.',
            isExclusion: true,
          });
          continue;
        }
        const sameSpan = rawItems.some((existing) => existing.start === m.start && existing.end === m.end);
        if (sameSpan) continue;
        matchedInClause = true;
        addItem({
          category: 'deliverables',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Deliverable explicitly requested.',
        });
      }

      // 9. Constraints (non-exclusion technical/operational rules)
      const constraintMatches = findMatchesInClause(clause, CONSTRAINT_PATTERNS);
      for (const m of constraintMatches) {
        const overlapsExisting = rawItems.some(
          (existing) => existing.category === 'acceptanceCriteria' && m.start < existing.end && m.end > existing.start
        );
        if (overlapsExisting) continue;
        matchedInClause = true;
        addItem({
          category: 'constraints',
          title: m.value,
          status: isUncertain ? 'unclear' : 'confirmed',
          exactPhrase: m.value,
          start: m.start,
          end: m.end,
          reason: isUncertain
            ? uncertaintyReason
            : 'Constraint or requirement explicitly stated.',
        });
      }

      // 10. Never drop unmatched sentences / clauses — classify them as Unclear.
      if (!matchedInClause) {
        addItem({
          category: 'unclassified',
          title: clause.text,
          status: 'unclear',
          exactPhrase: clause.text,
          start: clause.start,
          end: clause.end,
          reason: uncertaintyReason || 'Could not be confidently placed into a requirement category.',
          question: `Please clarify how "${clause.text}" applies to the project scope.`,
        });
      }
    }
  }

  // Sort items by appearance order in original text
  rawItems.sort((a, b) => a.start - b.start || a.end - b.end);

  const missingChecks = evaluateMissingChecks(text, rawItems);
  const missingItems = missingChecks.filter((c) => c.status === 'missing');
  const contradictions = detectContradictions(rawItems);

  return {
    rawText: text,
    items: rawItems,
    vagueWords,
    missingChecks,
    missingItems,
    contradictions,
    counts: {
      confirmed: rawItems.filter((i) => i.status === 'confirmed').length,
      unclear: rawItems.filter((i) => i.status === 'unclear').length,
      missing: missingItems.length,
      excluded: rawItems.filter((i) => i.status === 'excluded').length,
      vagueWords: vagueWords.length,
      contradictions: contradictions.length,
    },
  };
}

const CONTRADICTION_CONCEPTS = [
  { id: 'login', label: 'login / authentication', pattern: /\b(?:login|log[\s-]?in|sign[\s-]?in|authentication|auth)\b/i },
  { id: 'registration', label: 'registration / sign-up', pattern: /\b(?:student\s+registration|user\s+registration|registration|sign[\s-]?up|register)\b/i },
  { id: 'payments', label: 'payments', pattern: /\b(?:payment\s+gateway|online\s+payments?|payments?|checkout)\b/i },
  { id: 'search', label: 'search', pattern: /\b(?:search(?:\s+bar|\s+filters?|\s+functionality)?)\b/i },
  { id: 'blog', label: 'blog', pattern: /\b(?:blog(?:\s+section|\s+management)?)\b/i },
  { id: 'mobile-app', label: 'mobile app', pattern: /\b(?:mobile\s+app(?:lication)?|ios\s+app|android\s+app)\b/i },
  { id: 'wireframes', label: 'wireframes', pattern: /\b(?:wireframes?)\b/i },
  { id: 'dark-mode', label: 'dark mode', pattern: /\bdark\s+mode\b/i },
];

function getBudgetSignature(phrase) {
  const text = String(phrase || '');
  if (!/\d/.test(text)) return '';
  let currency = 'UNSPECIFIED';
  if (/₹|\b(?:inr|rs\.?|rupees?)\b/i.test(text)) currency = 'INR';
  else if (/\$|\b(?:usd|dollars?)\b/i.test(text)) currency = 'USD';
  else if (/£|\b(?:gbp|pounds?)\b/i.test(text)) currency = 'GBP';
  else if (/€|\b(?:eur|euros?)\b/i.test(text)) currency = 'EUR';

  const amounts = [];
  const amtRegex = /(\d[\d,]*(?:\.\d{1,2})?)\s*(k|m|lakhs?|lacs?|crores?|cr)?/gi;
  let m;
  while ((m = amtRegex.exec(text)) !== null) {
    const base = Number(m[1].replace(/,/g, ''));
    if (Number.isNaN(base)) continue;
    const scale = (m[2] || '').toLowerCase();
    let mult = 1;
    if (scale === 'k') mult = 1e3;
    else if (scale === 'm') mult = 1e6;
    else if (scale.startsWith('lac') || scale.startsWith('lakh')) mult = 1e5;
    else if (scale === 'cr' || scale.startsWith('crore')) mult = 1e7;
    amounts.push(base * mult);
  }
  if (!amounts.length) return '';
  return `${currency}:${amounts.join('-')}`;
}

function getDeadlineSignature(item) {
  if (/^Timing hint:/i.test(item.title || '')) return '';
  return String(item.exactPhrase || '')
    .toLowerCase()
    .replace(/^(?:by|before|on|until|due(?:\s+on|\s+by)?|deadline(?:\s+is|\s+of|:)?|launch(?:ing)?(?:\s+on|\s+by)?|deliver(?:ed|y)?(?:\s+on|\s+by)?|complete(?:d)?(?:\s+on|\s+by)?|finish(?:ed)?(?:\s+on|\s+by)?|ready(?:\s+on|\s+by)?|go[\s-]live(?:\s+on|\s+by)?|target\s+date(?:\s+is|:)?)\s*(?:the\s+)?/i, '')
    .replace(/[.,;!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detect contradictions across extracted items without picking a winner.
 */
export function detectContradictions(items) {
  const list = Array.isArray(items) ? items : [];
  const contradictions = [];
  const seenPairs = new Set();

  const addConflict = ({ type, label, itemA, itemB, question }) => {
    const pairKey = [type, itemA.id, itemB.id].sort().join('|');
    if (seenPairs.has(pairKey)) return;
    seenPairs.add(pairKey);
    contradictions.push({
      id: `contradiction-${contradictions.length + 1}`,
      type,
      label,
      phraseA: itemA.exactPhrase,
      phraseB: itemB.exactPhrase,
      itemIdA: itemA.id,
      itemIdB: itemB.id,
      question,
    });
  };

  // 1. Scope inclusion vs exclusion conflicts (e.g. "no login needed" vs "sign in")
  const excludedItems = list.filter((i) => i.status === 'excluded' || i.isExclusion);
  const activeItems = list.filter((i) => i.status === 'confirmed' || i.status === 'unclear');

  for (const excl of excludedItems) {
    const exclText = `${excl.title} ${excl.exactPhrase}`;
    for (const incl of activeItems) {
      const inclText = `${incl.title} ${incl.exactPhrase}`;
      let matchedConcept = CONTRADICTION_CONCEPTS.find(
        (c) => c.pattern.test(exclText) && c.pattern.test(inclText)
      );
      if (!matchedConcept && incl.title) {
        const cleanTitle = incl.title.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (cleanTitle.length >= 3 && new RegExp(`\\b${cleanTitle}\\b`, 'i').test(excl.exactPhrase)) {
          matchedConcept = { id: incl.title.toLowerCase(), label: incl.title };
        }
      }
      if (matchedConcept) {
        addConflict({
          type: 'scope',
          label: `Conflicting ${matchedConcept.label} requirement`,
          itemA: excl,
          itemB: incl,
          question: `Conflicting statements were found for ${matchedConcept.label}: "${excl.exactPhrase}" vs "${incl.exactPhrase}". Which requirement should be followed?`,
        });
      }
    }
  }

  // 2. Two different budgets
  const budgetItems = activeItems.filter((i) => i.category === 'budget');
  const seenBudgetSigs = new Map();
  for (const b of budgetItems) {
    const sig = getBudgetSignature(b.exactPhrase);
    if (!sig) continue;
    for (const [prevSig, prevItem] of seenBudgetSigs.entries()) {
      if (prevSig !== sig) {
        addConflict({
          type: 'budget',
          label: 'Conflicting budget figures',
          itemA: prevItem,
          itemB: b,
          question: `Two different budgets were stated: "${prevItem.exactPhrase}" vs "${b.exactPhrase}". Which approved budget applies?`,
        });
      }
    }
    if (!seenBudgetSigs.has(sig)) seenBudgetSigs.set(sig, b);
  }

  // 3. Two different deadlines
  const deadlineItems = activeItems.filter((i) => i.category === 'deadlines');
  const seenDeadlineSigs = new Map();
  for (const d of deadlineItems) {
    const sig = getDeadlineSignature(d);
    if (!sig) continue;
    for (const [prevSig, prevItem] of seenDeadlineSigs.entries()) {
      if (prevSig !== sig && !prevSig.includes(sig) && !sig.includes(prevSig)) {
        addConflict({
          type: 'deadline',
          label: 'Conflicting deadlines',
          itemA: prevItem,
          itemB: d,
          question: `Two different deadlines were stated: "${prevItem.exactPhrase}" vs "${d.exactPhrase}". Which target deadline should be used?`,
        });
      }
    }
    if (!seenDeadlineSigs.has(sig)) seenDeadlineSigs.set(sig, d);
  }

  return contradictions;
}

const SHORT_NUMBER_WORD_PATTERN = /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/i;
const AFFIRMATIVE_REPLY_PATTERN = /^(?:yes|yeah|yep|confirmed|confirm|ok|okay|sure|approved|include|included|go\s+ahead)\b[.!]*$/i;
const NEGATIVE_REPLY_PATTERN = /^(?:no|nope|not\s+needed|not\s+required|exclude|skip|omit|remove|out\s+of\s+scope)\b[.!]*$/i;

function getReplyContext(question, currentItems) {
  const sourceKey = String(question?.sourceKey || '');
  const text = String(question?.text || '');
  if (sourceKey.startsWith('missing:')) {
    const checkId = sourceKey.slice('missing:'.length);
    const catByCheck = {
      pages: 'deliverables',
      features: 'features',
      targetUsers: 'constraints',
      deadline: 'deadlines',
      budget: 'budget',
      content: 'responsibilities',
      design: 'deliverables',
      hosting: 'technologies',
      revisions: 'deliverables',
      testing: 'acceptanceCriteria',
      acceptanceCriteria: 'acceptanceCriteria',
    };
    return { kind: 'missing', checkId, expectedCategory: catByCheck[checkId] || 'constraints', linkedItem: null };
  }
  if (sourceKey.startsWith('vague:')) {
    const termId = sourceKey.slice('vague:'.length);
    const checkByTerm = {
      quickly: 'deadline',
      asap: 'deadline',
      'user-friendly': 'targetUsers',
      'easy-to-use': 'targetUsers',
      simple: 'features',
    };
    const catByTerm = {
      quickly: 'deadlines',
      asap: 'deadlines',
      'user-friendly': 'constraints',
      'easy-to-use': 'constraints',
      simple: 'features',
      modern: 'deliverables',
      attractive: 'deliverables',
      professional: 'constraints',
      'high-quality': 'acceptanceCriteria',
    };
    return {
      kind: 'vague',
      termId,
      checkId: checkByTerm[termId] || '',
      expectedCategory: catByTerm[termId] || 'constraints',
      linkedItem: null,
    };
  }
  if (sourceKey.startsWith('item:')) {
    const itemId = sourceKey.slice('item:'.length);
    const linkedItem = (currentItems || []).find((i) => i.id === itemId) || null;
    return {
      kind: 'item',
      checkId: linkedItem?.category === 'deadlines' ? 'deadline' : linkedItem?.category === 'budget' ? 'budget' : '',
      expectedCategory: linkedItem?.category || 'unclassified',
      linkedItem,
    };
  }
  if (sourceKey.startsWith('contradiction:')) {
    return { kind: 'contradiction', checkId: '', expectedCategory: 'constraints', linkedItem: null };
  }
  // Custom question fallback based on question phrasing
  if (/\b(?:pages?|screens?|views?)\b/i.test(text)) return { kind: 'custom', checkId: 'pages', expectedCategory: 'deliverables', linkedItem: null };
  if (/\brevisions?\b/i.test(text)) return { kind: 'custom', checkId: 'revisions', expectedCategory: 'deliverables', linkedItem: null };
  if (/\bbudget\b/i.test(text)) return { kind: 'custom', checkId: 'budget', expectedCategory: 'budget', linkedItem: null };
  if (/\b(?:deadline|target\s+date|delivery\s+date)\b/i.test(text)) return { kind: 'custom', checkId: 'deadline', expectedCategory: 'deadlines', linkedItem: null };
  return { kind: 'custom', checkId: '', expectedCategory: 'unclassified', linkedItem: null };
}

/**
 * Evaluate a client reply in the context of the question it answers.
 * Never mutates the original request text; tags extracted items with "Client reply" evidence.
 */
export function evaluateClientReply(question, replyText, currentItems = []) {
  const clean = String(replyText || '').trim();
  if (!clean) return null;

  const ctx = getReplyContext(question, currentItems);
  const replyVague = detectVagueWords(clean);
  const replyVagueTime = VAGUE_TIME_PATTERN.test(clean);
  const replyUncertain = UNCERTAINTY_PATTERN.test(clean);
  const replyIsQuestion = clean.endsWith('?') || QUESTION_START_PATTERN.test(clean);
  const isVagueOrUncertain = replyVague.length > 0 || replyVagueTime || replyUncertain || replyIsQuestion;

  // Handle direct confirmation/rejection on an existing unclear item
  if (ctx.linkedItem) {
    if (AFFIRMATIVE_REPLY_PATTERN.test(clean)) {
      return {
        outcomeStatus: 'confirmed',
        promoteItemId: ctx.linkedItem.id,
        promoteStatus: 'confirmed',
        newItems: [],
        replyText: clean,
        summary: `Confirmed "${ctx.linkedItem.title}" from client reply.`,
      };
    }
    if (NEGATIVE_REPLY_PATTERN.test(clean)) {
      return {
        outcomeStatus: 'excluded',
        promoteItemId: ctx.linkedItem.id,
        promoteStatus: 'excluded',
        newItems: [],
        replyText: clean,
        summary: `Marked "${ctx.linkedItem.title}" as excluded from client reply.`,
      };
    }
  }

  let contextualInput = clean;
  if (ctx.checkId === 'pages' || (ctx.linkedItem?.category === 'deliverables' && /\b(?:pages?|screens?|views?)\b/i.test(question?.text || ''))) {
    if (SHORT_NUMBER_WORD_PATTERN.test(clean)) {
      contextualInput = `${clean} pages`;
    }
  } else if (ctx.checkId === 'revisions') {
    if (SHORT_NUMBER_WORD_PATTERN.test(clean)) {
      contextualInput = `${clean} rounds of revisions`;
    }
  } else if (ctx.checkId === 'budget') {
    if (!/\b(?:budget|cost|price|fee|quote)\b/i.test(clean) && /\d/.test(clean)) {
      contextualInput = `Budget is ${clean}`;
    }
  } else if (ctx.checkId === 'deadline') {
    if (/^\d+\s+(?:days?|weeks?|months?|business\s+days?|working\s+days?)$/i.test(clean)) {
      contextualInput = `within ${clean}`;
    } else if (!/\b(?:by|before|on|until|within|in|deadline|target)\b/i.test(clean) && !isVagueOrUncertain && !SHORT_NUMBER_WORD_PATTERN.test(clean)) {
      contextualInput = `Target deadline is ${clean}`;
    }
  } else if (ctx.checkId === 'targetUsers') {
    if (!/^(?:for|target)\b/i.test(clean) && !isVagueOrUncertain) {
      contextualInput = `Target users: for ${clean}`;
    }
  } else if (ctx.checkId === 'content') {
    if (/^(?:client|the\s+client|we|us|our\s+team|team)$/i.test(clean)) {
      contextualInput = `${/^(?:we|us|our)/i.test(clean) ? 'We' : 'The client'} will provide the content.`;
    }
  }

  const parsed = analyzeRequest(contextualInput);
  const specificItems = parsed.items.filter((i) => i.category !== 'unclassified');

  let resultItems = [];
  if (specificItems.length > 0) {
    resultItems = specificItems.map((item) => {
      const status = isVagueOrUncertain ? 'unclear' : item.status;
      return {
        ...item,
        status,
        title: SHORT_NUMBER_WORD_PATTERN.test(clean) ? item.title : (item.category === 'budget' || item.category === 'deadlines' ? clean : item.title),
        exactPhrase: clean,
        replyText: clean,
        evidenceSource: 'Client reply',
        start: null,
        end: null,
        resolvedCheckId: status === 'confirmed' && ctx.checkId ? ctx.checkId : '',
        reason: status === 'confirmed'
          ? 'Confirmed from client reply.'
          : (isVagueOrUncertain ? 'Client reply contains vague or uncertain wording.' : item.reason),
      };
    });
  } else {
    const canConfirmFromContext =
      !isVagueOrUncertain &&
      ctx.expectedCategory !== 'unclassified' &&
      ctx.expectedCategory !== 'budget' &&
      ctx.expectedCategory !== 'deadlines' &&
      !SHORT_NUMBER_WORD_PATTERN.test(clean);

    const status = canConfirmFromContext ? 'confirmed' : 'unclear';
    const category = canConfirmFromContext ? ctx.expectedCategory : (ctx.expectedCategory !== 'unclassified' ? ctx.expectedCategory : 'unclassified');
    resultItems = [
      {
        id: 'reply-1',
        category,
        categoryLabel: CATEGORY_MAP[category] || category,
        title: clean,
        status,
        exactPhrase: clean,
        replyText: clean,
        evidenceSource: 'Client reply',
        start: null,
        end: null,
        resolvedCheckId: status === 'confirmed' && ctx.checkId ? ctx.checkId : '',
        reason: status === 'confirmed'
          ? 'Confirmed from client reply.'
          : (isVagueOrUncertain
            ? 'Client reply is vague or uncertain and still needs clarification.'
            : 'Reply could not be confirmed automatically — please review.'),
        isExclusion: false,
        priority: CATEGORY_PRIORITY[category] || 'Medium',
        question: status === 'unclear' ? `Please clarify client reply: "${clean}"` : '',
        userEdited: false,
      },
    ];
  }

  const outcomeStatus = resultItems.every((i) => i.status === 'excluded')
    ? 'excluded'
    : resultItems.some((i) => i.status === 'confirmed')
      ? 'confirmed'
      : 'unclear';

  return {
    outcomeStatus,
    promoteItemId: ctx.linkedItem && outcomeStatus === 'confirmed' && resultItems.length === 1 ? ctx.linkedItem.id : null,
    promoteStatus: outcomeStatus,
    newItems: resultItems,
    replyText: clean,
    summary:
      outcomeStatus === 'confirmed'
        ? 'Applied as Confirmed from client reply.'
        : outcomeStatus === 'excluded'
          ? 'Applied as Excluded from client reply.'
          : 'Reply kept as Unclear (vague, uncertain, or missing details).',
  };
}

/**
 * Evaluate the 11 required missing-detail checks against current items and request text.
 * Exported so the store can recompute missing checks whenever the user relabels an item.
 */
export function evaluateMissingChecks(rawText, items) {
  const text = String(rawText || '');

  return MISSING_CHECKS.map((check) => {
    const replyResolvedItem = items.find(
      (i) => i.status === 'confirmed' && i.resolvedCheckId === check.id
    );
    if (replyResolvedItem) {
      return {
        ...check,
        status: 'confirmed',
        evidence: replyResolvedItem.replyText || replyResolvedItem.exactPhrase,
        evidenceSource: replyResolvedItem.evidenceSource || 'Client reply',
        reason: `${check.label} confirmed via client reply.`,
      };
    }

    const confirmedCategoryItem = check.categories.length
      ? items.find((i) => i.status === 'confirmed' && check.categories.includes(i.category))
      : null;

    const unclearCategoryItem = check.categories.length
      ? items.find((i) => i.status === 'unclear' && check.categories.includes(i.category))
      : null;

    // Special check for content ownership vs mere mention of "content"
    let regexMatch = null;
    if (check.matchText) {
      regexMatch = text.match(check.matchText);
    }

    if (check.id === 'content') {
      const contentItem = items.find(
        (i) => i.category === 'responsibilities' && /\b(?:content|copy|text|images?|photos?|videos?|assets?)\b/i.test(i.exactPhrase)
      );
      if (contentItem) {
        return {
          ...check,
          status: contentItem.status === 'confirmed' ? 'confirmed' : 'unclear',
          evidence: contentItem.replyText || contentItem.exactPhrase,
          evidenceSource: contentItem.evidenceSource || 'Original request',
          reason: contentItem.status === 'confirmed'
            ? 'Content responsibility is stated.'
            : 'Content responsibility is mentioned but unclear.',
        };
      }
      if (regexMatch) {
        return {
          ...check,
          status: 'unclear',
          evidence: regexMatch[0],
          reason: 'Content is mentioned, but ownership or readiness is not clearly confirmed.',
        };
      }
      return {
        ...check,
        status: 'missing',
        evidence: '',
        reason: check.description,
      };
    }

    if (check.id === 'pages') {
      const pagesItem = items.find(
        (i) =>
          (i.category === 'deliverables' || i.category === 'features') &&
          /\b(?:pages?|screens?|views?|templates?|dashboard|admin\s*panel|portal|sitemap|checkout|profile)\b/i.test(i.exactPhrase)
      );
      if (pagesItem && pagesItem.status === 'confirmed') {
        return { ...check, status: 'confirmed', evidence: pagesItem.exactPhrase, reason: 'Pages or screens were referenced.' };
      }
      if (pagesItem && pagesItem.status === 'unclear') {
        return { ...check, status: 'unclear', evidence: pagesItem.exactPhrase, reason: 'Pages or screens were mentioned but need confirmation.' };
      }
      if (regexMatch) {
        return { ...check, status: 'unclear', evidence: regexMatch[0], reason: 'Pages or screens were mentioned without a complete list.' };
      }
      return { ...check, status: 'missing', evidence: '', reason: check.description };
    }

    if (check.id === 'design') {
      const designItem = items.find(
        (i) =>
          (i.category === 'deliverables' || i.category === 'responsibilities' || i.category === 'constraints') &&
          check.matchText.test(i.exactPhrase)
      );
      if (designItem && designItem.status === 'confirmed') {
        return { ...check, status: 'confirmed', evidence: designItem.exactPhrase, reason: 'Design details were confirmed.' };
      }
      if (designItem || regexMatch) {
        return {
          ...check,
          status: 'unclear',
          evidence: designItem ? designItem.exactPhrase : regexMatch[0],
          reason: 'Design was mentioned but deliverables or ownership need clarification.',
        };
      }
      return { ...check, status: 'missing', evidence: '', reason: check.description };
    }

    if (check.id === 'hosting') {
      const hostingItem = items.find(
        (i) =>
          (i.category === 'technologies' || i.category === 'responsibilities' || i.category === 'constraints' || i.category === 'deliverables') &&
          check.matchText.test(i.exactPhrase)
      );
      if (hostingItem && hostingItem.status === 'confirmed') {
        return { ...check, status: 'confirmed', evidence: hostingItem.exactPhrase, reason: 'Hosting or deployment details were stated.' };
      }
      if (hostingItem || regexMatch) {
        return {
          ...check,
          status: 'unclear',
          evidence: hostingItem ? hostingItem.exactPhrase : regexMatch[0],
          reason: 'Hosting was mentioned but needs confirmation.',
        };
      }
      return { ...check, status: 'missing', evidence: '', reason: check.description };
    }

    if (check.id === 'testing') {
      const testingItem = items.find(
        (i) =>
          (i.category === 'acceptanceCriteria' || i.category === 'constraints' || i.category === 'responsibilities') &&
          check.matchText.test(i.exactPhrase)
      );
      if (testingItem && testingItem.status === 'confirmed') {
        return { ...check, status: 'confirmed', evidence: testingItem.exactPhrase, reason: 'Testing expectations were confirmed.' };
      }
      if (testingItem || regexMatch) {
        return {
          ...check,
          status: 'unclear',
          evidence: testingItem ? testingItem.exactPhrase : regexMatch[0],
          reason: 'Testing was mentioned but needs clearer scope.',
        };
      }
      return { ...check, status: 'missing', evidence: '', reason: check.description };
    }

    if (check.id === 'revisions') {
      const revItem = items.find((i) => check.matchText.test(i.exactPhrase));
      if (revItem && revItem.status === 'confirmed') {
        return { ...check, status: 'confirmed', evidence: revItem.exactPhrase, reason: 'Revision allowance was explicitly stated.' };
      }
      if (revItem || regexMatch) {
        return {
          ...check,
          status: 'unclear',
          evidence: revItem ? revItem.exactPhrase : regexMatch[0],
          reason: 'Revisions were mentioned but the exact allowance needs confirmation.',
        };
      }
      return { ...check, status: 'missing', evidence: '', reason: check.description };
    }

    if (confirmedCategoryItem) {
      return {
        ...check,
        status: 'confirmed',
        evidence: confirmedCategoryItem.replyText || confirmedCategoryItem.exactPhrase,
        evidenceSource: confirmedCategoryItem.evidenceSource || 'Original request',
        reason: `${check.label} explicitly stated.`,
      };
    }

    if (unclearCategoryItem) {
      return {
        ...check,
        status: 'unclear',
        evidence: unclearCategoryItem.replyText || unclearCategoryItem.exactPhrase,
        evidenceSource: unclearCategoryItem.evidenceSource || 'Original request',
        reason: `${check.label} mentioned vaguely or uncertainly.`,
      };
    }

    if (regexMatch) {
      // Avoid treating "student registration" alone as full confirmed targetUsers unless framed clearly
      const matchText = regexMatch[0];
      const isExplicitAudience = /\b(?:target\s+(?:users?|audience)|for\s+(?:students?|teachers?|faculty|staff|customers?|clients?|patients?|doctors?|members?|visitors?|admins?|managers?|freelancers?|agencies?|teams?|employees?|buyers?|sellers?|parents?|kids?|beginners?|businesses?|startups?))\b/i.test(matchText);
      return {
        ...check,
        status: isExplicitAudience ? 'confirmed' : 'unclear',
        evidence: matchText,
        reason: isExplicitAudience
          ? `${check.label} explicitly mentioned.`
          : `${check.label} mentioned without full detail.`,
      };
    }

    return {
      ...check,
      status: 'missing',
      evidence: '',
      reason: check.description,
    };
  });
}
