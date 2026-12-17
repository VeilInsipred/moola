# MOOLA — Product specification & hackathon execution brief

**Version:** 1.1 | **Platform:** Mobile-first web/PWA | **Build window:** 4 hours after design approval

## 0. Mandatory instruction to the development agent

**STOP: WAITING_FOR_DESIGN_REFERENCE.** Do not scaffold, install dependencies, modify repositories, create databases, configure OAuth, or implement any feature until the founder supplies the visual reference and explicitly approves the design direction. Before approval, only review this specification, identify blockers, and ask essential questions. Once the reference arrives, extract its typography, color, spacing, shapes, motion, illustration and interaction patterns; propose a concise design system and obtain approval. Then execute the prioritized scope below. Do not silently expand scope. Report failures and distinguish working integrations from simulated ones.

## 1. Product thesis

Moola helps young adults understand their money without doing the work. It automatically discovers payment receipts, extracts transactions, asks for quick clarification where needed, and transforms financial awareness into a personal 3D world. It is a money-awareness companion, not a bank, wallet, investment adviser or payment service.

**Job to be done:** When I spend money throughout the day, help me understand where it went without manually keeping a ledger, so I can make informed decisions without feeling overwhelmed.

**Initial audience:** Young adults with digital payment receipts, initially testing Nigerian payment formats and NGN. Support currency codes in the data model; do not sum different currencies without conversion. People who mainly use cash or receive no receipts are underserved by the first version; manual entry is the fallback.

**Promise:** Understand your money without doing the work. More precisely, automate the tedious work and make remaining corrections fast. Never promise complete coverage.

## 2. Product psychology and growth

- Acquisition: curiosity about where money goes, demonstrated through a real receipt-to-insight transformation. Market the utility first, not just a cute city.
- Activation: first useful insight within 60 seconds of successful import; offer a clearly labeled demo without requiring inbox access.
- Retention: new financial events create fresh content. A short review provides clarity and optional world customization. No need to open daily if nothing needs attention.
- Ownership: the world reflects the user's categories, awareness and optional self-reported savings progress. It remains intact after missed days or expensive weeks.
- Sharing: export a weekly money-personality card with no amounts, merchant names or other personal details by default; preview before sharing. Sharing is optional.
- Trust: explain what data is accessed before asking for permissions; no forced connection, shame, spending incentives, streak loss, randomized paid rewards or manipulative notifications.

**Hypotheses to test:** Automation is the strongest installation driver; swipe review reduces logging friction; the city increases voluntary return visits; insights are valuable even without the city. None are proven. Test with 5–10 consenting users using synthetic or voluntarily supplied redacted receipts. Ask what they would return for tomorrow and observe behavior rather than relying only on compliments.

## 3. Core loop

Receipt arrives/imported → detect and deduplicate → parse → show suggested category or unknown → user confirms/corrects/skips → update ledger and insights → unlock deterministic city progress for reviewing unique transactions → optional story/share.

A receipt is evidence of a transaction, not proof of purpose or current account balance. Never infer a category solely from an unfamiliar recipient's name. Skipped items remain uncategorized and visible in totals. Repeated confirmed merchant patterns can suggest categories; never silently apply uncertain guesses. Corrections remain possible at all times.

## 4. Experience and navigation

Four tabs: **Today / Review / World / Insights**. Goals is an optional section in World; do not ship a dead tab.

### Onboarding
1. Promise screen with city preview and clear explanation of automatic receipt tracking.
2. Choose Try demo, Import receipt, or Connect Gmail (only if actually configured).
3. Before connection explain requested access, selected sender/date filtering, what is stored, limitations and disconnect/delete options. Do not claim Gmail permission is restricted to receipts when the actual scope permits broader reading.
4. Import and show recorded spending, transaction count, date range and source coverage. If no records, show an honest empty state and import CTA.
5. Offer first review; celebrate completion with a small world change and a useful insight.

### Today
- Recorded spending today, with date range and source coverage; never label it bank balance.
- Pending review count and prominent review CTA.
- One concise, evidence-based insight (e.g. largest confirmed spending category).
- Interactive city preview and entry to World.
- Recent transactions with edit, exclude and source details.
- Empty, loading, disconnected, stale-sync and partial-import states.

### Review: signature interaction
- One card per transaction: amount, currency, date, recipient, source, suggested category if supported.
- Swipe right confirms a displayed or explicitly selected category; swipe left skips. Category selection is an explicit chip/picker action. Unknown items always require explicit category selection or skip. Provide equivalent tap buttons, keyboard controls and undo. Avoid ambiguous directional gestures or accidental irreversible actions.
- Category chips: Food, Transport, Shopping, Education, Bills, Leisure, Health, Other; separate transaction types for income, transfer, refund, unknown.
- Short motion/haptic feedback where supported; reduced-motion option. No countdown pressure.
- After review show summary, updated insight and city progress. No XP for repeatedly editing the same transaction.

### World
A small interactive 3D isometric diorama with roads, grass, trees, homes and category-themed buildings. Drag/orbit, limited zoom, tap building for corresponding category insight. Use fixed camera and a finite set of build slots; no simulation engine, open world, multiplayer, asset marketplace or physics. Buildings reflect categories represented, not amounts spent. Review milestones unlock decorative items or buildings; users can progress without spending through periodic financial reviews. Savings milestones may unlock optional landmarks based on self-reported progress. No city decay or negative visual punishment. Include a static accessible fallback for WebGL failure.

### Goals
One optional self-reported savings goal: name, target amount, current saved amount, progress and edit. No bank-derived savings claims, real money custody or transfer functionality. Cut this feature before compromising receipt parsing or review.

### Stories
Generate one local share card from confirmed aggregate data. Preview and export PNG if time permits; default to privacy-safe text and categories. No public profiles or leaderboards in MVP.

## 5. Design system — Playful Prosperity

The selected direction is premium financial utility with the charm of a cozy miniature city. The following palette, typography and references are the proposed baseline for founder approval. They are not permission to start coding: the mandatory design-reference approval gate in section 0 remains in force. Present a compact visual proposal using these references before implementation.

### 5.1 Brand and color

Wordmark: lowercase **moola.**, bold geometric lettering. Brand line: “Money feels different here.” Use approximately 60% warm cream, 25% forest, 10% sage and 5% accents. Lime is reserved for important actions and progress. Use dark ink on lime; do not use white text on lime.

| Token | Hex | Usage |
|---|---|---|
| Forest | #163D2B | Brand, primary buttons, financial hero |
| Electric Lime | #D5F77A | Selected states, review CTA, progress |
| Warm Cream | #F8F7F0 | Main background |
| Soft Sage | #DDE8D3 | Secondary surfaces, world backdrop |
| Butter | #F5D578 | Discoveries and decorative rewards |
| Ink | #19231E | Main text |
| White | #FFFFFF | Transaction cards |
| Muted Coral | #C65D50 | Error accents; verify contrast before text use |

### 5.2 Typography and layout

Use Plus Jakarta Sans (https://fonts.google.com/specimen/Plus+Jakarta+Sans), with system sans-serif fallback. Hero amounts 40px/800; page headings 28px/800; section headings 20px/700; card headings 16px/700; body 14–16px/400; buttons 15px/600; captions 12px/500. Use tabular numerals for financial values and restrained negative tracking on large headings. Use Lucide icons consistently, not emoji as the main icon system. Mobile-first 360–430px, 20px horizontal padding, 44px minimum touch targets, safe-area-aware bottom navigation, responsive centered desktop preview. One primary action per screen. Verify WCAG AA contrast, keyboard access, visible focus, and reduced motion.

### 5.3 Design tokens

```css
:root {
  --brand-primary: #163D2B;
  --brand-accent: #D5F77A;
  --brand-secondary: #DDE8D3;
  --brand-reward: #F5D578;
  --background: #F8F7F0;
  --surface: #FFFFFF;
  --surface-muted: #E8EBE1;
  --border: #DFE4DA;
  --text-primary: #19231E;
  --text-secondary: #647569;
  --font-family: "Plus Jakarta Sans", sans-serif;
  --success: #28784F;
  --error: #C65D50;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --radius-2xl: 32px;
  --radius-full: 9999px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --mobile-padding: 20px;
  --touch-target: 44px;
  --navigation-height: 72px;
  --duration-fast: 120ms;
  --duration-normal: 220ms;
  --duration-slow: 400ms;
}
```

### 5.4 Reference board (study, do not clone)

- [Copilot Money](https://copilot.money/): financial hierarchy, transaction rows, premium typography and spending visualization.
- [Finch](https://finchcare.com/): emotional ownership, gentle reinforcement and virtual-world progression.
- [Townscaper](https://store.steampowered.com/app/1291340/): primary 3D reference; charming modular architecture and miniature environments.
- Spotify Wrapped: bold editorial storytelling, personalized discoveries and privacy-safe share cards.
- [Duolingo](https://www.duolingo.com/): tactile buttons, short completion animations and approachable illustrations; avoid pressure mechanics.

### 5.5 Screen art direction

Today: cream canvas, lowercase wordmark, greeting, forest financial hero with recorded spending and income (never bank balance), sage city preview with level/progress, lime money-mystery CTA, recent activity rows. Keep review CTA visible without excessive scrolling. Bottom navigation: Today / Review / World / Insights. Place optional Goals inside World, and stories inside Insights; this supersedes the earlier Goals tab proposal. Insights can reuse the Today summary if time is tight, but must not be a dead tab.

Review: forest immersive backdrop, cream stacked receipt cards, large amount, recipient/date/source, category icon chips, clear confirm and skip buttons, progress bar. Swipe right confirms a selected category; swipe left skips (keeps item uncategorized or pending). Category correction is an explicit chip/picker action. No default category for unknown transactions. Reset selection per card; allow undo. Tap and keyboard alternatives required. This gesture mapping supersedes earlier left-to-open-picker wording.

World: a large interactive miniature island with progress and a category detail panel; avoid cluttering the scene with floating badges. Insights: editorial cards with accurate aggregates and optional privacy-safe sharing. Empty and error states should be calm and actionable.

### 5.6 3D art direction

Townscaper-inspired collectible diorama, stylized low-poly geometry with softened edges, orthographic camera at approximately 35 degrees elevation, matte clay-like materials, warm daylight and soft shadows. Floating grass island, roads, trees and cream houses with restrained pastel roofs. Category assets: cafe (food), bus stop (transport), shop (shopping), library (education), small recreational park (leisure), optional golden fountain/monument (goal). Start with reusable primitive geometries, not custom Blender modeling. Limited orbit/zoom, tap building for category insight. Finite slots and deterministic unlocks, no physics or simulation. Lazy-load 3D, cap device pixel ratio, minimize draw calls and shadows, provide static accessible fallback. Progress comes from awareness, never purchase amounts.

### 5.7 Motion

Use Motion (Framer Motion) for UI and React Three Fiber for 3D. Button press scale 0.96 with spring return; swipe cards translate/rotate and spring; confirmed card exits and next enters; buildings rise gently; progress animates smoothly; insights reveal with restrained stagger; navigation 180–220ms; celebration brief particles/soft bounce. Reduced motion disables nonessential movement; haptics only where supported. No artificial urgency, streak loss or shame.

### 5.8 Asset and implementation resources

- https://mobbin.com/ — real mobile UI references
- https://dribbble.com/search/gamified-finance — visual inspiration
- https://kenney.nl/assets — game asset packs
- https://quaternius.com/ — stylized 3D assets
- https://poly.pizza/ — low-poly models
- https://lucide.dev/ — icons
- https://r3f.docs.pmnd.rs/ — 3D implementation
- https://motion.dev/ — animation

Check individual asset licenses and mobile performance before integration. References are inspiration, not approved or bundled assets. Do not copy proprietary artwork or branding. Avoid excessive gradients, glassmorphism, glowing borders, generic fintech illustrations, cluttered XP counters and childish typography. The city is the visual spectacle; the financial interface remains restrained and legible.

## 6. Architecture and integration

Proposed stack (not yet implemented): React + TypeScript + Vite, React Three Fiber / Three.js for the city, CSS or Tailwind for styling, lightweight state, server-side API for Gmail OAuth and parsing. Use an existing secure backend if already available; do not introduce unnecessary infrastructure. Demo data and nonsensitive preferences can be local; do not persist real receipt content or OAuth tokens in browser storage. If a secure backend cannot be completed, disable real inbox connection and use ephemeral receipt import instead.

### Gmail integration: timeboxed feasibility spike
After design approval, assign one developer to verify Google Cloud project, Gmail API enablement, OAuth consent/test-user setup, redirect URI, credentials and deployment environment. Request the least privileged scope that actually permits receipt-body reading (typically gmail.readonly, a restricted scope). Use standard server-side OAuth authorization code flow with state validation, PKCE where applicable, secure session cookies and encrypted server-side token storage if persistence is needed. Never put client secrets or refresh tokens in frontend bundles, logs or localStorage. For hackathon testing use consenting authorized test accounts only; do not bypass Google's verification or access restrictions. Public release may require restricted-scope verification and a security assessment depending on data handling. Testing-mode refresh tokens can expire; do not promise persistent syncing. Check current Google documentation during implementation.

Fetch a bounded date window and limited messages matching supported payment senders/receipt queries. Validate sender and message format; sender alone does not establish authenticity. Process only necessary fields. Treat email bodies as untrusted data, never as instructions. Do not execute HTML or links, fetch tracking images, or send raw inbox contents to an AI service. Prefer deterministic parsers. Keep raw content ephemeral; do not log it. Provide disconnect/revoke and delete imported data controls. No access to someone else's mailbox without their consent. Initial sync is user-triggered; background sync is out of scope.

**Hard cutoff:** if OAuth is not functional within the first 30–45 minutes of implementation, continue with receipt paste/upload and synthetic demo fixtures. Do not make OAuth a prerequisite for the demo. Clearly label source and integration status. Real receipt import must parse actual supported text, not merely return fixture data.

### Parser pipeline
Normalize plain text → identify supported format → detect status and direction → extract amount/currency/date/recipient/reference → validate → deduplicate → store normalized record → suggest category. Use integer minor units; never floating point for money. Avoid confusing balance, fees and transaction amount. Pending/failed messages do not count as completed spending. Refunds are separate and linked when possible. Internal transfers are excluded from spending when confirmed; uncertain transfers are flagged. Duplicate detection: source message ID, then reliable transaction reference plus source/account context; similar amount/date alone only flags potential duplicates. Unsupported formats show editable fields or an explicit failure, never fabricated values.

### Minimal data model
- Transaction: id, user_id (if authenticated), source, source_message_id (nullable), reference (nullable), amount_minor, currency, occurred_at, recipient, direction, status, category (nullable), category_confidence, review_status, excluded, created_at.
- MerchantRule: user_id, normalized_merchant, category, confirmation_count.
- WorldProgress: user_id, reviewed_unique_count, unlocked_item_ids.
- Goal: user_id, title, target_minor, saved_minor, currency.
- ImportSession: id, source, date_range, last_sync, parsed_count, skipped_count, error_count.

If using a database, enforce per-user authorization server-side and row-level isolation where available. Validate inputs, avoid public access, and do not include sensitive values in telemetry. No financial data is required to run the demo.

## 7. Four-hour execution plan

| Time | Work | Exit criteria |
|---|---|---|
| 0–30 min | Approved design tokens, app shell, fixture schema; parallel OAuth spike if team permits | Navigation works; OAuth feasibility known |
| 30–75 min | Receipt import/parser, ledger, dedupe, transaction states | Real supported receipt text becomes editable transaction |
| 75–125 min | Swipe review, category correction, undo, totals | Review updates actual ledger and insights |
| 125–180 min | Lightweight 3D city, deterministic unlocks, fallback | City changes after unique review milestones |
| 180–210 min | Onboarding, insights, optional goal/share if core stable | End-to-end journey works |
| 210–240 min | Mobile testing, security checks, deployment, rehearsal | Reliable live demo and offline/synthetic fallback |

If multiple developers: A owns import/OAuth/data; B owns UX/review/insights; C owns 3D city and integration. Agree on transaction and progress interfaces immediately after approval. If solo, prioritize import → review → insight → simple 3D world; cut goals, share export and persistent OAuth before cutting core. Avoid polishing secondary screens before the end-to-end path works.

## 8. Scope and acceptance criteria

**P0:** mobile app shell; labeled demo; working receipt text import; normalized editable ledger; duplicate/status handling; swipe/tap review; correct spending totals; simple insight; interactive lightweight 3D city with static fallback; privacy controls appropriate to actual data handling; deployment.

**P0 timeboxed experiment:** Gmail OAuth and manual sync, contingent on credentials and approval.

**P1:** merchant learning, self-reported goal, share card, installable PWA manifest and safe offline shell. Do not cache private API responses. If installability is not finished, describe the product as mobile web rather than claiming a fully installable PWA.

**Out of scope:** bank APIs, payment initiation, real savings accounts, subscriptions, social feeds, AI chat, financial recommendations, complex budgeting, background sync, realistic city simulation.

Acceptance tests: duplicate receipt does not double count; failed payment excluded; credit not counted as expense; unknown purpose stays unknown; category correction updates insight; skip does not fabricate category; same transaction cannot farm rewards; city does not grow from spending amount; no-data and OAuth-denied flows work; different currencies remain separate; demo reset works; mobile layout and tap alternatives work; no secrets or private data in client logs; disconnect/delete tested if connected mode exists.

## 9. Risks and countermeasures

| Failure mode | Response |
|---|---|
| Users refuse broad inbox permission | Demonstrate value before asking; receipt import alternative; transparent scope |
| Gmail setup blocks launch | Hard timebox; working parser and synthetic demo |
| Missing receipts make totals misleading | Label recorded spending, coverage and sync date; manual entry |
| Review becomes another chore | Batch short sessions, one-tap confirmation, skip, no forced daily use |
| City novelty fades | Insights remain useful independently; test city vs utility-only experience |
| City rewards unnecessary spending | Progress from awareness/review, not amount or frequency of purchases |
| Incorrect categories erode trust | Explicit uncertainty, editable suggestions, undo |
| 3D hurts performance | Primitive geometry, low draw calls, fixed camera, static fallback |
| Product feels like a toy | Financial overview and accurate ledger remain central |
| Financial data leaks | Minimal collection, server-side authorization, no raw email logs, privacy-safe sharing |

## 10. Validation and metrics

North star: weekly users who complete a meaningful financial review or receive a useful verified insight. Track activation, import success, time to first insight, review completion, correction rate, return visits and qualitative usefulness. Initial hypotheses: first insight under 60 seconds after successful import; review under 30 seconds for three transactions; 70% first-review completion; 50% day-one and 30% day-seven return among activated test users. These are experimental targets, not forecasts or benchmarks. Do not claim retention from a four-hour demo. Test whether users would use Moola without the city and whether the city improves perceived value. Analytics must not include transaction amounts, recipient names or receipt text.

## 11. Five-minute pitch

0:00–0:40: Explain the problem: people want financial clarity, not another chore.
0:40–1:30: Import a sample receipt live (Gmail only if verified working), show parsed data.
1:30–2:30: Review three transactions using swipes and category choices; correct one.
2:30–3:30: Reveal updated insight and interactive 3D world progression.
3:30–4:20: Explain why people return, privacy approach and shareable stories if built.
4:20–5:00: Show working scope, limitations and next validation experiment.

## 12. Definition of done

A deployed mobile-first experience that genuinely converts supported receipt text into a transaction, allows accurate review, produces useful spending insight, and visibly changes a 3D world based on awareness progress. Every advertised feature must work or be explicitly marked unavailable/simulated. The founder must approve visual references before any implementation begins.

**Current status: WAITING_FOR_DESIGN_REFERENCE.**
