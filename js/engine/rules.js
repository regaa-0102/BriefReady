/**
 * Rule definitions for BriefReady's zero-dependency analysis engine.
 * IMPORTANT: Never suggest prices, budgets, or timelines in any text.
 */

export const CATEGORIES = [
  { id: 'projectType', label: 'Project Type' },
  { id: 'features', label: 'Features' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'technologies', label: 'Technologies' },
  { id: 'deadlines', label: 'Dates & Deadlines' },
  { id: 'budget', label: 'Budget' },
  { id: 'responsibilities', label: 'Responsibilities' },
  { id: 'constraints', label: 'Constraints & Exclusions' },
  { id: 'acceptanceCriteria', label: 'Acceptance Criteria' },
  { id: 'unclassified', label: 'Unclassified Statement' },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

/**
 * Vague words required to be flagged with an explanation and follow-up question.
 */
export const VAGUE_WORDS = [
  {
    id: 'modern',
    term: 'modern',
    pattern: /\bmodern\b/gi,
    why: '"Modern" is subjective and means different things to different people (layout, typography, colours, or interaction style).',
    question: 'What specific visual references, brand guidelines, or layout styles reflect the look you want?',
  },
  {
    id: 'simple',
    term: 'simple',
    pattern: /\bsimple\b/gi,
    why: '"Simple" does not specify how many screens, steps, or features should be included or left out.',
    question: 'Which specific pages or core actions should be included, and what should stay out of scope?',
  },
  {
    id: 'attractive',
    term: 'attractive',
    pattern: /\battractive\b/gi,
    why: '"Attractive" is a matter of personal taste rather than a measurable design goal.',
    question: 'Can you share 2–3 examples of existing sites or designs you consider attractive, and note what you like about them?',
  },
  {
    id: 'quickly',
    term: 'quickly',
    pattern: /\bquickly\b/gi,
    why: '"Quickly" gives no usable schedule, review period, or hard deadline.',
    question: 'What is the exact target delivery date or milestone schedule you are working toward?',
  },
  {
    id: 'asap',
    term: 'ASAP',
    pattern: /\basap\b|\bas soon as possible\b/gi,
    why: '"ASAP" expresses urgency without naming a concrete date or explaining what drives the timing.',
    question: 'What specific date is required, and is it tied to an external event or launch?',
  },
  {
    id: 'user-friendly',
    term: 'user-friendly',
    pattern: /\buser[\s-]friendly\b/gi,
    why: '"User-friendly" does not define who the users are, their skill level, or how ease of use will be checked.',
    question: 'Who are the primary users, and what tasks must they complete easily for the result to feel user-friendly?',
  },
  {
    id: 'professional',
    term: 'professional',
    pattern: /\bprofessional\b/gi,
    why: '"Professional" varies by industry, audience, and tone of voice.',
    question: 'What tone, brand identity, or industry examples represent the professional standard you expect?',
  },
  {
    id: 'high quality',
    term: 'high quality',
    pattern: /\bhigh[\s-]quality\b/gi,
    why: '"High quality" does not specify measurable standards for design, performance, content, or testing.',
    question: 'Which specific quality standards or acceptance checks should be met before sign-off?',
  },
  {
    id: 'easy to use',
    term: 'easy to use',
    pattern: /\beasy[\s-]to[\s-]use\b/gi,
    why: '"Easy to use" is subjective without naming the target audience or key workflows to verify.',
    question: 'Which user journeys must be simplest, and how will we confirm they meet your expectation?',
  },
];

/**
 * Uncertainty indicators that downgrade an extracted item to Unclear.
 */
export const UNCERTAINTY_PATTERN = /\b(?:might|maybe|possibly|perhaps|probably|not\s+sure|unsure|uncertain|considering|thinking\s+about|thinking\s+of|could\s+be|may\s+be|if\s+possible|if\s+needed|hopefully|ideally|tentative(?:ly)?|tbd|to\s+be\s+decided|to\s+be\s+confirmed|depends|depending|roughly|around|approximately|approx\.?|about\s+(?:an?|the|\$|₹|£|€|\d)|either\b[^.;!?]*\bor\b|or\s+so|prefer(?:ably)?|would\s+like\s+to\s+explore|open\s+to|maybe\s+later|phase\s*2)\b/i;

/**
 * Vague timing cues (not a concrete date).
 */
export const VAGUE_TIME_PATTERN = /\b(?:quickly|fast|soon|asap|as\s+soon\s+as\s+possible|urgent(?:ly)?|right\s+away|immediately|shortly|in\s+no\s+time|sometime|eventually|later|no\s+rush)\b/i;

/**
 * Question detection (clause ending in '?' or polite request question form).
 */
export const QUESTION_START_PATTERN = /^(?:can\s+you|could\s+you|would\s+you|will\s+you|do\s+you|should\s+we|shall\s+we|is\s+it\s+possible|would\s+it\s+be\s+possible|do\s+we\s+need|are\s+you\s+able|what\s+if|how\s+about)\b/i;

/**
 * Negation / exclusion detection.
 */
export const NEGATION_PATTERN = /\b(?:no|not|without|don'?t|do\s+not|doesn'?t|does\s+not|won'?t|will\s+not|exclude|excluding|excluded|skip|omit|avoid|drop|never|none\s+of|out\s+of\s+scope|not\s+needed|not\s+required|unnecessary|no\s+need\s+for)\b/i;

/**
 * Extraction patterns grouped by category.
 */
export const PROJECT_TYPE_PATTERNS = [
  /\b(?:(?:college|university|school|business|company|corporate|startup|agency|restaurant|clinic|hospital|salon|bakery|hotel|travel|real[\s-]estate|event|conference|non[\s-]?profit|charity|community|personal|freelance|student|sports|fitness|gym|news|magazine|educational|learning|course|property|law\s+firm|medical|dental)\s+){0,2}(?:website|web\s*site|web\s*app(?:lication)?|mobile\s*app(?:lication)?|ios\s*app|android\s*app|cross[\s-]platform\s*app|desktop\s*app|app|e[\s-]?commerce\s*(?:store|site|website|platform)|online\s*store|landing\s*page|microsite|portfolio(?:\s+site|\s+website)?|blog|dashboard|admin\s*panel|client\s*portal|portal|crm|erp|lms|booking\s*(?:system|platform|site|website)|marketplace|directory|saas\s*(?:product|app|platform)|prototype|mvp|redesign|rebrand|brochure\s*site|static\s*site|web\s*platform|platform|internal\s*tool|tracking\s*system|management\s*system)\b/gi,
];

export const FEATURE_PATTERNS = [
  /\b(?:student\s+registration|user\s+registration|registration(?:\s+form|\s+system|\s+flow)?|sign[\s-]?up|sign[\s-]?in|login|log[\s-]?in|logout|authentication|auth|two[\s-]factor|2fa|password\s+reset|role[\s-]based\s+access|user\s+(?:roles|profiles|accounts|permissions)|admin\s+(?:panel|dashboard|portal|controls|approval)|analytics\s+dashboard|dashboard|payment\s+gateway|online\s+payments?|payments?|checkout|shopping\s+cart|cart|invoicing|subscriptions?|billing|refunds?|contact\s+form|inquiry\s+form|enquiry\s+form|feedback\s+form|multi[\s-]?step\s+form|forms?|search\s+filters?|search\s+and\s+filter(?:s|ing)?|search(?:\s+bar|\s+functionality)?|filters?|filtering|sorting|pagination|booking(?:\s+system|\s+calendar|\s+flow)?|appointments?|scheduling|calendar(?:\s+view|\s+sync)?|reservations?|notifications?|email\s+(?:alerts|notifications|confirmation|reminders)|sms\s+alerts|push\s+notifications|chat(?:\s+widget|\s+support)?|messaging|comments?|reviews?|ratings?|file\s+uploads?|image\s+gallery|gallery|photo\s+gallery|video\s+(?:gallery|streaming|embed)|blog(?:\s+section|\s+management)?|news\s+feed|cms|content\s+management|export\s+to\s+(?:csv|pdf|excel)|csv\s+export|pdf\s+export|reports?|reporting|maps?|location\s+finder|multi[\s-]?language|localization|translation|dark\s+mode|wishlist|favorites?|bookmarks?|social\s+(?:login|sharing|links|media\s+integration)|newsletter(?:\s+signup)?|faq(?:\s+section)?|live\s+tracking|inventory\s+(?:management|tracking)|order\s+tracking|coupon\s+codes?|discounts?|event\s+(?:listing|calendar|registration)|course\s+(?:listing|enrollment|catalog)|product\s+(?:catalog|listing|pages?)|api\s+integration|third[\s-]party\s+integration|crm\s+integration|accessibility|seo\s+setup|basic\s+seo|analytics|responsive\s+design)\b/gi,
];

export const DELIVERABLE_PATTERNS = [
  /\b(?:wireframes?|mockups?|prototypes?|interactive\s+prototype|figma\s+(?:file|design|designs|mockups?)|design\s+(?:system|files|mockups)|ui\s*(?:\/|\s+and\s+)?ux\s+designs?|brand\s+guidelines|logo|style\s+guide|source\s+code|codebase|github\s+repo(?:sitory)?|repository|documentation|user\s+guide|user\s+manual|admin\s+guide|handover\s+(?:doc|document|session|notes)|training\s+session|deployment|live\s+(?:site|website|app|url)|deployed\s+(?:site|website|app|build)|test\s+plan|test\s+report|qa\s+report|sitemap|content\s+migration|maintenance\s+guide|build\s+package|apk|ipa|production\s+build)\b/gi,
  /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:pages?|screens?|views?|templates?|sections?|mockups?|rounds?\s+of\s+revisions?|revisions?|design\s+concepts?)\b/gi,
];

export const TECHNOLOGY_PATTERNS = [
  /\b(?:react(?:\.js|js)?|next\.?js|vue(?:\.js|js)?|nuxt(?:\.js|js)?|angular|svelte(?:kit)?|html5?|css3?|sass|scss|tailwind(?:\s*css)?|bootstrap|javascript|typescript|node\.?js|express(?:\.js)?|python|django|flask|fastapi|php|laravel|wordpress|shopify|webflow|wix|squarespace|drupal|magento|ruby(?:\s+on\s+rails)?|rails|java|spring\s*boot|c#|\.net|asp\.net|go(?:lang)?|rust|flutter|react\s+native|swift|kotlin|postgresql|postgres|mysql|sqlite|mongodb|firebase|supabase|aws|azure|google\s+cloud|gcp|vercel|netlify|heroku|digitalocean|cloudflare|docker|kubernetes|graphql|rest\s*api|stripe|paypal|razorpay|twilio|sendgrid|mailchimp|figma|adobe\s+xd|sketch|canva|github|gitlab|git|sanity|strapi|contentful)\b/gi,
];

export const DEADLINE_PATTERNS = [
  // "by 25 December", "before March 15, 2026", "due on 10/12/2026"
  /\b(?:by|before|on|until|due(?:\s+on|\s+by)?|deadline(?:\s+is|\s+of|:)?|launch(?:ing)?(?:\s+on|\s+by)?|deliver(?:ed|y)?(?:\s+on|\s+by)?|complete(?:d)?(?:\s+on|\s+by)?|finish(?:ed)?(?:\s+on|\s+by)?|ready(?:\s+on|\s+by)?|go[\s-]live(?:\s+on|\s+by)?|target\s+date(?:\s+is|:)?)\s+(?:the\s+)?(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*\d{2,4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{2,4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|end\s+of\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|the\s+month|this\s+month|next\s+month|the\s+year|this\s+week|next\s+week|q[1-4](?:\s+\d{4})?)|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|week|month)|this\s+(?:friday|week|month)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4})\b/gi,
  // Standalone explicit dates (e.g. "25 December 2026", "2026-12-25")
  /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*\d{4})?|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi,
  // Duration / week references
  /\b(?:within|in)\s+\d+\s+(?:days?|weeks?|months?|business\s+days?|working\s+days?)\b/gi,
];

const BUDGET_NUM = '\\d[\\d,]*(?:\\.\\d{1,2})?';
const BUDGET_SCALE = '(?:\\s*[kKmM]|\\s+(?:lakhs?|lacs?|crores?|cr))?';
const BUDGET_AMOUNT = `${BUDGET_NUM}${BUDGET_SCALE}`;
const BUDGET_CONTEXT = '(?:approved\\s+)?(?:budget|cost|price|pricing|fee|fees|spend|cap|limit|allocation|fixed\\s+price|quote)';
const BUDGET_CONNECTOR = '(?:is|of|around|approx\\.?|approximately|about|:|-|–|=)';
const BUDGET_PREFIX_CURRENCY = '(?:[$£€₹]\\s*|\\b(?:inr|rs\\.?|usd|eur|gbp|aud|cad)\\s*|\\b(?:rupees?|dollars?|euros?|pounds?)\\s+)';
const BUDGET_SUFFIX_CURRENCY = '(?:usd|eur|gbp|inr|rs(?:\\.|\\b)|rupees?|dollars?|euros?|pounds?|aud|cad)';

export const CURRENCY_MARKER_PATTERN = /(?:[$£€₹]|\b(?:usd|eur|gbp|inr|rs(?:\.|\b)|rupees?|dollars?|euros?|pounds?|aud|cad)\b)/i;

export const BUDGET_PATTERNS = [
  new RegExp(
    `(?:${BUDGET_CONTEXT}\\s*(?:${BUDGET_CONNECTOR}\\s*)?(?:up\\s+to\\s+|max(?:imum)?\\s+)?)?${BUDGET_PREFIX_CURRENCY}${BUDGET_AMOUNT}(?:\\s*(?:[-–]|to)\\s*(?:${BUDGET_PREFIX_CURRENCY})?${BUDGET_AMOUNT})?`,
    'gi'
  ),
  new RegExp(
    `(?:${BUDGET_CONTEXT}\\s*(?:${BUDGET_CONNECTOR}\\s*)?(?:up\\s+to\\s+|max(?:imum)?\\s+)?)?\\b${BUDGET_AMOUNT}\\s*${BUDGET_SUFFIX_CURRENCY}(?:\\s*(?:[-–]|to)\\s*${BUDGET_AMOUNT}\\s*${BUDGET_SUFFIX_CURRENCY})?`,
    'gi'
  ),
  new RegExp(
    `\\b${BUDGET_CONTEXT}\\s*(?:${BUDGET_CONNECTOR}\\s*)?(?:up\\s+to\\s+|max(?:imum)?\\s+)?${BUDGET_AMOUNT}(?:\\s*(?:[-–]|to)\\s*${BUDGET_AMOUNT})?\\b`,
    'gi'
  ),
  /\b(?:budget|pricing|cost|fee|quote)\s+(?:is\s+)?(?:fixed|approved|capped|flexible|tight|limited|low|small|tbd|to\s+be\s+(?:confirmed|decided|discussed)|open|not\s+set|unknown)\b/gi,
];

export const RESPONSIBILITY_PATTERNS = [
  /\b(?:(?:The|the)\s+(?:client|team|agency|stakeholder)|(?:We|we)|(?:Our|our)\s+team|(?:Client|client)|I|(?:Marketing|marketing)|(?:Design|design)\s+team|(?:Dev|dev)\s+team|(?:Developer|developer)s?|(?:Freelancer|freelancer)|(?:Agency|agency)|(?:Student|student)\s+team|(?:QA|qa)\s+team|(?:Owner|owner)|(?:Stakeholder|stakeholder)|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:will|shall|is\s+responsible\s+for|are\s+responsible\s+for|owns?|handles?|provides?|supplies?|writes?|prepares?|manages?|hosts?|deploys?|tests?|reviews?|approves?|delivers?|maintains?)\s+[^.!?\n]+/g,
  /\b(?:provided|supplied|managed|handled|owned|hosted|maintained|written|approved|tested|deployed)\s+by\s+(?:us|me|the\s+client|client|our\s+team|your\s+team|the\s+team|you|freelancer|agency|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/gi,
  /\b(?:owner|responsible(?:\s+party)?)\s*:\s*[^.!?\n;]+/gi,
];

export const CONSTRAINT_PATTERNS = [
  /\b(?:must\s+(?:be|work|support|comply|follow|meet|run|use|load)|needs?\s+to\s+(?:be|work|support|comply|follow|meet|run|load)|required\s+to\s+[^.!?\n]+|limited\s+to\s+[^.!?\n]+|only\s+(?:supports?|works?\s+on|for)\s+[^.!?\n]+|browser\s+support|wcag\s*(?:2\.[012])?\s*(?:aa|aaa|a)?|gdpr|hipaa|accessible|accessibility\s+(?:compliance|standard)|mobile[\s-]first|desktop[\s-]only|mobile[\s-]only|brand\s+guidelines|no\s+external\s+(?:libraries|dependencies|apis)|offline[\s-]first|performance\s+constraint|security\s+requirement|data\s+privacy|read[\s-]only)\b[^.;!?\n]*/gi,
];

export const ACCEPTANCE_CRITERIA_PATTERNS = [
  /\b(?:acceptance\s+criteria|success\s+criteria|done\s+when|ready\s+when|sign[\s-]?off(?:\s+when|\s+requires?|\s+criteria)?|approved\s+when|complete\s+when|pass(?:es|ing)?\s+(?:all\s+)?tests|tested\s+(?:on|in|across)|verified\s+(?:on|in|by)|definition\s+of\s+done|zero\s+critical\s+bugs|no\s+console\s+errors)\b[^.!?\n]*/gi,
];

/**
 * The 11 mandatory missing-detail checks.
 */
export const MISSING_CHECKS = [
  {
    id: 'pages',
    label: 'Pages / Screens',
    priority: 'High',
    question: 'Which specific pages, screens, or views need to be included in this project?',
    description: 'No concrete list of pages or screens was confirmed.',
    matchText: /\b(?:pages?|screens?|views?|home\s*page|about\s*page|contact\s*page|landing\s*page|dashboard|admin\s*panel|portal|sitemap|checkout\s*page|profile\s*page|pricing\s*page|faq\s*page|blog\s*page)\b/i,
    categories: ['deliverables'],
  },
  {
    id: 'features',
    label: 'Features',
    priority: 'High',
    question: 'What specific core features and user actions must be built in this version?',
    description: 'No clear, confirmed features or functional requirements were stated.',
    matchText: null,
    categories: ['features'],
  },
  {
    id: 'targetUsers',
    label: 'Target Users',
    priority: 'Medium',
    question: 'Who are the primary target users or audience groups for this project?',
    description: 'The intended users or audience were not clearly identified.',
    matchText: /\b(?:target\s+(?:users?|audience)|audience|for\s+(?:(?:university|college|school|new|existing|small|local|mobile|web|busy|young|retail|enterprise|remote|internal|external|potential|paying|prospective|first[\s-]time)\s+){0,2}(?:students?|teachers?|faculty|staff|customers?|clients?|patients?|doctors?|members?|visitors?|admins?|managers?|freelancers?|agencies?|teams?|employees?|buyers?|sellers?|parents?|kids?|beginners?|businesses?|startups?|users?)|end[\s-]?users?|personas?)\b/i,
    categories: [],
  },
  {
    id: 'deadline',
    label: 'Deadline',
    priority: 'High',
    question: 'What is the target delivery date or milestone deadline for this project?',
    description: 'No specific delivery date or deadline was confirmed.',
    matchText: null,
    categories: ['deadlines'],
  },
  {
    id: 'budget',
    label: 'Budget',
    priority: 'High',
    question: 'What is the approved budget or spending limit for this project?',
    description: 'No budget figure or budget constraint was stated.',
    matchText: null,
    categories: ['budget'],
  },
  {
    id: 'content',
    label: 'Content',
    priority: 'Medium',
    question: 'Who will supply the text copy, images, and other content, and when will it be ready?',
    description: 'Content ownership (text, images, media) was not confirmed.',
    matchText: /\b(?:content|copy|copywriting|text|images?|photos?|photography|videos?|assets?|data\s+sheet|product\s+data|articles?|branding\s+assets?)\b/i,
    categories: ['responsibilities'],
  },
  {
    id: 'design',
    label: 'Design',
    priority: 'Medium',
    question: 'Do existing brand guidelines, logos, or design mockups exist, or is UI design part of scope?',
    description: 'Design direction, existing mockups, or design ownership were not confirmed.',
    matchText: /\b(?:design(?:s|ed|er)?|wireframes?|mockups?|prototypes?|figma|brand\s+guidelines|style\s+guide|color\s+palette|colour\s+palette|typography|logo|ui\/ux|ux|ui\s+design|sketch|adobe\s+xd)\b/i,
    categories: ['deliverables'],
  },
  {
    id: 'hosting',
    label: 'Hosting',
    priority: 'Medium',
    question: 'Where should the project be hosted, and who will manage domain, deployment, and hosting accounts?',
    description: 'Hosting environment, domain, or deployment ownership was not specified.',
    matchText: /\b(?:host(?:ing|ed)?|domain|server|deploy(?:ment|ed)?|vercel|netlify|aws|azure|gcp|google\s+cloud|digitalocean|cloudflare|cpanel|heroku|ssl|dns|production\s+environment)\b/i,
    categories: ['technologies', 'responsibilities'],
  },
  {
    id: 'revisions',
    label: 'Revisions',
    priority: 'Low',
    question: 'How many rounds of revisions or feedback changes are included before final sign-off?',
    description: 'No revision limit or feedback process was defined.',
    matchText: /\b(?:revisions?|feedback\s+rounds?|change\s+requests?|iterations?|edits?|amendments?)\b/i,
    categories: [],
  },
  {
    id: 'testing',
    label: 'Testing',
    priority: 'Medium',
    question: 'What devices, browsers, or testing checks are required before launch?',
    description: 'No testing expectations, device matrix, or QA process were specified.',
    matchText: /\b(?:test(?:ing|ed|s)?|qa|quality\s+assurance|uat|user\s+acceptance|browser\s+(?:support|testing)|cross[\s-]browser|unit\s+tests?|integration\s+tests?|end[\s-]to[\s-]end|mobile\s+testing|accessibility\s+testing|bug\s+fix(?:es|ing)?)\b/i,
    categories: ['acceptanceCriteria', 'constraints'],
  },
  {
    id: 'acceptanceCriteria',
    label: 'Acceptance Criteria',
    priority: 'High',
    question: 'What exact criteria will be used to review, approve, and sign off the finished work?',
    description: 'No measurable acceptance or sign-off criteria were defined.',
    matchText: null,
    categories: ['acceptanceCriteria'],
  },
];

export const CATEGORY_PRIORITY = {
  projectType: 'High',
  features: 'High',
  deliverables: 'Medium',
  technologies: 'Medium',
  deadlines: 'High',
  budget: 'High',
  responsibilities: 'Medium',
  constraints: 'Medium',
  acceptanceCriteria: 'High',
  unclassified: 'Medium',
};
