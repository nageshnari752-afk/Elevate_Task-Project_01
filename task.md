# SkillBid — Task Checklist

## Phase 1: Repository Setup & Infrastructure
- [x] Root workspace `package.json`, `.gitignore`, `.env.example`
- [x] Server package setup (`express`, `mongoose`, `zod`, `socket.io`, `helmet`, `bcrypt`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`, `stripe`, `vitest`, `supertest`, `mongodb-memory-server`)
- [x] Client package setup (`react`, `react-router-dom`, `@tanstack/react-query`, `lucide-react`, `socket.io-client`, `tailwindcss`, `vite`, `@playwright/test`)
- [x] Environment config loader & startup validation
- [x] MongoDB replica-set connection & index initialization utility
- [x] Central error handler, request ID middleware, and `/api/v1/health`

## Phase 2: Authentication, Security & Profiles (F01, F02)
- [x] `User` & `Session` schemas and indexes
- [x] Origin verification & session-bound CSRF middleware
- [x] Auth endpoints (`register`, `login`, `logout`, `me`)
- [x] Profile endpoints (`PATCH /users/me`, `GET /users/freelancers/:id`)
- [x] Frontend `AuthContext`, API client (CSRF + credentials), route guards
- [x] Login, Register, Profile, and Public Freelancer Profile pages

## Phase 3: Jobs & Discovery (F03)
- [x] `Job` schema, integer paise validation, text/filter indexes
- [x] Job CRUD, search/filter/pagination, edit lock, and transactional cancel
- [x] Frontend Homepage, Browse Jobs (`/jobs`), Job Detail (`/jobs/:id`), Post Job (`/client/jobs/new`), Edit Job (`/client/jobs/:id/edit`)

## Phase 4: Bidding & Contracts (F04, F05)
- [x] `Bid`, `Contract`, `ContractEvent` schemas and partial unique index
- [x] Bid endpoints (`submit`, `list`, `my bids`, `edit`, `withdraw`, `reject`, `select`)
- [x] Contract endpoints (`list`, `detail`, `accept`, `decline`, `revoke`) with transactions
- [x] Frontend Bid form/management, Client Bid Comparison (`/client/jobs/:id/bids`), Freelancer Bids (`/freelancer/bids`), Contracts (`/contracts`, `/contracts/:id`)

## Phase 5: Tracking, Deliveries & Approval (F07, F08)
- [x] `Delivery` schema & unique revision index
- [x] Progress updates, delivery submission, revision request, and approval endpoints
- [x] Frontend progress bar/updater, delivery submission, revision feedback & approval controls

## Phase 6: Messaging, Notifications & Dashboards (F06, F09)
- [x] `Message` & `Notification` schemas and indexes
- [x] Message REST endpoints + Socket.IO server with cookie/session auth and room checks
- [x] Notification endpoints + live dashboard summary endpoint
- [x] Frontend Messages (`/messages`, `/messages/:contractId`), Notifications (`/notifications`), Client & Freelancer Dashboards, Socket.IO client + 10s polling fallback

## Phase 7: Optional Stripe Test Payments (F11)
- [x] `Payment` & `StripeEvent` schemas
- [x] Feature-flagged checkout & raw-body webhook endpoints
- [x] Frontend conditional checkout UI and payment status badges

## Phase 8: Seeding, Testing, Responsive Audit & Docs (F10)
- [x] Idempotent development seed script (`npm run seed`)
- [x] Unit tests (money validation, roles, state transitions)
- [x] Integration tests covering T01–T23 against isolated MongoDB replica set
- [x] Playwright E2E tests (two-role workflow + 360px/768px/1440px layout check)
- [x] ESLint & production build verification (`npm run lint`, `npm run build`)
- [x] Complete `README.md` and `docs/*` (`api.md`, `architecture.md`, `demo-walkthrough.md`, `test-results.md`)
