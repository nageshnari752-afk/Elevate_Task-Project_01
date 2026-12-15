# SkillBid REST API & Real-Time Specification

Base URL: `/api/v1`  
Authentication: `HttpOnly`, `SameSite=Lax` cookie (`skillbid_session`) backed by the `sessions` collection, plus session-bound `X-CSRF-Token` header on all authenticated `POST`, `PATCH`, `PUT`, and `DELETE` requests (except `/api/v1/payments/webhook`, which verifies `Stripe-Signature`).

## Standard Response Envelopes

**Success**
```json
{
  "success": true,
  "data": { ... },
  "pagination": { "page": 1, "limit": 12, "total": 24, "totalPages": 2 }
}
```

**Error**
```json
{
  "success": false,
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "This project is no longer open for bidding."
  }
}
```

## Endpoints

### Health
- `GET /health` *(Public)* — Verifies API and MongoDB replica-set readiness (`200` or `503`).

### Authentication & Profiles
- `POST /auth/register` *(Public, Origin check)* — `{ name, email, password, role }` (`client` | `freelancer`). Sets cookie, returns `{ user, csrfToken }`.
- `POST /auth/login` *(Public, Origin check)* — `{ email, password }`. Sets cookie, returns `{ user, csrfToken }`.
- `POST /auth/logout` *(Auth + CSRF)* — Revokes current session record, disconnects session sockets, clears cookie.
- `GET /auth/me` *(Auth)* — Restores `{ user, csrfToken }`.
- `PATCH /users/me` *(Auth + CSRF)* — Allowlisted profile fields (`name`, `bio`, `location`; freelancers also `skills`, `experienceLevel`, `portfolioLinks`, `displayHourlyRateMinor`). Role is immutable.
- `GET /users/freelancers/:id` *(Public)* — Safe public freelancer profile (excludes email).

### Jobs
- `GET /jobs` *(Public)* — Search & filter `OPEN` jobs (`q`, `category`, `minBudgetMinor`, `maxBudgetMinor`, `experienceLevel`, `sort`, `page`, `limit`).
- `POST /jobs` *(Client + CSRF)* — Create project (`title`, `description`, `category`, `skills`, `budgetMinMinor`, `budgetMaxMinor`, `durationDays`, `experienceLevel`). Money stored as integer paise.
- `GET /client/jobs` *(Client)* — List own projects with bid counts and current contract status.
- `GET /jobs/:jobId` *(Public for `OPEN`; owner or bidder only for non-`OPEN`)*.
- `PATCH /jobs/:jobId` *(Client owner + CSRF)* — Edit `OPEN` project (returns `409 MATERIAL_EDIT_LOCKED` if active bids exist).
- `POST /jobs/:jobId/cancel` *(Client owner + CSRF)* — Atomically cancels `OPEN` project, rejects `PENDING` bids, notifies bidders.

### Bids
- `POST /jobs/:jobId/bids` *(Freelancer + CSRF)* — Submit bid `{ proposal, amountMinor, deliveryDays }`. Unique `(jobId, freelancerId)` enforced.
- `GET /jobs/:jobId/bids` *(Client owner)* — Paginated bids for own project.
- `GET /freelancer/bids` *(Freelancer)* — Own submitted bids with job/contract references.
- `PATCH /bids/:bidId` *(Freelancer owner + CSRF)* — Edit `PENDING` bid while job is `OPEN`.
- `POST /bids/:bidId/withdraw` *(Freelancer owner + CSRF)* — Withdraw `PENDING` bid while job is `OPEN` (terminal).
- `POST /bids/:bidId/reject` *(Client job owner + CSRF)* — Reject `PENDING` bid while job is `OPEN` (terminal).
- `POST /bids/:bidId/select` *(Client job owner + CSRF)* — Atomically reserves job (`OFFERED`), marks bid `OFFERED`, creates `Contract` (`isCurrent: true`), logs `CONTRACT_OFFERED`, notifies freelancer.

### Contracts, Tracking, Deliveries & Approvals
- `GET /contracts` *(Auth)* — Own contracts filtered by `status`.
- `GET /contracts/:contractId` *(Participant)* — Terms snapshot, status, progress, overdue flag, latest delivery, payment status.
- `POST /contracts/:contractId/accept` *(Assigned freelancer + CSRF)* — Atomically activates contract (`ACTIVE`), sets `startedAt`/`dueAt`, accepts bid, rejects other pending bids, sets job `IN_PROGRESS`.
- `POST /contracts/:contractId/decline` *(Assigned freelancer + CSRF)* — Marks contract `DECLINED` (`isCurrent: false`), rejects bid, reopens job `OPEN`.
- `POST /contracts/:contractId/revoke` *(Assigned client + CSRF)* — Marks contract `CANCELLED` (`isCurrent: false`), rejects bid, reopens job `OPEN`.
- `PATCH /contracts/:contractId/progress` *(Assigned freelancer + CSRF)* — Update progress `0..99` (non-decreasing) with `note`.
- `POST /contracts/:contractId/deliveries` *(Assigned freelancer + CSRF)* — Submit `{ note, deliveryUrl? }`, creates immutable `Delivery`, sets contract `SUBMITTED` (`progress: 100`) and job `UNDER_REVIEW`.
- `GET /contracts/:contractId/deliveries` *(Participant)* — Paginated delivery history.
- `GET /contracts/:contractId/events` *(Participant)* — Paginated audit timeline.
- `POST /contracts/:contractId/approve` *(Assigned client + CSRF)* — `{ deliveryId }`, marks latest pending delivery `APPROVED`, contract & job `COMPLETED`.
- `POST /contracts/:contractId/revision` *(Assigned client + CSRF)* — `{ deliveryId, reason }`, marks delivery `REVISION_REQUESTED`, contract `REVISION_REQUESTED` (`progress: 99`), job `IN_PROGRESS`.

### Messaging, Notifications & Dashboards
- `GET /contracts/:contractId/messages` *(Participant)* — Cursor-paginated chat history (`before`, `limit`).
- `POST /contracts/:contractId/messages` *(Participant + CSRF)* — Send text message (`<=2000` chars) while contract is `OFFERED`/`ACTIVE`/`SUBMITTED`/`REVISION_REQUESTED`.
- `GET /notifications` *(Auth)* — Recipient notifications (`unread`, `page`, `limit`).
- `PATCH /notifications/:id/read` *(Recipient + CSRF)* — Mark one notification read.
- `POST /notifications/read-all` *(Auth + CSRF)* — Mark all own notifications read.
- `GET /dashboard/summary` *(Auth)* — Live KPI counts and recent activity from MongoDB.

### Optional Stripe Test Payments (`PAYMENTS_MODE=stripe_test`)
- `POST /payments/:contractId/checkout` *(Assigned client + CSRF)* — Creates or reuses hosted Stripe Test Checkout session in INR.
- `GET /payments/:contractId` *(Participant)* — Returns `{ paymentsEnabled, payment }`.
- `POST /payments/webhook` *(Stripe-Signature raw body)* — Verifies signature, checks `livemode === false`, deduplicates `stripeEventId`, monotonically updates `Payment`.

## Socket.IO Events
- Handshake authenticates `skillbid_session` cookie and checks allowed origins.
- Client emits `contract:join` `{ contractId }` and `contract:leave` `{ contractId }` (server verifies active session and contract membership).
- Server emits after transaction commit:
  - `message:new` (to `contract:<id>`)
  - `notification:new` (to `user:<id>`)
  - `contract:updated` (to `contract:<id>` and participant `user:<id>` rooms)
