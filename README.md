# BriefReady – Project Brief Review

**Clarity Before Commitment.**

BriefReady is a zero-dependency, browser-based dashboard that helps freelancers, student teams, and small agencies review short or unclear client requests before committing to work.

## The Problem

Client requests often arrive as a single vague message — for example, *"Build a modern website quickly"* or *"Can you make a simple app ASAP? We will provide the content."* Starting work before clarifying scope, exclusions, deadlines, ownership, and acceptance criteria leads to missed expectations, scope creep, and awkward handoffs.

## Features

- **Rule-Based Analysis Engine** (`js/engine/`):
  - Extracts project type, features, deliverables, technologies, dates and deadlines, budget, responsibilities, constraints, and acceptance criteria.
  - Labels each item as **Confirmed**, **Unclear**, or **Excluded** (with exact phrase evidence and character offsets from the original request).
  - Handles **negation** (e.g., *"No payment gateway needed"* is recorded as an exclusion, never a feature), **uncertainty** (e.g., *"We might use React"* is marked Unclear), and **questions** (e.g., *"Can you add payments?"* is marked Unclear).
  - Retains every **unmatched sentence** as Unclear under *Unclassified Statement* rather than dropping it.
  - Flags **vague words** (*modern, simple, attractive, quickly, ASAP, user-friendly, professional, high quality, easy to use*) with an explanation of why each is vague and what to ask.
  - Checks **11 missing details**: pages/screens, features, target users, deadline, budget, content, design, hosting, revisions, testing, and acceptance criteria.
- **9-View Hash-Routed Dashboard**:
  1. **Overview** — real-time counts from the active request, checklist progress bar, session activity log, and empty state before analysis (no fake data).
  2. **New Request** — large text area, live character/word counter, example buttons, Analyse, and Clear All.
  3. **Analysis** — highlighted original request on the left, filterable items on the right, vague-word explanations, inline editing, and relabelling.
  4. **Missing Details** — all 11 essential checks grouped into Missing, Mentioned but Unclear, and Confirmed.
  5. **Project Brief** — editable brief built strictly from Confirmed items (`"To be confirmed"` placeholders elsewhere), Copy, TXT download, and Print/Save PDF via a dedicated print stylesheet.
  6. **Checklist** — tasks from Confirmed items with title, description, owner, and status (*To Do, In Progress, Done, Waiting on Client*), plus add/edit/delete and progress bar.
  7. **Client Questions** — deduplicated questions generated from Unclear items, vague wording, and Missing checks, sorted High / Medium / Low, with edit/add/delete and copy one/all.
  8. **Progress Update** — editable client update generated strictly from real task statuses (only *Done* tasks are described as completed), with Copy.
  9. **Help & Privacy** — guidance, privacy guarantees, and known limitations.
- **Smart Sync & Edit Protection**: Changing a label in Analysis updates Missing Details, Brief, Checklist, Questions, Progress Update, and Overview — without silently overwriting text you edited by hand.
- **Design & Accessibility**: White, navy, and light grey palette with light and dark mode toggle, rounded cards, inline SVG icons, subtle animations (respecting `prefers-reduced-motion`), responsive down to 360px wide, keyboard navigation, and text + icon + colour status badges.

## How to Run

### Option 1: Static server locally
Because BriefReady uses ES modules (`<script type="module">`), serve the folder over HTTP rather than opening `index.html` with `file://`. For example:

```bash
npx --yes serve .
```
or with Python:
```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

### Option 2: Run the Analysis Engine Tests
Requires Node.js 18+ (uses the built-in test runner, zero npm installs):

```bash
node --test tests/analyzer.test.js
```

### Option 3: Deploy on Vercel
BriefReady is a pure static site with **no build step**:
1. Import the `briefready` GitHub repository in Vercel.
2. Leave **Framework Preset** as `Other`, **Build Command** empty, and **Output Directory** as `.`.
3. Click **Deploy**.

## Privacy

- **100% browser-based**: all parsing, analysis, and output generation happen locally inside your browser.
- **In-memory only**: no `localStorage`, `sessionStorage`, or cookies are used for request data.
- **No external services**: no frameworks, external libraries, backend server, database, analytics, login, or AI APIs.
- **Safe rendering**: all user-entered text is rendered via `textContent` and DOM nodes — never `innerHTML`.
- **Unsaved-work guard**: the browser warns before refreshing or closing the tab if you have active work in the session.

## Limitations

- Analysis is deterministic and rule-based (not an AI model). Unusual or complex phrasing may be placed under *Unclassified Statement* as **Unclear** for manual review.
- BriefReady never invents requirements, prices, or timelines; human judgment is still required before sending a brief or quote.
- Refreshing or closing the tab clears all in-memory data by design. Export your brief or copy your questions before leaving.
- Currently designed for reviewing one English client request at a time.

## Tools Used

- **HTML5, CSS3, and Vanilla JavaScript (ES Modules)** — application UI, hash routing, state management, and rule-based engine.
- **Inline SVG** — custom icon set rendered via DOM APIs.
- **Node.js Built-in Test Runner (`node:test`)** — unit tests for the analysis engine.
- **Git & GitHub** — version control and repository hosting.
- **Vercel** — static site deployment with zero build step.
