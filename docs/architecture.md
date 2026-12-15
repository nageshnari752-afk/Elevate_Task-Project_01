# SkillBid Architecture & Database Design

## System Architecture

```mermaid
flowchart LR
    C[Client Browser] -->|Same-Origin REST + Cookie + CSRF| API[Express API /api/v1]
    F[Freelancer Browser] -->|Same-Origin REST + Cookie + CSRF| API
    C <-->|Authenticated Socket.IO| RT[Socket.IO Server]
    F <-->|Authenticated Socket.IO| RT
    API --> AUTH[Session & Role Middleware]
    API --> SVC[Domain Services & Transactions]
    SVC --> DB[(MongoDB Replica Set)]
    SVC -.->|Post-Commit Events Only| RT
    API -.->|Optional Test Mode| ST[Stripe Test Checkout]
    ST -.->|Signed Raw Webhook| API
```

## Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : authenticates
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
    CONTRACTS ||--o| PAYMENTS : optional_test_payment
```

## Concurrency & Security Guarantees

1. **Replica-Set ACID Transactions**: Bid creation, job cancellation, bid selection, offer accept/decline/revoke, delivery submission, revision requests, and final approvals run inside MongoDB `withTransaction` (`snapshot` read concern, `majority` write concern).
2. **Partial Unique Current Contract**: `contracts` enforces `{ jobId: 1 }` with `partialFilterExpression: { isCurrent: true }`, guaranteeing at most one active/offered/completed contract per project while preserving historical declined/revoked offers.
3. **Job Revision Coordination**: Bid creation, edits, cancellations, and selection conditionally update the `Job` document (`$inc: { revision: 1 }`) so concurrent actions serialize cleanly without stale reads.
4. **Post-Commit Real-Time Side Effects**: `runInTransaction` collects `onCommit` callbacks per transaction attempt and executes them strictly once after commit.
5. **Session & CSRF Defense**: JWTs live only in `HttpOnly; SameSite=Lax` cookies, backed by hashed token IDs in `sessions` (revoked on logout), validated alongside `Origin` checks and HMAC-derived session-bound `X-CSRF-Token` headers.
