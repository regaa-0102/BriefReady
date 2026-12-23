# BriefReady – Project Brief Review

**Clarity Before Commitment.**

BriefReady is a zero-dependency, browser-based dashboard that helps freelancers, student teams, and small agencies review short or unclear client requests before committing to work.

## The Problem

Client requests often arrive as a single vague message — for example, *"Build a modern website quickly"* or *"Can you make a simple app ASAP? We will provide the content."* Starting work before clarifying scope, exclusions, deadlines, ownership, and acceptance criteria leads to missed expectations, scope creep, and awkward handoffs.

## Features

- **Rule-Based Analysis Engine** (`js/engine/`):
  - Extracts project type, features, deliverables, technologies, dates and deadlines, budget, responsibilities, constraints, and acceptance criteria.
  - Supports Indian rupee budget formats (`₹5,000`, `₹1,50,000`, `Rs. 5000`, `INR 5000`, `50k rupees`, `"1.5 lakh"`, `"2 crore"` in budget context) as well as `$`, `£`, and `€`, displaying amounts verbatim without currency conversion. Budgets without a written currency (e.g., `"Budget is 5000"`) are marked **Unclear** and ask whether they are in rupees.
  - Ignores periods, project-type words, and technology words inside URLs, domains, and emails.
  - Labels each item as **Confirmed**, **Unclear**, or **Excluded** (with exact phrase evidence and character offsets from the original request).
  - Handles **negation** (e.g., *"No payment gateway needed"*, *"no mobile app"*, *"without wireframes"* are recorded as exclusions, never features), **uncertainty** (e.g., *"We might use React"* is marked Unclear), and **questions** (e.g., *"Can you add payments?"* is marked Unclear).
  - Detects **contradictions** (conflicting scope like `"no login needed"` vs `"users can sign in"`, or differing budgets/deadlines), quotes both statements, and adds a High-priority client question without choosing a winner.
  - Retains every **unrecognised sentence** as Unclear under *Unclassified Statement*, with inline **Category** and **Label** selectors to classify it by hand.
  - Flags **vague words** (*modern, simple, attractive, quickly, ASAP, user-friendly, professional, high quality, easy to use*) with an explanation of why each is vague and what to ask.
  - Checks **11 missing details**: pages/screens, features, target users, deadline, budget, content, design, hosting, revisions, testing, and acceptance criteria.
- **Role-Based Demo Mode (`demo-mode`)**:
  - Landing screen with **Client Login** (`#/client-login`) and **Freelancer Login** (`#/freelancer-login`) plus role-guarded routes and navigation menus.
  - **Common Request Pool**: preloaded sample requests marked `Demo data` plus client-submitted requests wait in a shared pool. Accepting a request removes it from the pool and maps it exclusively to that client and freelancer; other freelancers and clients cannot see it.
  - **Freelancer Tools**: Overview with **Clarity Score** (`X of 12 important decisions settled` with progress bar), **Download full report**, Analysis (clickable/keyboard-accessible highlights, contradictions, manual category/label editing), Missing Details, editable Project Brief (**Send Brief for Confirmation** with automatic re-confirmation notice if edited later), Checklist, Client Questions (top 5 + **Show more**, per-question **Send to client** / **Send all**, `Not sent` / `Sent` / `Answered` badges), and Progress Update (**Send Update to Client**).
  - **Client Tools**: Submit requests to the pool, answer **Questions from freelancer** (with unread count, context-aware reply evaluation e.g. `"5"` -> `"5 pages"`, `"Client reply"` evidence, and **Undo**), view read-only Project Brief with **Confirm** / **Request changes** (comment required), and read **Progress Updates** (clients cannot edit labels or the checklist).
- **Smart Sync & Edit Protection**: Changing a label, category, or client reply updates Missing Details, Clarity Score, Brief, Checklist, Questions, Progress Update, and Overview — without overwriting text you edited by hand.
- **Design & Accessibility**: White, navy, and light grey palette with light/dark mode toggle, rounded cards, inline SVG icons, `inert` focus trapping in modals and the mobile drawer, keyboard-accessible request highlights, responsive layout down to 360px wide, and text + icon + colour status badges.

## Demo Accounts (Single-Tab Simulation)

- **Client accounts:** `client_1@brief.test` to `client_9@brief.test` (at `#/client-login`)
- **Freelancer accounts:** `freelancer_1@brief.test` to `freelancer_3@brief.test` (at `#/freelancer-login`)
- **Simulation notice:** Both login pages are clearly labelled **"Demo simulation, not a real login"**. No passwords are used and no real emails are sent.
- **Switching users:** Signing out or clicking **Switch user** returns to the landing screen while keeping all in-memory requests, pool assignments, replies, brief confirmations, and updates intact within the same tab.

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

### Option 2: Run All Tests
Requires Node.js 18+ (uses the built-in `node:test` runner, zero npm or external dev dependencies):

```bash
node --test
```

### Option 3: Deploy on Vercel
BriefReady is a pure static site with **no build step**:
1. Import the `briefready` GitHub repository in Vercel.
2. Leave **Framework Preset** as `Other`, **Build Command** empty, and **Output Directory** as `.`.
3. Click **Deploy**.

## Privacy & Data Lifecycle

- **100% browser-based**: all parsing, analysis, and demo role routing happen locally inside your browser.
- **In-memory only**: no `localStorage`, `sessionStorage`, or cookies are used for request data.
- **Single-tab simulation**: there is no backend, database, external API, login service, analytics, or AI service.
- **Data lost on refresh**: refreshing or closing the tab clears all in-memory data by design. Use **Download full report** or export your brief before leaving.
- **Safe rendering**: all user-entered text is rendered via `textContent` and DOM nodes — never `innerHTML`.
- **Unsaved-work guard**: the browser warns before refreshing or closing the tab when active work is in the session.

## Known Limitations

- **English only**: designed for reviewing English-language client requests.
- **Rule-based, not AI**: extraction is deterministic and pattern-based; unusual phrasing is placed under *Unclassified Statement* as **Unclear** for manual review.
- **Single-tab simulation**: switching between client and freelancer accounts works inside one browser tab only; separate tabs or devices do not share state.
- **Data cleared on refresh**: no data persists across a page reload or closed tab.
- **Human review required**: BriefReady never suggests prices, budgets, or timelines; human judgment is required before confirming scope or quoting.

## Tools Used

- **HTML5, CSS3, and Vanilla JavaScript (ES Modules)** — application UI, hash routing, role-based views, state management, and rule-based engine.
- **Inline SVG** — custom icon set rendered via DOM APIs.
- **Node.js Built-in Test Runner (`node:test`)** — unit and workflow tests (`tests/analyzer.test.js`, `tests/store.test.js`, `tests/demo.test.js`) with zero external test libraries.
- **Git & GitHub** — version control and repository hosting.
- **Vercel** — static site deployment with zero build step.
