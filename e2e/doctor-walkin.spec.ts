import { test, expect } from "@playwright/test";

const DEMO_EMAIL = "doctor@mrdocly.test";
const DEMO_PASSWORD = "DemoPass123!";

/**
 * This spec writes real appointments (that is the feature). Each run uses a
 * unique name so repeated runs never collide on a locator; `npm run db:seed`
 * clears them, since it deletes the demo doctor's appointments first.
 */
test("a walk-in patient joins today's queue and the appointments list", async ({ page }, testInfo) => {
  const patient = `Walk In ${Date.now()}${testInfo.workerIndex}`;

  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard$/);

  await page.goto("/dashboard/queue");
  await page.getByRole("button", { name: /add walk-in/i }).click();

  // Phone is required — the patient's identity in a product where patients
  // have no account. A blank one must not reach the server.
  await page.getByLabel("Patient name").fill(patient);
  await page.getByRole("button", { name: /add to queue/i }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.getByLabel("Phone number").fill("+91 90000 11111");
  await page.getByLabel("Age").fill("39");
  await page.getByLabel("Chief complaint").fill("Fever since morning");
  await page.getByRole("button", { name: /add to queue/i }).click();

  // Lands in today's queue immediately — no slot, no payment step.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("body")).toContainText(patient);

  // And is a normal appointment everywhere else, tagged as a walk-in.
  await page.goto("/dashboard/patients");
  const row = page.getByRole("row", { name: new RegExp(patient) });
  await expect(row).toContainText("Walk-in");
  await expect(row).toContainText("Confirmed");
});
