# SkillBid — Implementation Plan

## Architecture Overview

SkillBid is built as a modular MERN monolith using npm workspaces (`client/` and `server/`) with MongoDB replica-set transactions as the concurrency and consistency foundation.

- **Backend (`server/`)**: Node.js + Express.js REST API (`/api/v1`), Mongoose ODM, Zod request validation, JWT in `HttpOnly` SameSite=Lax cookies backed by a `sessions` collection, session-bound CSRF token verification, Helmet security headers, rate limiting, Socket.IO authenticated real-time messaging/notifications, and optional Stripe Test Checkout + signed webhook handling.
- **Frontend (`client/`)**: React + Vite + Tailwind CSS + React Router + TanStack Query + Lucide React + Socket.IO Client (with 10-second polling fallback). Same-origin requests via Vite proxy in development and static `client/dist` serving in production.
- **Database**: MongoDB replica set (`rs0` locally or MongoDB Atlas) with integer paise money representation (`Number.isSafeInteger`), UTC timestamps, partial unique contract index (`{ jobId: 1 }` where `isCurrent: true`), compound unique bid index (`{ jobId: 1, freelancerId: 1 }`), and transactional state updates.

## Milestones & Phases

### Phase 1 — Repository Setup, Tooling & Database Foundation
- Initialize root npm workspaces (`package.json`), `.gitignore`, `.env.example`, ESLint/Prettier config.
- Initialize `server/` and `client/` packages with mutually compatible dependencies.
- Build server environment config validator (refusing placeholder/weak `JWT_SECRET`, loading root `.env` explicitly), structured logger with request IDs, MongoDB replica-set connector, central error handler, and `GET /api/v1/health`.
- **Gate**: Root `npm install` succeeds, server starts, health check validates MongoDB readiness, frontend Vite dev server boots with proxy.

### Phase 2 — Authentication, Sessions, CSRF & User Profiles (F01, F02)
- Implement `User` and `Session` Mongoose models with required indexes (unique normalized email, `tokenIdHash` unique, `expiresAt` TTL).
- Implement `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /users/me`, and `GET /users/freelancers/:id`.
- Enforce bcrypt (cost 12), password length rules (10 chars min, 72 UTF-8 bytes max), origin validation, and session-bound `X-CSRF-Token` validation on authenticated mutating routes.
- Build frontend `AuthContext`, protected/guest/role routes, Login, Register, Profile Edit, and Public Freelancer Profile pages.
- **Gate**: Auth, role immutability, session revocation, and CSRF integration tests pass.

### Phase 3 — Project Posting & Job Discovery (F03)
- Implement `Job` model with `revision` counter, integer paise budgets, and search/filter indexes.
- Implement `POST /jobs`, `GET /jobs`, `GET /jobs/:jobId`, `GET /client/jobs`, `PATCH /jobs/:jobId`, and `POST /jobs/:jobId/cancel` (transactional cancellation rejecting pending bids + notifications).
- Enforce material edit lock when active bids exist.
- Build frontend Homepage (live open job previews), `/jobs` browse/filter/pagination page, `/jobs/:id` detail page, `/client/jobs/new`, and `/client/jobs/:id/edit`.
- **Gate**: Job CRUD, search/filter, edit-lock, and authorization tests pass.

### Phase 4 — Bidding & Atomic Contract Lifecycle (F04, F05)
- Implement `Bid`, `Contract`, and `ContractEvent` models with compound unique `{ jobId, freelancerId }` on bids and partial unique `{ jobId }` (`isCurrent: true`) on contracts.
- Implement `POST /jobs/:jobId/bids`, `GET /jobs/:jobId/bids`, `GET /freelancer/bids`, `PATCH /bids/:bidId`, `POST /bids/:bidId/withdraw`, `POST /bids/:bidId/reject`, `POST /bids/:bidId/select`.
- Implement `GET /contracts`, `GET /contracts/:contractId`, `POST /contracts/:contractId/accept`, `POST /contracts/:contractId/decline`, `POST /contracts/:contractId/revoke`.
- Use MongoDB transactions + conditional status updates + job `revision` increment to prevent race conditions (parallel selections, bid vs cancel/select races).
- Build frontend bid submission/edit/withdraw UI, `/client/jobs/:id/bids` comparison & selection UI, `/freelancer/bids`, `/contracts`, and `/contracts/:id`.
- **Gate**: Concurrency tests (T08, T21) and full offer/accept/decline/revoke tests pass.

### Phase 5 — Project Tracking, Deliveries & Approval Workflow (F07, F08)
- Implement `Delivery` model with unique `{ contractId, revisionNumber }`.
- Implement `PATCH /contracts/:contractId/progress`, `POST /contracts/:contractId/deliveries`, `GET /contracts/:contractId/deliveries`, `GET /contracts/:contractId/events`, `POST /contracts/:contractId/approve`, `POST /contracts/:contractId/revision`.
- Build progress tracker, delivery submission modal/form, immutable delivery history list, and client review/revision/approve controls on `/contracts/:id`.
- **Gate**: Revision loop, duplicate/concurrent submission/approval conflict tests (T13–T15, T23) pass.

### Phase 6 — Real-Time Messaging, Notifications & Dashboards (F06, F09)
- Implement `Message` and `Notification` models with cursor/paginated queries and indexes.
- Implement contract messaging REST endpoints (`GET/POST /contracts/:contractId/messages`), notifications endpoints (`GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`), and live `GET /dashboard/summary`.
- Configure Socket.IO with cookie authentication, session verification, origin check, room authorization, and `message:new`, `notification:new`, `contract:updated` post-commit events, plus 10s polling fallback on frontend.
- Build `/messages`, `/messages/:contractId`, `/notifications`, `/client/dashboard`, and `/freelancer/dashboard`.
- **Gate**: Messaging isolation, socket authorization, notification recipient checks, and dashboard metrics tests pass.

### Phase 7 — Optional Stripe Test Payment Integration (F11)
- Implement `Payment` and `StripeEvent` models gated behind `PAYMENTS_MODE=stripe_test` (default `disabled`).
- Implement `POST /payments/:contractId/checkout`, `GET /payments/:contractId`, and raw-body signed `POST /payments/webhook`.
- Integrate conditional Stripe test checkout button and status badge in `/contracts/:id` and freelancer dashboard (clearly labeled as test values).
- **Gate**: T19 (disabled mode) and T20 (mocked Stripe test checkout + signature verification + idempotent webhook tests) pass.

### Phase 8 — Seed Data, Testing, Browser E2E, Build & Documentation (F10)
- Implement idempotent `server/src/scripts/seed.js` (refuses production, requires `DEMO_SEED_ENABLED=true`).
- Run full ESLint, Vitest unit + Supertest integration suite (against isolated `MongoMemoryReplSet`), Playwright E2E tests across client & freelancer workflows + 360px/768px/1440px responsive checks, and `npm run build`.
- Complete `README.md`, `docs/api.md`, `docs/architecture.md`, `docs/demo-walkthrough.md`, `docs/test-results.md`, and update `task.md`.
