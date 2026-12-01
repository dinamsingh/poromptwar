import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectZeroAxeViolations(page: Page, contextLabel: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations,
    `${contextLabel} axe violations: ${JSON.stringify(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.length })))}`,
  ).toEqual([]);
}

test("fresh browser verifies, grants only CTC, revokes, and reviews real changed PDF", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Your next move, verified." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Verify original", exact: true })
    .click();
  await expect(page.locator(".receipts .pill")).toHaveText("Verified");
  const receipt = await page.locator(".submission code").textContent();
  await page
    .getByRole("button", { name: "Verify original", exact: true })
    .click();
  await expect(page.locator(".submission")).toHaveCount(1);
  expect(await page.locator(".submission code").textContent()).toBe(receipt);
  const code = await page.locator(".requestcode").textContent();
  await page
    .getByRole("button", { name: "Recruiter Kite Works", exact: true })
    .click();
  await page.getByLabel("Candidate-provided request code").fill(code!);
  await page
    .getByRole("button", { name: "Request access", exact: true })
    .click();
  await page.getByRole("button", { name: "Read / refresh offer" }).click();
  await expect(page.locator(".disclosure")).toContainText("Consent required");
  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await page.getByRole("button", { name: "Grant selected access" }).click();
  await page
    .getByRole("button", { name: "Recruiter Kite Works", exact: true })
    .click();
  await page.getByRole("button", { name: "Read / refresh offer" }).click();
  await expect(page.locator(".disclosure .bigmoney")).toHaveText("₹12 LPA");
  const payload = JSON.parse(await page.locator(".disclosure pre").innerText());
  expect(Object.keys(payload).sort()).toEqual(["ctc", "status"]);
  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Revoke access", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Recruiter Kite Works", exact: true })
    .click();
  await page.getByRole("button", { name: "Read / refresh offer" }).click();
  await expect(page.locator(".disclosure pre")).not.toContainText("1200000");
  await expect(page.locator(".disclosure pre")).toContainText(
    "Consent required",
  );
  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Upload changed copy", exact: true })
    .click();
  await expect(page.locator(".submission")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Reviewer Demo admin", exact: true })
    .click();
  const changed = page
    .locator(".reviewcard")
    .filter({ has: page.getByRole("heading", { name: "candidate-copy.pdf" }) });
  await changed.getByRole("button", { name: /Extract/ }).click();
  await expect(changed.locator(".comparison")).toContainText("₹18,00,000");
  await expect(changed.locator(".difference")).toContainText("₹6,00,000");
  await expect(changed.locator(".evidence")).toContainText(
    "Fixed pay INR 1,600,000",
  );
  await expect(changed.locator(".evidence")).toContainText(
    "Variable pay INR 200,000",
  );
  await expect(changed.locator(".evidence")).toContainText(
    "Total cost to company (CTC) INR 1,800,000",
  );
  await page.reload();
  await expect(changed.locator(".comparison")).toContainText("₹18,00,000");
});

test("HR issuance, org approval, notifications, transparency and multi-subject appeals work end to end", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo" }).click();
  await page
    .getByRole("button", { name: "Issuer Neem Labs", exact: true })
    .click();
  await page.getByLabel("Unique offer reference").fill("OT-DEMO-2099");
  await page.getByRole("button", { name: "Issue official offer" }).click();
  await expect(page.locator(".offerpanel")).toContainText("OT-DEMO-2099");

  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await expect(page.locator(".notifications")).toContainText("OT-DEMO-2099");
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.locator(".notifications")).not.toContainText("unread");
  await page.getByLabel("Target offer reference").selectOption("OT-DEMO-2099");
  await page
    .getByRole("button", { name: "Verify original", exact: true })
    .click();
  // The fixture PDF is not OT-DEMO-2099's letter, so the upload stays
  // Pending Verification until a human reviews it — that review is what
  // makes the offer verified and the comparison visible.
  await page
    .getByRole("button", { name: "Reviewer Demo admin", exact: true })
    .click();
  const pending = page
    .locator(".reviewcard")
    .filter({ hasText: "OT-DEMO-2099" });
  await pending
    .getByLabel("Human review reason")
    .fill("Confirmed the submitted letter matches the issued offer record.");
  await pending
    .getByRole("button", { name: "Verify after human review" })
    .click();
  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await expect(page.locator(".comparisonlist")).toContainText("Neem Labs");

  await page
    .getByRole("button", { name: "Recruiter Kite Works", exact: true })
    .click();
  await page
    .getByLabel("Interaction evidence")
    .fill("Candidate shared contradictory compensation details verbally.");
  await page.getByRole("button", { name: "Submit fraud report" }).click();

  await page
    .getByRole("button", { name: "Reviewer Demo admin", exact: true })
    .click();
  await expect(page.locator(".analyticsgrid")).toContainText("Neem Labs");
  await page
    .getByLabel("Admin verification reason")
    .fill("Verified DNS TXT and incorporation certificate for Apex Systems.");
  await page.getByRole("button", { name: "Approve organization" }).click();
  await expect(
    page.locator(".orgcard").filter({ hasText: "Apex Systems" }),
  ).toContainText("Approved");

  await page
    .locator(".case")
    .getByLabel("Reason / supporting explanation")
    .fill("Reviewed documented evidence and confirmed report.");
  await page
    .locator(".case")
    .getByRole("button", { name: "Confirm fraud" })
    .click();

  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await page
    .getByLabel("Reason / supporting explanation")
    .first()
    .fill("Providing verified employer confirmation to resolve report.");
  await page.getByRole("button", { name: "Submit appeal" }).click();

  await page
    .getByRole("button", { name: "Reviewer Demo admin", exact: true })
    .click();
  await page
    .locator(".case")
    .getByLabel("Reason / supporting explanation")
    .fill("Employer confirmation accepted; lifting restriction now.");
  await page
    .locator(".case")
    .getByRole("button", { name: "Allow appeal & lift restriction" })
    .click();
  await expect(page.locator(".case")).toContainText("Overturned");
});

test("mobile + tablet layout, keyboard entry, second visitor isolation, and WCAG 2.1 AA axe-core across all roles", async ({
  browser,
}) => {
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const dPage = await desktopContext.newPage();
  await dPage.goto("/");
  await expectZeroAxeViolations(dPage, "Landing [desktop]");
  await dPage.getByRole("button", { name: "Try demo" }).focus();
  await dPage.keyboard.press("Enter");
  await expect(
    dPage.getByRole("heading", { name: "Your next move, verified." }),
  ).toBeVisible();

  for (const roleLabel of [
    "Candidate Asha",
    "Recruiter Kite Works",
    "Issuer Neem Labs",
    "Reviewer Demo admin",
    "Placement Group insights",
  ]) {
    await dPage.getByRole("button", { name: roleLabel, exact: true }).click();
    await expectZeroAxeViolations(dPage, `${roleLabel} [desktop]`);
  }
  await desktopContext.close();

  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const p = await context.newPage();
  await p.goto("/");
  await expectZeroAxeViolations(p, "Landing [mobile]");
  await p.getByRole("button", { name: "Try demo" }).focus();
  await p.keyboard.press("Enter");
  await expect(
    p.getByRole("heading", { name: "Your next move, verified." }),
  ).toBeVisible();
  await expect(
    p.getByRole("button", { name: "Verify original", exact: true }),
  ).toBeVisible();
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectZeroAxeViolations(p, "Candidate [mobile]");
  await p.getByRole("button", { name: "Verify original", exact: true }).click();
  await expect(p.locator(".submission")).toHaveCount(1);

  for (const roleLabel of [
    "Recruiter Kite Works",
    "Issuer Neem Labs",
    "Reviewer Demo admin",
    "Placement Group insights",
  ]) {
    await p.getByRole("button", { name: roleLabel, exact: true }).click();
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await expectZeroAxeViolations(p, `${roleLabel} [mobile]`);
  }

  const tabletContext = await browser.newContext({
    viewport: { width: 768, height: 1024 },
  });
  const t = await tabletContext.newPage();
  await t.goto("/");
  await expectZeroAxeViolations(t, "Landing [tablet]");
  await t.getByRole("button", { name: "Try demo" }).focus();
  await t.keyboard.press("Enter");
  await expect(
    t.getByRole("heading", { name: "Your next move, verified." }),
  ).toBeVisible();
  expect(
    await t.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectZeroAxeViolations(t, "Candidate [tablet]");
  await t
    .getByRole("button", { name: "Recruiter Kite Works", exact: true })
    .click();
  expect(
    await t.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await expectZeroAxeViolations(t, "Recruiter [tablet]");
  await tabletContext.close();

  const other = await browser.newContext();
  const o = await other.newPage();
  await o.goto("/");
  await o.getByRole("button", { name: "Try demo" }).click();
  await expect(o.locator(".submission")).toHaveCount(0);
  await context.close();
  await other.close();
});

test("public /verify and /account routes pass WCAG 2.1 AA axe-core and functional verification", async ({
  page,
}) => {
  await page.goto("/verify");
  await expectZeroAxeViolations(page, "Public verify [desktop]");
  await page.getByRole("button", { name: "Verify offer record" }).click();
  await expect(
    page.getByText("Neem Labs · Software Engineer · Lifecycle: Offered"),
  ).toBeVisible();
  await expect(page.getByText("Signature Valid")).toBeVisible();

  await page
    .getByLabel("Offer text snippet")
    .fill("Pay registration fee within 24 hours.");
  await page.getByRole("button", { name: "Run advisory risk scan" }).click();
  await expect(page.getByText("UPFRONT_FEE_DEMAND")).toBeVisible();
  await expect(page.getByText("SUSPICIOUS")).toBeVisible();
  await expect(page.getByText("Advisory only")).toBeVisible();

  await page.goto("/account");
  await expectZeroAxeViolations(page, "Account [desktop]");
});

test("review queue, transparency and notifications are real pages reachable from navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo" }).click();
  await page
    .getByRole("button", { name: "Verify original", exact: true })
    .click();
  await expect(page.locator(".submission")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Reviewer Demo admin", exact: true })
    .click();

  await page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: "Review queue", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Evidence first. Human decisions." }),
  ).toBeVisible();
  await expect(page.locator(".reviewcard")).toHaveCount(1);
  await expectZeroAxeViolations(page, "Review queue [desktop]");

  await page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: "Transparency", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "A clearer view of opportunity." }),
  ).toBeVisible();
  await expect(page.locator(".analyticsgrid")).toContainText("Neem Labs");
  await expect(page.getByText("k-anonymity")).toBeVisible();
  await expectZeroAxeViolations(page, "Transparency [desktop]");

  await page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: "Notifications", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "What changed, for this role only." }),
  ).toBeVisible();
  await expect(page.locator(".notifications")).toBeVisible();
  await expectZeroAxeViolations(page, "Notifications [desktop]");

  // The candidate persona is gated out of the queue with a switch offer.
  await page
    .getByRole("button", { name: "Candidate Asha", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Workspace navigation" })
    .getByRole("link", { name: "Review queue", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Switch to Reviewer" }),
  ).toBeVisible();
});

test("private account displays the saved receipt, supported figures and quotes after upload (mocked auth/API)", async ({
  page,
}) => {
  let saved = false;
  const submission = {
    id: "fictional-receipt-1",
    reference: "OT-PRIVATE-1001",
    verification: "Pending Verification",
    reason: "Human review is required; no fraud decision has been made.",
    evidence: {
      source: "Local text • manual review",
      ctc: 1200000,
      fixed: 1000000,
      variable: 200000,
      quotes: ["Total CTC INR 1,200,000 per annum"],
      note: "Explicit period checked. This is not a live model result.",
    },
  };
  await page.route("**/api/auth", (route) =>
    route.fulfill({
      json: {
        enabled: true,
        user: { id: "fictional-candidate", email: "candidate@example.test" },
        profile: { role: "candidate", request_code: "fictional-code" },
      },
    }),
  );
  await page.route("**/api/private", async (route) => {
    if (route.request().method() === "POST") {
      saved = true;
      await route.fulfill({
        json: {
          submissionId: submission.id,
          reference: submission.reference,
          verification: submission.verification,
          evidence: submission.evidence,
        },
      });
    } else
      await route.fulfill({
        json: { offers: [], submissions: saved ? [submission] : [], audit: [] },
      });
  });
  await page.goto("/account");
  await page
    .getByLabel("Submit private offer PDF (up to 3 MiB)")
    .setInputFiles("fixtures/issuer-original.pdf");
  await expect(page.getByRole("status")).toContainText("Saved OT-PRIVATE-1001");
  await expect(
    page.getByRole("region", { name: "Saved private submissions" }),
  ).toContainText(submission.id);
  await expect(
    page.getByText("Fixed + recurring variable pay equals the stated CTC."),
  ).toBeVisible();
  await page.getByText("Source quotes for review").click();
  await expect(page.getByRole("blockquote")).toContainText(
    submission.evidence.quotes[0],
  );
  await expectZeroAxeViolations(
    page,
    "private saved receipt and evidence (mocked session)",
  );
});
