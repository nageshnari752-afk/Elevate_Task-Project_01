# SkillBid — Freelance Bidding Platform (MERN Stack)

SkillBid is a full-stack fixed-price freelance project bidding and contract management platform built with MongoDB, Express.js, React, and Node.js. Clients publish scoped projects in INR, freelancers submit and manage proposals, and both parties collaborate through contract offers, real-time messaging, progress tracking, deliveries, revisions, and completion approval.

---

## Tech Stack & Environment Tested

- **Node.js**: v24.18.0 (supports Node.js LTS `>=20.19.0`)
- **npm**: v11.16.0 (`>=10.0.0`, npm workspaces)
- **Backend**: Express.js 4, Mongoose 8, Zod, Socket.IO 4, Helmet, bcrypt, jsonwebtoken, express-rate-limit, Stripe SDK (optional test mode)
- **Frontend**: React 19, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query 5, Lucide React, Socket.IO Client 4
- **Database**: MongoDB Replica Set (`rs0` local single-node replica set or MongoDB Atlas)

---

## Prerequisites & Database Configuration

SkillBid uses **MongoDB multi-document ACID transactions** for atomic bid selection, contract offers, acceptance/decline/revocation, and delivery approvals. Because of this, MongoDB must run as a **replica set** (even a single-node replica set in local development) or **MongoDB Atlas**.

### Option A: MongoDB Atlas (Cloud Free Tier)
1. Create a free cluster in MongoDB Atlas.
2. Add your current IP address under **Network Access** and create a database user.
3. Copy your `mongodb+srv://...` connection string (it is a replica set by default).
4. Paste it as `MONGODB_URI` in `.env` (for example, `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/skillbid?retryWrites=true&w=majority`).

### Option B: Local MongoDB Community Server as a Single-Node Replica Set
1. Install MongoDB Community Server and `mongosh`.
2. Start `mongod` with `--replSet rs0` and a data directory:
   - **Windows (PowerShell)**:
     ```powershell
     mkdir C:\data\skillbid-rs0 -Force
     "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" --replSet rs0 --dbpath C:\data\skillbid-rs0 --port 27017
     ```
   - **macOS / Linux**:
     ```bash
     mkdir -p ~/data/skillbid-rs0
     mongod --replSet rs0 --dbpath ~/data/skillbid-rs0 --port 27017
     ```
3. Initialize the replica set **once** in a second terminal using `mongosh`:
   ```bash
   mongosh --eval "rs.initiate()"
   ```
4. Verify primary readiness (`isWritablePrimary: true` / `PRIMARY`):
   ```bash
   mongosh --eval "rs.status().myState"
   ```
   (`1` means `PRIMARY`.)

---

## Installation & Setup

1. **Install dependencies from the project root**:
   ```bash
   npm install
   ```
2. **Create `.env` from `.env.example`**:
   - **Windows (PowerShell)**:
     ```powershell
     Copy-Item .env.example .env
     ```
   - **macOS / Linux**:
     ```bash
     cp .env.example .env
     ```
3. **Generate a secure `JWT_SECRET`** (required — the server refuses placeholder or short secrets):
   ```bash
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```
   Update `MONGODB_URI` and `JWT_SECRET` inside `.env`.

4. **(Optional) Seed demo data** into your disposable development database:
   Set `DEMO_SEED_ENABLED=true` in `.env`, then run:
   ```bash
   npm run seed
   ```
   *(The seed script is idempotent and refuses to run when `NODE_ENV=production`.)*

---

## Running the Application

### Development Mode (React + Express concurrently)
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173` (Vite proxies `/api` and `/socket.io` to Express)
- **Backend readiness check**: `http://localhost:5000/api/v1/health`

### Inspecting Persisted Data in MongoDB Compass
Open MongoDB Compass, connect using your `MONGODB_URI`, and inspect the `skillbid` database collections (`users`, `sessions`, `jobs`, `bids`, `contracts`, `contractevents`, `deliveries`, `messages`, `notifications`).

### Production Build & Local HTTP Preview
```bash
npm run build
```
For a local HTTP preview of the production build (`client/dist` served by Express):
- Ensure `NODE_ENV=development` (so cookies are not marked `Secure` over plain `http://`), set `SERVE_CLIENT_DIST=true`, and set `APP_ORIGIN=http://localhost:5000`, then run `npm start`.
- For real HTTPS deployment, set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain.example`, and serve behind HTTPS so `HttpOnly; SameSite=Lax; Secure` cookies work properly.

---

## Demo Accounts (Development Seed Only)

| Role | Email | Development-Only Password |
|---|---|---|
| Client | `client@example.test` | `DemoClient#123` |
| Freelancer 1 | `freelancer@example.test` | `DemoTalent#123` |
| Freelancer 2 | `freelancer2@example.test` | `DemoTalent#456` |

> Use two different browser profiles (or one normal window and one private/incognito window) when testing Client and Freelancer workflows simultaneously so session cookies do not overwrite each other.

---

## Scripts Reference

| Command | Description |
|---|---|
| `npm install` | Install root, client, and server workspace dependencies |
| `npm run dev` | Start Express API and Vite React frontend together |
| `npm run seed` | Idempotently seed demo users and 6 open projects (`DEMO_SEED_ENABLED=true`) |
| `npm run lint` | Run ESLint across both `client` and `server` |
| `npm test` | Run unit and MongoDB replica-set API integration tests |
| `npm run test:e2e` | Run Playwright end-to-end two-role browser verification |
| `npm run build` | Build production React bundle into `client/dist` |
| `npm start` | Start Express server (`server/src/server.js`) |

---

## Optional Stripe Test Checkout

Core features (`F01`–`F10`) work with `PAYMENTS_MODE=disabled` (the default) and require **zero** payment credentials.

To test Stripe Checkout in sandbox mode:
1. Set `PAYMENTS_MODE=stripe_test`, `STRIPE_SECRET_KEY=sk_test_...`, and `STRIPE_WEBHOOK_SECRET=whsec_...` in `.env` (live keys `sk_live_` are blocked).
2. Forward test webhooks locally using Stripe CLI:
   ```bash
   stripe listen --forward-to localhost:5000/api/v1/payments/webhook
   ```
3. Complete a contract as a client and click **Pay (Stripe Test Mode)** on `/contracts/:id` using official Stripe test cards.

---

## Troubleshooting

- **Replica set not primary / transactions fail**: Ensure MongoDB was started with `--replSet rs0` and `rs.initiate()` was executed, or use a MongoDB Atlas cluster URI.
- **Invalid `JWT_SECRET` at startup**: Generate a 48-byte hex secret; placeholder strings are rejected.
- **Port 5000 or 5173 already in use**: Free the port or update `PORT` in `.env` (and proxy target in `client/vite.config.js`).
- **401 Unauthorized / Expired session**: Sessions expire after `SESSION_TTL_HOURS` (default 8h) or upon logout. Sign in again.
- **Atlas IP restriction errors**: Whitelist your current IP in MongoDB Atlas Network Access.

---

## Known MVP Limitations & Future Work

- **MVP scope**: Fixed-price INR contracts only (no hourly billing, escrow, freelancer payouts, or real-money settlement).
- **Post-acceptance cancellation**: Active contract cancellation and formal dispute resolution are excluded from the MVP.
- **Future enhancements**: Password reset / email verification, file attachments in deliveries/chat, admin moderation, ratings/reviews, and production payment compliance.
