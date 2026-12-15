# SkillBid Demo Walkthrough

Follow this end-to-end walkthrough using two separate browser profiles (e.g., Chrome Profile A for Client and an Incognito/Private window for Freelancer) after seeding with `npm run seed`.

1. **Client Posts a Project**
   - Sign in at `/login` with `client@example.test` / `DemoClient#123`.
   - Inspect live KPI cards on `/client/dashboard`.
   - Click **Post a Project** (`/client/jobs/new`), enter title, category, INR budget range (e.g. `₹6,000`–`₹12,000`), duration (`10` days), skills, and scope, then publish.
2. **Freelancers Discover & Bid**
   - In the second browser profile, sign in with `freelancer@example.test` / `DemoTalent#123`.
   - Open `/jobs`, search by title or filter by category/budget, and open the new project.
   - Submit a proposal with fixed price, delivery days, and cover letter.
   - *(Optional)* Sign in with `freelancer2@example.test` / `DemoTalent#456` to submit a competing proposal.
3. **Client Compares & Selects a Bid**
   - As the client, open **Review Bids** (`/client/jobs/:id/bids`).
   - Compare proposed prices, timelines, and freelancer profiles, then click **Select & Send Offer** and confirm.
   - The job moves to `OFFERED` and a contract offer is created.
4. **Freelancer Accepts Offer**
   - As the selected freelancer, open `/contracts/:id` (via notifications or `/contracts`) and click **Accept Contract Offer**.
   - Contract transitions to `ACTIVE`, `dueAt` is computed from `deliveryDays`, and other pending bids are rejected.
5. **Live Messaging, Progress & Revision Loop**
   - Open `/messages/:contractId` in both browsers and exchange real-time messages.
   - On `/contracts/:id`, freelancer updates progress (`50%`) and submits **Delivery #1** with a summary note and GitHub/portfolio URL.
   - Client clicks **Request Revision**, enters specific feedback; contract resets to `REVISION_REQUESTED` (`99%`).
   - Freelancer submits **Delivery #2** (both deliveries remain visible in history).
6. **Client Approves Completion**
   - Client clicks **Approve & Complete Contract** and confirms.
   - Both contract and project transition to `COMPLETED`, `completedAt` is recorded, and messaging becomes read-only.
   - With `PAYMENTS_MODE=disabled` (default), a clear demo note confirms completion without payments.
