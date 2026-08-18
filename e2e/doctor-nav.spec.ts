import { test, expect } from "@playwright/test";

const DEMO_EMAIL = "doctor@mrdocly.test";
const DEMO_PASSWORD = "DemoPass123!";

/**
 * The doctor nav is five entries: consultations and reviews became views of
 * Appointments and Profile rather than entries of their own. Both old routes
 * stay reachable — they were in the sidebar for months, so they are in
 * bookmarks.
 */
test("consultations and reviews are views, and their old routes still land", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/dashboard$/);

  await page.goto("/dashboard/consultations");
  await expect(page).toHaveURL(/\/dashboard\/patients\?type=consultations/);
  await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
  // "Prescription" rather than "Diagnosis": that column is hidden below md,
  // so asserting on it would pass on desktop and fail on a phone.
  await expect(page.getByRole("columnheader", { name: "Prescription" })).toBeVisible();

  await page.goto("/dashboard/reviews");
  await expect(page).toHaveURL(/\/dashboard\/profile\?tab=reviews/);
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();

  // The tab switches back to the practice details, which is the same route
  // with no query — a doctor should never end up on a URL they can't leave.
  await page.getByRole("navigation", { name: "Profile section" }).getByRole("link", { name: "Profile" }).click();
  await expect(page).toHaveURL(/\/dashboard\/profile$/);
  await expect(page.getByLabel("Full name")).toBeVisible();
});
