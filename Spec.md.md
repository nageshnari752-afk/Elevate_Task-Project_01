# SkillBid — Freelance Bidding Platform

**Software Requirements and Implementation Specification**  
**Project:** 5. Freelance Bidding Platform (Mini Fiverr Clone)  
**Context:** Elevate Labs — Web Development Internship  
**Target:** Functional full-stack MVP in two weeks  
**Technology:** MERN (MongoDB, Express.js, React, Node.js)  
**Specification version:** 1.0

> SkillBid is a proposed working name. It is a job-posting and bidding marketplace inspired by freelance platforms, not a copy of their branding or proprietary designs.

## 1. Instructions for the Antigravity coding agent

Act as a senior full-stack developer, UI/UX designer, database architect, security engineer and QA engineer. Build a complete, working application from this specification in the current workspace.

- Inspect the existing repository before changing files. If it is empty, initialize the structure below. If code already exists, preserve working features and integrate changes rather than blindly replacing them.
- Treat this document as the source of truth. Implement all MUST requirements before optional features. Do not change the MERN stack without explicit approval.
- Use modular, readable JavaScript with consistent ES modules, descriptive names and minimal necessary dependencies. Choose mutually compatible maintained dependency versions and commit lockfiles. Document the Node.js version used.
- Create `implementation-plan.md` and `task.md` with milestones, dependencies, acceptance criteria and checkboxes. Update them as work is verified.
- Implement in vertical slices: authentication, job posting, bidding, contracts, tracking, messaging, then optional payments. Connect each frontend feature to the real backend and MongoDB.
- Do not use hardcoded dashboard metrics, fake authentication, localStorage as the database, placeholder buttons, or simulated API responses in the final core application. Seed data is allowed for demonstrations and must use the real database.
- Run lint, unit/integration tests and a production frontend build. Start the application and use browser-based testing if available. Verify both roles, error states, mobile layout and persistence after refresh. Fix discovered failures and rerun affected checks.
- Do not claim a test passed unless it was executed. Record missing credentials, unavailable services and unverified functionality in the final walkthrough.
- Never commit secrets, run destructive database commands against existing data, deploy publicly or enable live payments without explicit user permission.
- Complete the core application without requiring any paid API or third-party service other than a MongoDB instance. Keep Stripe optional behind a feature flag.
- At handoff, provide a concise `README.md`, setup commands for Windows and other platforms, sample accounts, test results, screenshots if available, and a short explanation of the main workflows for an internship interview.

## 2. Project overview

### 2.1 Objective

Build a service-based freelance job bidding website where clients publish projects, freelancers discover jobs and submit bids, and both parties manage contracts and communicate until work is completed and approved.

### 2.2 Problem statement

Clients need a structured way to find freelancers and compare proposals. Freelancers need a central place to discover opportunities, submit proposals, communicate and track work. Unstructured communication makes hiring decisions, agreed terms and project progress difficult to monitor.

### 2.3 Scope and priorities

| ID | Feature | Priority |
|---|---|---|
| F01 | Registration, login, logout and role-based authorization | MUST |
| F02 | Client and freelancer profiles | MUST |
| F03 | Job creation, editing, browsing, search and filters | MUST |
| F04 | Bid submission, editing, withdrawal and selection | MUST |
| F05 | Contract generation and freelancer acceptance | MUST |
| F06 | Contract-specific private messaging with persistence | MUST |
| F07 | Work progress tracking and submission | MUST |
| F08 | Client approval and revision requests | MUST |
| F09 | Role-specific dashboards and in-app notifications | MUST |
| F10 | Responsive, accessible UI and meaningful error handling | MUST |
| F11 | Stripe sandbox/test payments | OPTIONAL |
| F12 | Ratings, reviews, admin moderation, portfolio images | OPTIONAL / after core |
| F13 | AI recommendations, hourly billing, escrow, payouts, video calls | OUT OF SCOPE |

The MVP is a fixed-price, project-based marketplace. There is no separate gig catalogue, real money movement, identity verification or production dispute resolution. Two roles are sufficient; do not add a mandatory admin portal.

### 2.4 Actors and permissions

| Action | Guest | Client | Freelancer |
|---|---|---|---|
| Browse public open jobs | Yes | Yes | Yes |
| Register or log in | Yes | — | — |
| Edit own profile | No | Yes | Yes |
| Create and manage own jobs | No | Yes | No |
| Submit or withdraw own bids | No | No | Yes |
| View all proposals for a job | No | Own jobs | No |
| View own proposals | No | — | Yes |
| Select/reject a bid | No | Own jobs | No |
| Accept/decline contract offer | No | No | Assigned only |
| Send private contract messages | No | Participant | Participant |
| Update progress / submit work | No | No | Assigned only |
| Approve work / request revision | No | Assigned only | No |
| Initiate optional test payment | No | Assigned only | No |

Roles are chosen at registration and immutable through ordinary profile updates. Enforce permissions on every server endpoint, not only in the frontend.

## 3. Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, Tailwind CSS |
| Routing | React Router |
| API client / state | Axios or Fetch, TanStack Query for server state, React Context for auth |
| UI icons | Lucide React |
| Backend | Node.js, Express.js, REST API |
| Database | MongoDB, Mongoose ODM |
| Authentication | JWT in HttpOnly cookie; bcrypt password hashing |
| Validation | Zod or express-validator (choose one consistent server strategy) |
| Messaging | REST persistence and Socket.IO for live delivery; polling fallback |
| Optional payments | Stripe Checkout in test/sandbox mode only |
| Testing | Vitest, React Testing Library, Supertest, Playwright (or equivalent browser tests) |
| Quality | ESLint, Prettier, Git |

Use MongoDB Atlas or a local MongoDB replica set. A replica set (including a single-node development replica set) is required for transactional bid/contract state changes. Document both setup options; never silently replace transactions with unsafe independent writes.

## 4. System architecture

```mermaid
flowchart LR
    C[Client browser] --> UI[React frontend]
    F[Freelancer browser] --> UI
    UI -->|HTTPS / REST| API[Express API]
    UI <-->|Authenticated Socket.IO| API
    API --> AUTH[Authentication and authorization]
    API --> S[Job, bid, contract, message services]
    S --> DB[(MongoDB)]
    API -->|Optional test checkout| ST[Stripe test environment]
    ST -->|Signed webhook| API
```

Use a modular monolith: React is the presentation layer; Express controllers handle HTTP, services enforce domain rules, Mongoose models manage persistence. MongoDB is the source of truth. Real-time events notify clients of committed data; they do not replace database writes.

## 5. Functional requirements

### 5.1 Authentication and profiles

- Register with name, email, password and role (`client` or `freelancer`). Normalize email and enforce a unique index. Require a password of at least 10 characters and no more than 72 UTF-8 bytes (bcrypt limit). Validate inputs on server and client.
- Login with email/password. Return a safe user object and set an HttpOnly, SameSite=Lax cookie; use Secure in production. JWT has a finite lifetime (e.g., 8 hours), issuer/audience validation and an explicit algorithm allowlist. Logout clears the cookie; for revocation, maintain a server-side session record with a hashed session identifier and expiry, and check it for protected requests.
- Provide session restoration (`GET /auth/me`), expired-session handling, protected routes and role-based redirection. Do not expose JWT or password hashes in JSON or store tokens in localStorage.
- Both roles can edit display name, bio, location and profile information. Freelancers can add skills, experience, portfolio links and a display-only hourly rate. The actual contract remains fixed-price.
- Password reset, email verification and social sign-in are future enhancements; do not show dead links for them.

### 5.2 Project posting and job discovery

Clients can create a project with title, description, category, required skills, minimum/maximum budget (INR), expected duration in days and experience level. Validate positive amounts, budget ordering and bounded lengths. Store amounts as integer paise; never use floating-point rupee amounts for money arithmetic.

Suggested categories: Web Development, UI/UX Design, Mobile Development, Data Science, AI & ML, Content Writing, Digital Marketing and Other.

- New jobs are `OPEN`. A client sees their own jobs, bid counts and status. Public users see only open jobs, public client name and non-sensitive details.
- Search by title, description and skills. Filter by category, budget overlap and experience; sort by newest or budget; paginate (default 12, max 50).
- Clients may edit or cancel only their own open jobs. Once any active bid exists, prevent material edits to budget, duration, scope or skills; allow cancellation with confirmation, atomically reject remaining bids and notify bidders. No hard deletion of jobs with activity.
- Job detail page shows the budget, expected duration, requirements and safe client information. Only eligible freelancers see the bid form; clients see proposal management for their own jobs.

### 5.3 Bidding system

A freelancer submits a proposal with cover letter, proposed fixed price and estimated delivery days. Bid price must be positive; if outside the posted budget range, show a warning and allow submission, since negotiation is part of bidding. The client sees the actual proposed price.

- Enforce one bid per freelancer per job through a unique compound index. A withdrawn or rejected bid is terminal for that job. Freelancers can edit or withdraw a `PENDING` bid while the job is `OPEN`.
- Clients can compare bids by price, delivery time, proposal text and freelancer profile. They can reject individual bids or select one pending bid.
- Selection is atomic: check job ownership, `OPEN` status and pending bid; reserve job as `OFFERED`, set selected bid to `OFFERED`, and create a contract offer. Other pending bids remain pending while the offer is outstanding. Notify the selected freelancer.
- Reject/withdraw/edit operations are prohibited while a job is reserved. This avoids changing terms during acceptance.
- The freelancer may accept or decline the contract. Acceptance atomically activates the contract, marks the chosen bid `ACCEPTED`, rejects other pending bids and sets the job `IN_PROGRESS`. Decline marks the contract `DECLINED`, chosen bid `REJECTED`, and job `OPEN` again. Client can revoke an unaccepted offer with the same reopening behavior but contract status `CANCELLED`. Keep declined/revoked contract history.
- Duplicate selections or concurrent requests must not create multiple active offers or contracts for the same job. Use transactions, conditional status updates and a partial unique index as described in section 8.

### 5.4 Contract management

- A contract snapshots project title, agreed scope, bid price, delivery days, client, freelancer and selected bid. Terms cannot be silently changed after the offer.
- Client selection constitutes client approval of the proposed terms; freelancer acceptance is required to begin work. Record both decision timestamps.
- On acceptance, set `startedAt` and `dueAt = startedAt + deliveryDays` in UTC. Display localized dates to users. Do not auto-complete overdue projects; show an overdue indicator.
- Both parties can view their contract details and status history. Only assigned participants can access the contract, its messages or submissions.
- Active contract cancellation/disputes are excluded from this MVP. Do not present a cancellation button after acceptance; document this limitation.

### 5.5 Project tracking and delivery approval

- Freelancer updates progress from 0 to 99 with a short status note when contract is `ACTIVE` or `REVISION_REQUESTED`. Progress must not decrease except when a revision is explicitly requested. Store history and update timestamps.
- Freelancer submits work using a mandatory delivery note and optional validated HTTP(S) delivery/portfolio URL. Use text and links in the MVP to avoid insecure file handling; file uploads are optional later.
- Submission creates an immutable delivery entry, sets contract `SUBMITTED`, progress 100 (work submitted, not approved) and job `UNDER_REVIEW`. Notify client.
- Client can approve the latest submitted work or request a revision with a required reason. Revision changes contract to `REVISION_REQUESTED`, job to `IN_PROGRESS`, resets progress to 99, and records feedback. Freelancer can submit a new delivery entry. Preserve previous submissions.
- Approval atomically marks contract and job `COMPLETED`, sets `completedAt` and preserves the accepted bid. Completion is distinct from any optional payment state.
- No edits to work or additional approval transitions after completion. Duplicate submissions or approval attempts should be rejected with a clear conflict response; no duplicate history events.

### 5.6 Messaging and notifications

- Each contract has a private conversation between its client and freelancer. Allow messaging once a contract is `OFFERED`, and while active, submitted or under revision; declined, cancelled and completed conversations remain readable but read-only.
- Persist messages in MongoDB before emitting real-time events. Each message includes contract ID, sender ID, text and timestamp. Derive sender and recipient from authenticated session and contract; never trust sender IDs from the browser.
- Provide paginated history, timestamps, empty states and a composer. Limit message text to 2,000 characters. Escape text, disallow raw HTML, and do not support attachments in MVP.
- Authenticate socket connections using the session cookie and validate allowed origins. Check session and contract membership when joining rooms, remove/deny unauthorized sessions, and do not trust arbitrary client room IDs. Use REST for writes and Socket.IO for server notifications; re-fetch on reconnect and deduplicate by message ID. If sockets are unavailable, polling every 10 seconds must still deliver new messages.
- Show persistent in-app notifications for new bids, offers, acceptance/decline/revocation, cancellations, delivery submissions, revisions, approvals and new messages. Only recipients can read/mark their notifications. Notifications must link to authorized pages.

### 5.7 Optional Stripe test payment

Implement only after F01–F10 pass. `PAYMENTS_MODE=disabled` is the default. When disabled, hide payment actions and display a clear demo/no-payment note on completed contracts.

- After client approval, allow the assigned client to pay the agreed fixed amount using hosted Stripe Checkout in test mode. Payment is separate from job completion. Use INR and amount in paise from the accepted contract on the server. Do not accept amount or currency from the browser.
- Keep one payment record per contract, with `UNPAID`, `PENDING`, `PAID` or `FAILED` status and Stripe session reference. Use conditional updates and Stripe idempotency keys to prevent duplicate checkout sessions; reuse an open session where appropriate and permit retries only after checking prior session state. Do not mark paid on redirect alone.
- Verify webhook signature using the raw request body and webhook secret; handle verified completion/payment-success events, confirm paid status, amount, currency, contract and session identity, and deduplicate event IDs. Apply monotonically valid payment updates; stale failure events cannot overwrite `PAID`.
- Use only sandbox/test credentials and verify events are not live. Never store card details. Do not collect real payments or claim escrow, payouts to freelancers, marketplace settlement or production payment compliance.
- Document local webhook testing and missing-key behavior; use the official Stripe test instructions for test data. Core features must work without Stripe keys.

## 6. UI/UX design requirements

### 6.1 Visual direction

Create a modern, original freelance marketplace with polished SaaS-style dashboards. Prioritize clarity and usability rather than copying Fiverr or Upwork.

| Token | Proposed value |
|---|---|
| Brand name | SkillBid |
| Primary | Indigo `#4F46E5` |
| Primary hover | `#4338CA` |
| Accent / success | Emerald `#047857` |
| Page background | `#F8FAFC` |
| Surface | `#FFFFFF` |
| Main text | `#0F172A` |
| Secondary text | `#475569` |
| Border | `#E2E8F0` |
| Font | Inter or system sans-serif fallback |
| Radius | 10–16px for cards, 8px for inputs |

Use consistent spacing, clear typography, restrained shadows, visible focus indicators, accessible status labels and subtle transitions. Respect reduced-motion settings. Prefer local assets, CSS illustrations and initials-based avatars; avoid dependencies on unstable external image URLs. Test contrast to WCAG AA targets. Do not use color alone to convey status.

### 6.2 Page and route map

| Route | Access | Content |
|---|---|---|
| `/` | Public | Navbar, hero, search, categories, real open job previews, how it works, CTA, footer |
| `/jobs` | Public | Search, filters, sorting, paginated job cards |
| `/jobs/:id` | Public/owner as allowed | Job details, bid CTA, owner proposal list, non-open visibility rules |
| `/login`, `/register` | Guest | Accessible auth forms, role selector during registration |
| `/dashboard` | Authenticated | Redirect to correct role dashboard |
| `/client/dashboard` | Client | Own jobs, pending bids, active and completed contracts, notifications |
| `/client/jobs/new` | Client | Project posting form and preview |
| `/client/jobs/:id/edit` | Owner | Edit allowed project fields |
| `/client/jobs/:id/bids` | Owner | Compare bids, reject or select, confirmation dialogs |
| `/freelancer/dashboard` | Freelancer | Own bids, contract status, progress, notifications |
| `/freelancer/bids` | Freelancer | Submitted bids and status filters |
| `/contracts` | Authenticated | Own offers, active and historical contracts |
| `/contracts/:id` | Participant | Terms, accept/decline/revoke actions as permitted, timeline, progress, deliveries |
| `/messages` | Authenticated | Own contract conversation list and selected conversation |
| `/messages/:contractId` | Participant | Chat history and composer |
| `/notifications` | Authenticated | Notification inbox |
| `/profile` | Authenticated | Edit own profile |
| `/freelancers/:id` | Public | Safe freelancer profile (no private email) |
| `*` | All | Friendly 404 page |

### 6.3 Homepage and dashboards

Homepage headline: “Find the right talent. Build something great.” Primary actions: Post a Project and Find Work. Guests are sent to the appropriate registration role; signed-in users receive permitted actions. Job previews must come from the live API. No invented reviews, platform metrics or client logos.

Client dashboard: responsive sidebar/header, real KPI cards for open jobs, pending bids, active contracts and completed jobs; recent proposals and a clear Post a Project action. Freelancer dashboard: own bid counts, active contracts, completed work, and Find Work action. Show earned amounts only if based on verified test payment records and label them as test values; otherwise show agreed/completed contract values distinctly.

Job cards should include category, title, short description, skill chips, budget range, duration, posted date and bid count. Use clear status badges and consistent rupee formatting (`Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` after converting paise to rupees).

All screens must handle loading, empty, validation error, permission error and server/network error states. Use accessible forms, native labels, keyboard navigation, responsive tables/cards and confirmation for consequential actions. Test at 360px, 768px and 1440px widths. Avoid horizontal overflow.

## 7. Business workflow and state machines

```mermaid
flowchart TD
    A[Client registers and posts job] --> B[Job OPEN]
    B --> C[Freelancers browse and submit bids]
    C --> D[Client compares and selects bid]
    D --> E[Contract OFFERED]
    E --> F{Freelancer accepts?}
    F -->|Declines| B
    F -->|Accepts| G[Contract ACTIVE / Job IN_PROGRESS]
    E -->|Client revokes offer| B
    G --> H[Messages and progress updates]
    H --> I[Freelancer submits work]
    I --> J[Client reviews delivery]
    J -->|Revision requested| H
    J -->|Approved| K[Contract and job COMPLETED]
    K --> L[Optional Stripe test payment]
```

| Entity | Allowed states and transitions |
|---|---|
| Job | OPEN → OFFERED → IN_PROGRESS → UNDER_REVIEW → COMPLETED; OFFERED → OPEN on decline/revoke; UNDER_REVIEW → IN_PROGRESS on revision; OPEN → CANCELLED |
| Bid | PENDING → OFFERED → ACCEPTED or REJECTED; PENDING → WITHDRAWN or REJECTED |
| Contract | OFFERED → ACTIVE, DECLINED or CANCELLED; ACTIVE → SUBMITTED; SUBMITTED → REVISION_REQUESTED or COMPLETED; REVISION_REQUESTED → SUBMITTED |
| Payment (optional) | UNPAID → PENDING → PAID or FAILED; FAILED → PENDING for a verified safe retry |

Server rejects invalid state transitions with HTTP 409. Job, bid and contract updates that affect each other must run in the same transaction; publish events only after commit. Keep terminal statuses immutable, apart from authorized profile metadata and optional separate payment updates.

## 8. MongoDB data design

Every collection uses ObjectId references where appropriate, `createdAt`, `updatedAt`, field validation and indexes. The server owns all actor IDs, statuses and computed fields. Amounts use integer paise (`Number.isSafeInteger`), with a practical maximum enforced (e.g., ₹10,00,000 per contract). All dates are UTC.

| Collection | Core fields |
|---|---|
| `users` | name, email (unique, normalized), passwordHash (excluded by default), role, bio, location, skills[], experienceLevel, portfolioLinks[], displayHourlyRateMinor, timestamps |
| `sessions` | userId, tokenIdHash (unique), expiresAt (TTL index), revokedAt |
| `jobs` | clientId, title, description, category, skills[], budgetMinMinor, budgetMaxMinor, currency=`INR`, durationDays, experienceLevel, status, timestamps |
| `bids` | jobId, freelancerId, proposal, amountMinor, deliveryDays, status, timestamps |
| `contracts` | jobId, bidId, clientId, freelancerId, titleSnapshot, scopeSnapshot, amountMinor, currency, deliveryDays, status, isCurrent, progress, clientSelectedAt, freelancerAcceptedAt, startedAt, dueAt, completedAt, timestamps |
| `contractEvents` | contractId, actorId, eventType, statusFrom, statusTo, note, progress, timestamp |
| `deliveries` | contractId, freelancerId, note, deliveryUrl, revisionNumber, reviewStatus, reviewNote, reviewedAt, timestamps |
| `messages` | contractId, senderId, text, createdAt |
| `notifications` | recipientId, type, message, entityType, entityId, readAt, createdAt |
| `payments` (optional) | contractId (unique), clientId, amountMinor, currency, status, stripeSessionId, stripePaymentIntentId, paidAt, timestamps |
| `stripeEvents` (optional) | stripeEventId (unique), processedAt |

Required indexes:

- `users.email` unique; `sessions.tokenIdHash` unique; TTL on `sessions.expiresAt` (also check expiry in application logic).
- `jobs`: `{status: 1, createdAt: -1}`, `{clientId: 1, createdAt: -1}`, category/status index, text index for title, description and skills.
- `bids`: unique `{jobId: 1, freelancerId: 1}`; `{jobId: 1, status: 1}` and `{freelancerId: 1, createdAt: -1}`.
- `contracts`: unique `bidId`; partial unique `{jobId: 1}` with `partialFilterExpression: {isCurrent: true}`. Set `isCurrent=true` for offered, active, submitted, under-revision and completed contracts; set false only for declined/revoked offers in the same transaction as reopening the job. Index each participant with status.
- `deliveries`: unique `{contractId: 1, revisionNumber: 1}`; `contractEvents` and `messages`: `{contractId: 1, createdAt: -1}`; `notifications`: `{recipientId: 1, readAt: 1, createdAt: -1}`.
- Initialize and verify unique indexes before serving traffic or running concurrency tests. Use explicit collection/index initialization where necessary for transactions.

```mermaid
erDiagram
    USERS ||--o{ JOBS : posts
    USERS ||--o{ BIDS : submits
    JOBS ||--o{ BIDS : receives
    JOBS ||--o{ CONTRACTS : has_history
    BIDS ||--o| CONTRACTS : generates
    USERS ||--o{ CONTRACTS : participates
    CONTRACTS ||--o{ CONTRACT_EVENTS : records
    CONTRACTS ||--o{ DELIVERIES : includes
    CONTRACTS ||--o{ MESSAGES : contains
    USERS ||--o{ MESSAGES : sends
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ SESSIONS : authenticates
    CONTRACTS ||--o| PAYMENTS : optional_test_payment
```

Historical offers are permitted, but exactly one current contract per job is enforced by the partial unique index and state transition logic. Notifications and event records for critical transitions should be written in the same transaction. Keep message creation and its notification consistent as well.

## 9. REST API specification

Base URL: `/api/v1`. Accept JSON unless specified. Use an API version prefix and a central error handler. All endpoints require authentication except those explicitly labeled public. `Owner` means the authenticated owner; `participant` means the client or freelancer assigned to the contract. Non-open job details are accessible only to their owner or a freelancer who has a bid on that job, with private proposal data returned only to authorized parties.

| Method and path | Access | Purpose / main request fields |
|---|---|---|
| GET `/health` | Public | Server and DB readiness; no secrets or internal details |
| POST `/auth/register` | Public | name, email, password, role |
| POST `/auth/login` | Public | email, password |
| POST `/auth/logout` | Authenticated | Revoke current session and clear cookie |
| GET `/auth/me` | Authenticated | Restore session / safe current user |
| PATCH `/users/me` | Authenticated | Allowlisted profile fields only |
| GET `/users/freelancers/:id` | Public | Safe freelancer profile |
| GET `/jobs` | Public | q, category, minBudgetMinor, maxBudgetMinor, experienceLevel, sort, page, limit |
| GET `/jobs/:jobId` | Public / restricted | Authorized job detail |
| POST `/jobs` | Client | title, description, category, skills, budgetMinMinor, budgetMaxMinor, durationDays, experienceLevel |
| GET `/client/jobs` | Client | Own jobs; status, page, limit |
| PATCH `/jobs/:jobId` | Client owner | Allowed edits only |
| POST `/jobs/:jobId/cancel` | Client owner | Cancel open job |
| POST `/jobs/:jobId/bids` | Freelancer | proposal, amountMinor, deliveryDays |
| GET `/jobs/:jobId/bids` | Client owner | Paginated bids for own job |
| GET `/freelancer/bids` | Freelancer | Own bids; status, page, limit |
| PATCH `/bids/:bidId` | Freelancer owner | proposal, amountMinor, deliveryDays |
| POST `/bids/:bidId/withdraw` | Freelancer owner | Withdraw pending bid |
| POST `/bids/:bidId/reject` | Client job owner | Reject pending bid |
| POST `/bids/:bidId/select` | Client job owner | Reserve job and create contract offer |
| GET `/contracts` | Authenticated | Own contracts; status, page, limit |
| GET `/contracts/:contractId` | Participant | Terms, status, progress, participant summary |
| POST `/contracts/:contractId/accept` | Assigned freelancer | Accept offer |
| POST `/contracts/:contractId/decline` | Assigned freelancer | Decline offer |
| POST `/contracts/:contractId/revoke` | Assigned client | Revoke unaccepted offer |
| PATCH `/contracts/:contractId/progress` | Assigned freelancer | progress, note |
| POST `/contracts/:contractId/deliveries` | Assigned freelancer | note, deliveryUrl (optional) |
| GET `/contracts/:contractId/deliveries` | Participant | Paginated delivery history |
| GET `/contracts/:contractId/events` | Participant | Paginated activity timeline |
| POST `/contracts/:contractId/approve` | Assigned client | deliveryId (latest pending delivery) |
| POST `/contracts/:contractId/revision` | Assigned client | deliveryId, reason |
| GET `/contracts/:contractId/messages` | Participant | Cursor-based message history |
| POST `/contracts/:contractId/messages` | Participant | text |
| GET `/notifications` | Authenticated | Own notifications; unread, page, limit |
| PATCH `/notifications/:id/read` | Recipient | Mark one notification read |
| POST `/notifications/read-all` | Authenticated | Mark own notifications read |
| GET `/dashboard/summary` | Authenticated | Role-specific live counts and recent activity |
| POST `/payments/:contractId/checkout` | Assigned client / optional | Create or reuse test Checkout session |
| GET `/payments/:contractId` | Participant / optional | Payment status from database |
| POST `/payments/webhook` | Stripe signed / optional | Raw body; verify signature, process idempotently |

Declare static route paths before conflicting parameterized routes. Apply role and ownership middleware as appropriate. Define request/response schemas and share generated or documented contracts between frontend and backend. Return only safe selected fields (no raw user documents or session IDs).

### 9.1 Response conventions

Success (example):

```json
{
  "success": true,
  "data": {
    "id": "507f1f77bcf86cd799439011",
    "title": "Build a responsive portfolio website",
    "status": "OPEN",
    "budgetMinMinor": 500000,
    "budgetMaxMinor": 1000000,
    "currency": "INR"
  }
}
```

Paginated lists return `data` as an array and `pagination` with `page`, `limit`, `total`, `totalPages` (or `nextCursor` for messages). Errors:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "This project is no longer open for bidding."
  }
}
```

Use HTTP 200 for successful reads/updates, 201 for new resources, 400 for invalid input, 401 for unauthenticated requests, 403 for forbidden role/actions, 404 for missing or inaccessible private resources, 409 for duplicate/conflicting state, 429 for rate limiting, 500 for unexpected failures and 503 for unavailable DB. Do not return stack traces. Map Mongo duplicate-key errors to 409; validate ObjectIds before querying.

### 9.2 Real-time events

Server emits `message:new`, `notification:new`, and `contract:updated` to authorized participant/user rooms after persistence. Payloads include safe resource IDs and permitted summaries. Client uses them to invalidate relevant query caches. No public broadcast of private data. Revoke/disconnect sockets when sessions are revoked or expire; revalidate before room membership and sensitive delivery. Client reconnects and fetches missing records via REST.

## 10. Security and quality requirements

- Hash passwords with bcrypt using a suitable work factor (start with 12, benchmark locally). Never log passwords, session IDs, JWTs or secrets. Use a strong random JWT signing secret; validate config at startup.
- Use same-origin browser requests: Vite proxies `/api` and `/socket.io` to Express in development; production serves the built React frontend from Express or a same-origin reverse proxy. Restrict direct cross-origin access. Use explicit origin validation and a session-bound CSRF token sent in a custom header on authenticated mutating requests; check login/register origin as well. Stripe webhook is exempt from browser CSRF only after signature verification. Never use wildcard credentialed CORS.
- Apply Helmet security headers, appropriate CSP, strict JSON body size limits, auth/write rate limits, input length/type limits and explicit field allowlists. Never pass user-controlled filter objects directly to Mongoose. Validate search and sort inputs; avoid unbounded regular expressions and unsafe HTML rendering. Restrict user-provided links to HTTP(S); use `rel="noopener noreferrer"` for new-tab links; do not fetch arbitrary URLs server-side.
- Prevent IDOR/BOLA: require ownership/participant checks for job edits, bids, contracts, deliveries, messages, events and payments. Do not rely on hidden buttons or ObjectId unpredictability. Prevent mass assignment of roles, status, ownership, amount, approval or payment fields.
- Use atomic transitions and transaction retry handling for races. Handle duplicate keys safely. Ensure bid creation and job edits/cancellations/selection coordinate by conditionally writing the same job document inside transactions (e.g., increment a revision counter) to prevent stale-state races. Store that revision counter on jobs. Likewise coordinate progress, delivery, approval and messaging with contract state when necessary. Never emit duplicate side effects during transaction retries.
- Use request IDs, structured logs and a central error handler. Log unexpected errors without private message bodies or sensitive data. Graceful shutdown for HTTP, sockets and Mongo connections.
- Limit page sizes; use projections and indexes. Do not load all documents to compute counts or render a dashboard. Use debounced search and query caching.
- Provide accessible forms, readable text, keyboard controls, visible focus, correct semantic landmarks and responsive layouts. Use clear error messages that do not expose sensitive internal data.
- Do not describe the MVP as production-ready for real-money marketplace activity. Document deployment security, moderation, identity verification, password recovery, backups and payment compliance as future work.

## 11. Repository structure

```text
skillbid/
├── spec.md
├── README.md
├── implementation-plan.md
├── task.md
├── package.json                  # root npm workspaces and scripts
├── package-lock.json
├── .gitignore
├── .env.example                 # documented server variables, no secrets
├── client/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── assets/
│       ├── components/
│       │   ├── ui/
│       │   ├── layout/
│       │   ├── jobs/
│       │   └── contracts/
│       ├── pages/
│       │   ├── public/
│       │   ├── auth/
│       │   ├── client/
│       │   ├── freelancer/
│       │   └── shared/
│       ├── context/AuthContext.jsx
│       ├── hooks/
│       ├── services/api.js
│       ├── services/socket.js
│       ├── routes/
│       ├── utils/
│       └── styles/
├── server/
│   ├── package.json
│   ├── src/
│   │   ├── app.js               # Express app, importable for tests
│   │   ├── server.js            # startup, HTTP and Socket.IO
│   │   ├── config/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── sockets/
│   │   ├── utils/
│   │   └── scripts/seed.js
│   └── tests/
└── docs/
    ├── api.md
    ├── architecture.md
    ├── demo-walkthrough.md
    └── test-results.md
```

Add feature-specific components/services as needed; avoid giant components or unnecessary abstractions. Separate app creation from server startup for testing. If the workspace already has an equivalent structure, retain it and document mapping rather than moving everything unnecessarily.

## 12. Local development and environment

Use npm workspaces for `client` and `server`. Root `npm install` installs both; provide scripts so the user can run commands from the project root. Use `concurrently` or equivalent to start both services with one command. Vite proxies API and WebSocket connections. Configure the production server to serve `client/dist` and handle SPA fallback for non-API routes only. Document required Node and MongoDB versions and actual environment tested.

Root `.env.example` (copy to `.env`, never commit `.env`):

```dotenv
NODE_ENV=development
PORT=5000
APP_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/skillbid?replicaSet=rs0
JWT_SECRET=replace_with_long_random_secret
JWT_ISSUER=skillbid
JWT_AUDIENCE=skillbid-web
SESSION_TTL_HOURS=8
PAYMENTS_MODE=disabled
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
DEMO_SEED_ENABLED=false
```

Server must explicitly load the root `.env` regardless of workspace working directory. No server secret may use the `VITE_` prefix. Generate secrets locally (e.g., `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`). Refuse placeholder or weak secrets at startup. Production uses HTTPS and an appropriate `APP_ORIGIN`.

Required root scripts:

| Command | Expected behavior |
|---|---|
| `npm install` | Install workspace dependencies |
| `npm run dev` | Start React and Express together |
| `npm run seed` | Insert idempotent demo data into explicitly enabled development DB only |
| `npm run lint` | Lint both workspaces |
| `npm test` | Run unit and API integration tests using isolated test database |
| `npm run test:e2e` | Run role-based browser tests against test environment |
| `npm run build` | Build React production bundle |
| `npm start` | Serve built application and API from Express |

README must include the following steps and verify they match actual scripts:

1. Install a supported Node.js LTS version and npm.
2. Configure MongoDB Atlas or initialize a local replica set. For a new local development instance, start MongoDB with `--replSet rs0`, then use `mongosh` to initialize `rs.initiate()` once; document platform-specific paths and how to check primary readiness. Do not initialize or reconfigure a user's existing database without consent. Atlas users need their own connection string and appropriate network access.
3. Run `npm install` from the root. Copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS/Linux). Set MongoDB URI and generated JWT secret.
4. Optionally set `DEMO_SEED_ENABLED=true` and run `npm run seed` against a disposable development database.
5. Run `npm run dev` and open `http://localhost:5173`. Backend readiness endpoint: `http://localhost:5000/api/v1/health`.
6. Open MongoDB Compass using the configured URI (do not share credentials). Inspect `skillbid` collections to verify persisted data after posting jobs and placing bids.
7. For production build locally, run `npm run build`, configure `APP_ORIGIN` and cookie settings for the actual serving environment, and run `npm start`. Document a local HTTP preview using development settings separately from HTTPS deployment.

Explain common issues: port conflicts, invalid Mongo URI, Atlas IP restrictions, replica set not primary, missing env files, wrong Node version and expired sessions. Provide meaningful startup diagnostics.

## 13. Demo data and verification scenario

Seed only development/test databases after explicit opt-in. Never overwrite existing user data. Upsert demo users and jobs with deterministic demo identifiers; avoid duplicate records on repeated seed execution. Seed scripts must refuse production configuration. Demo passwords are development-only, hashed in the database and documented in README; no real personal data.

| Demo role | Email | Development-only password |
|---|---|---|
| Client | client@example.test | DemoClient#123 |
| Freelancer | freelancer@example.test | DemoTalent#123 |
| Second freelancer | freelancer2@example.test | DemoTalent#456 |

Seed at least six realistic open projects spanning several categories, for example:

- Responsive portfolio website — ₹5,000–₹10,000
- E-commerce landing page — ₹8,000–₹15,000
- Power BI sales dashboard — ₹4,000–₹8,000
- Python Flask REST API — ₹7,000–₹12,000
- Mobile app UI design — ₹6,000–₹12,000
- AI customer support chatbot — ₹10,000–₹20,000

Demo walkthrough: sign in as client, post a fresh project, sign out, sign in as freelancer and submit a bid, sign in as second freelancer and submit a competing bid, then select one as client. Accept as selected freelancer, exchange messages in two separate browser profiles, update progress, submit a delivery, request a revision as client, resubmit as freelancer, approve as client, and optionally perform test checkout. Verify job, bid, contract, message and delivery records in MongoDB. Use separate browser profiles or one normal window and one private window to avoid sharing session cookies.

## 14. Testing and acceptance criteria

Use a separate disposable replica-set test database or an isolated in-memory replica set. Never point automated tests at the user's development or production database. Use mocks only for external Stripe calls in automated tests; core domain integration tests must exercise MongoDB persistence. Provide actual test commands and recorded outcomes.

| ID | Acceptance test | Expected result |
|---|---|---|
| T01 | Register both roles and sign in | Correct dashboard; password is hashed; cookie session persists on refresh |
| T02 | Duplicate email / wrong password / logout | Duplicate rejected, generic login error, revoked session denied |
| T03 | Freelancer attempts client-only job creation | Server rejects; no document created |
| T04 | Client posts valid job; another user browses and filters | Stored job appears and filtering works; invalid budget rejected |
| T05 | Another client tries editing a job they do not own | 403/404; no mutation |
| T06 | Freelancer submits a bid and tries duplicate | First persists, second rejected with 409 |
| T07 | Client selects one of multiple bids | Exactly one current contract offer; job reserved |
| T08 | Parallel bid selection requests | One succeeds; no duplicate current offers; consistent DB states |
| T09 | Freelancer declines or client revokes offer | Job reopens; contract history retained; another eligible bid can be selected |
| T10 | Assigned freelancer accepts offer | Contract active, job in progress, chosen bid accepted, others rejected |
| T11 | Unrelated user reads contract, bids, messages or deliveries | Access denied without exposing private data |
| T12 | Both participants send messages | Authorized live updates/polling, persisted history, no cross-contract leakage |
| T13 | Freelancer updates progress and submits work | Timeline and submission saved; job under review |
| T14 | Client requests revision, freelancer resubmits, client approves | Prior delivery preserved; correct final states and timestamps |
| T15 | Duplicate/invalid approval or simultaneous state updates | Rejected without duplicate events or inconsistent documents |
| T16 | Missing CSRF token, invalid IDs, malicious payload, role injection | Rejected safely; no script execution or mass assignment |
| T17 | Refresh / restart application | Data remains in MongoDB and authorized records reload |
| T18 | Mobile, tablet and desktop checks | All core pages usable; no horizontal overflow; keyboard-accessible actions |
| T19 | Payments disabled and no Stripe keys | All core workflows work; no broken payment buttons |
| T20 | Optional test checkout and replayed/invalid webhooks | Valid paid event changes payment once; invalid signatures rejected; redirect alone does not mark paid |
| T21 | Bid creation races with cancellation/selection | No pending bid is inserted into a closed/reserved job |
| T22 | Notifications and dashboard metrics | Correct recipient-only records and counts from DB |
| T23 | Concurrent work submission and approval/revision | Only valid latest submission is reviewable; audit history remains consistent |

Test priority: T01–T19 and T21–T23 are mandatory for MVP; T20 applies only when optional payments are implemented. Include unit tests for money validation, role checks and state transitions, integration tests for API and authorization, and at least one end-to-end browser scenario covering both roles. If a live sandbox test cannot be run, explicitly mark it unverified; do not represent mocked tests as live verification.

## 15. Two-week implementation roadmap

| Day | Deliverable | Completion gate |
|---|---|---|
| 1 | Repository setup, design tokens, environment and DB connection | Health check, frontend and replica-set readiness |
| 2–3 | Authentication, role permissions, profile and protected routes | Auth and authorization tests pass |
| 4–5 | Job CRUD, browsing, search, filtering and client dashboard | Persistent job flow works |
| 6–7 | Bidding and proposal comparison | Bid uniqueness and access tests pass |
| 8–9 | Contract offers, acceptance, rejection and atomic transitions | Concurrency tests pass |
| 10 | Project tracking, submissions, revisions and approval | Full delivery workflow verified |
| 11 | Messaging, notifications and dashboard integration | Two-role messaging and data persistence verified |
| 12 | Optional Stripe sandbox only if core is complete; otherwise polish/test | Core works without payment credentials |
| 13 | UI responsiveness, accessibility, regression and security testing | Mandatory acceptance checks recorded |
| 14 | Bug fixes, final demo, README, screenshots and report preparation | Final build and walkthrough ready |

Prepare short progress summaries every 3–4 days for the internship status form when shared. Track completed tasks, next tasks, bugs, blockers and evidence. Keep a working demo at the end of each phase rather than postponing integration until the final day.

## 16. Final deliverables and definition of done

- Complete MERN source code with functional React frontend, Express backend and MongoDB models.
- Job marketplace with posting, discovery, bids, contract offers and acceptance, messaging, progress, delivery/revision and client approval.
- Responsive role-based dashboards, persistent notifications and secure auth.
- Optional Stripe test checkout only if core acceptance tests pass and sandbox configuration is available.
- README with exact run commands, local DB setup, troubleshooting, demo accounts and project limitations.
- `.env.example`, package lockfile, seed script, API documentation and architecture/database diagrams.
- `task.md` and `implementation-plan.md` updated with verified task status; actual test results and known blockers in `docs/test-results.md`.
- Screenshots or browser walkthrough evidence when available. No fabricated test output or screenshots.
- A concise internship report in PDF format after completion (1–2 pages, maximum 2): Introduction, Abstract, Tools Used, Steps Involved in Building the Project, Conclusion. Generate report content from the implemented system, not aspirational features.
- Be prepared to explain React components/hooks, Express middleware, REST methods, MongoDB schemas/indexes/transactions, JWT and cookie security, Socket.IO events, and why roles and status transitions are enforced on the server.

The MVP is done when the documented setup works, both roles can complete a real persisted job lifecycle, mandatory acceptance tests are executed and pass, no critical authorization bug remains, and the production frontend build succeeds. If any gate is blocked, identify it explicitly and do not mark the project complete.

## 17. Source and design assumptions

Source: Elevate Labs, *Internship Project Phase (2 Weeks)*, `Elevate_web-projects.pdf`, page 3, Project 5; page 1 for report and status-update requirements. Required features and MERN stack follow the brief.

Design decisions introduced by this specification: SkillBid name, Indigo/Emerald visual design, INR fixed-price contracts, two-role MVP, contract-specific messaging, client selection followed by freelancer acceptance, text/link delivery, revision workflow, session-backed JWT cookie authentication, MongoDB replica-set transactions, in-app notifications and test-only payment after approval. These are implementation recommendations, not additional requirements stated by Elevate Labs. Optional admin/reviews and production escrow/payouts are not part of the required MVP. No application code has been generated or tested by this specification itself.
