import { test, expect } from "@playwright/test";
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
  await expect(changed.locator("blockquote")).toContainText([
    "Fixed pay INR 1,600,000",
    "Variable pay INR 200,000",
    "Total cost to company (CTC) INR 1,800,000",
  ]);
  await page.reload();
  await expect(changed.locator(".comparison")).toContainText("₹18,00,000");
});
test("mobile layout, keyboard entry and second visitor isolation", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const p = await context.newPage();
  await p.goto("/");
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
  await p.getByRole("button", { name: "Verify original", exact: true }).click();
  await expect(p.locator(".submission")).toHaveCount(1);
  const other = await browser.newContext();
  const o = await other.newPage();
  await o.goto("/");
  await o.getByRole("button", { name: "Try demo" }).click();
  await expect(o.locator(".submission")).toHaveCount(0);
  await context.close();
  await other.close();
});
