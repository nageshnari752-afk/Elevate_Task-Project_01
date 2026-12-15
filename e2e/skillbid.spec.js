import { expect, test } from '@playwright/test';

test.describe('SkillBid E2E Client & Freelancer Workflow', () => {
  test('completes full lifecycle from job post to approval, messaging, persistence, and responsive checks', async ({
    browser,
  }) => {
    const clientContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const freelancerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });

    const clientPage = await clientContext.newPage();
    const freelancerPage = await freelancerContext.newPage();

    try {
      // 1. Public homepage & responsive check at 1440, 768, 360
      await clientPage.goto('/');
      await expect(
        clientPage.getByRole('heading', { name: /Find the right talent\. Build something great\./i })
      ).toBeVisible();
      await expect(clientPage.getByText('Responsive portfolio website')).toBeVisible();

      for (const width of [1440, 768, 360]) {
        await clientPage.setViewportSize({ width, height: 800 });
        const hasOverflow = await clientPage.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 1
        );
        expect(hasOverflow).toBe(false);
      }
      await clientPage.setViewportSize({ width: 1440, height: 900 });

      // 2. Client logs in and posts a fresh project
      await clientPage.goto('/login');
      await clientPage.getByLabel('Email address').fill('client@example.test');
      await clientPage.getByLabel('Password').fill('DemoClient#123');
      await clientPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(clientPage).toHaveURL(/\/client\/dashboard/);

      await clientPage.getByRole('link', { name: 'Post a Project' }).first().click();
      await expect(clientPage).toHaveURL(/\/client\/jobs\/new/);

      const uniqueTitle = `E2E Marketplace Portal ${Date.now()}`;
      await clientPage.getByLabel('Project Title').fill(uniqueTitle);
      await clientPage.getByLabel('Min Budget (INR ₹)').fill('6000');
      await clientPage.getByLabel('Max Budget (INR ₹)').fill('12000');
      await clientPage.getByLabel('Expected Days').fill('10');
      await clientPage
        .getByLabel('Project Description & Deliverables')
        .fill('Build an end-to-end verified React & Node.js portal with tests and clean UI.');
      await clientPage.getByRole('button', { name: 'Publish Project' }).click();

      await expect(clientPage).toHaveURL(/\/jobs\/[0-9a-f]{24}/);
      const jobUrl = clientPage.url();
      const jobId = jobUrl.split('/').pop();

      // 3. Freelancer logs in, searches for the job, and submits a proposal
      await freelancerPage.goto('/login');
      await freelancerPage.getByLabel('Email address').fill('freelancer@example.test');
      await freelancerPage.getByLabel('Password').fill('DemoTalent#123');
      await freelancerPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(freelancerPage).toHaveURL(/\/freelancer\/dashboard/);

      await freelancerPage.goto('/jobs');
      await freelancerPage.getByRole('searchbox', { name: 'Search' }).fill(uniqueTitle);
      await expect(freelancerPage.getByRole('link', { name: uniqueTitle })).toBeVisible();
      await freelancerPage.getByRole('link', { name: uniqueTitle }).click();

      await freelancerPage.getByLabel('Proposed Fixed Price (INR ₹)').fill('8500');
      await freelancerPage.getByLabel('Estimated Delivery (Days)').fill('8');
      await freelancerPage
        .getByLabel('Cover Letter')
        .fill('I can deliver this portal cleanly with comprehensive automated verification.');
      await freelancerPage.getByRole('button', { name: 'Submit Proposal' }).click();

      await expect(freelancerPage.getByText('Your Proposal')).toBeVisible();

      // 4. Client reviews proposals and selects the bid
      await clientPage.goto(`/client/jobs/${jobId}/bids`);
      await expect(clientPage.getByText('Priya Sharma')).toBeVisible();
      await clientPage.getByRole('button', { name: /Select & Send Offer/i }).click();
      await clientPage.getByRole('button', { name: 'Send Contract Offer' }).click();

      await expect(clientPage).toHaveURL(/\/contracts\/[0-9a-f]{24}/);
      const contractUrl = clientPage.url();
      const contractId = contractUrl.split('/').pop();

      // 5. Freelancer accepts contract offer
      await freelancerPage.goto(`/contracts/${contractId}`);
      await freelancerPage.getByRole('button', { name: /Accept Contract Offer/i }).click();
      await freelancerPage.getByRole('button', { name: 'Accept & Start Work' }).click();
      await expect(freelancerPage.getByText('Active').first()).toBeVisible();

      // 6. Both participants exchange real-time messages
      await freelancerPage.goto(`/messages/${contractId}`);
      await freelancerPage.getByLabel('Message text').fill('Hello! Starting work on the portal now.');
      await freelancerPage.getByRole('button', { name: 'Send' }).click();
      await expect(freelancerPage.getByText('Hello! Starting work on the portal now.')).toBeVisible();

      await clientPage.goto(`/messages/${contractId}`);
      await expect(clientPage.getByText('Hello! Starting work on the portal now.')).toBeVisible();
      await clientPage.getByLabel('Message text').fill('Great, let me know when the first build is up!');
      await clientPage.getByRole('button', { name: 'Send' }).click();
      await expect(
        freelancerPage.getByText('Great, let me know when the first build is up!')
      ).toBeVisible();

      // 7. Freelancer updates progress & submits delivery #1
      await freelancerPage.goto(`/contracts/${contractId}`);
      await freelancerPage.getByLabel(/Progress Percentage/i).fill('50');
      await freelancerPage.getByLabel('Status Note').fill('Implemented REST endpoints and UI.');
      await freelancerPage.getByRole('button', { name: 'Save Progress' }).click();
      await expect(freelancerPage.getByText('50%').first()).toBeVisible();

      await freelancerPage
        .getByLabel('Delivery Summary (Required)')
        .fill('First milestone delivery ready with responsive UI and API.');
      await freelancerPage
        .getByLabel('Delivery / Repository URL (Optional)')
        .fill('https://github.com/skillbid/e2e-delivery-1');
      await freelancerPage.getByRole('button', { name: 'Submit Delivery' }).click();
      await expect(freelancerPage.getByText('Submitted').first()).toBeVisible();

      // 8. Client requests revision, freelancer resubmits, client approves
      await clientPage.goto(`/contracts/${contractId}`);
      await clientPage.getByRole('button', { name: 'Request Revision' }).click();
      await clientPage
        .getByLabel('What needs to be revised?')
        .fill('Please include unit test output in the delivery summary.');
      await clientPage.getByRole('button', { name: 'Submit Revision Request' }).click();
      await expect(clientPage.getByText('Revision Requested').first()).toBeVisible();

      await freelancerPage.reload();
      await freelancerPage
        .getByLabel('Delivery Summary (Required)')
        .fill('Updated build with passing Vitest and Playwright verification.');
      await freelancerPage.getByRole('button', { name: 'Submit Delivery' }).click();

      await clientPage.reload();
      await clientPage.getByRole('button', { name: /Approve & Complete Contract/i }).click();
      await clientPage.getByRole('button', { name: 'Approve & Complete', exact: true }).click();
      await expect(clientPage.getByText('Completed').first()).toBeVisible();
      await expect(clientPage.getByText(/PAYMENTS_MODE=disabled/i)).toBeVisible();

      // 9. Verify persistence after refresh
      await clientPage.reload();
      await expect(clientPage.getByText('Completed').first()).toBeVisible();
      await expect(clientPage.getByText('Delivery #2', { exact: true })).toBeVisible();
    } finally {
      await clientContext.close();
      await freelancerContext.close();
    }
  });
});
