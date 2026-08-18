import { test, expect, type Page } from "@playwright/test";

const DEMO_EMAIL = "doctor@mrdocly.test";
const DEMO_PASSWORD = "DemoPass123!";

// Seeded in prisma/seed.ts specifically for these ranges: one booking
// tomorrow, one cancelled booking last week that never became a consultation.
const TOMORROW_PATIENT = "Vikram Desai";
const PAST_PATIENT = "Sunita Rao";
const TODAY_PATIENT = "Meera Shah";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(DEMO_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe("doctor sees appointments beyond today", () => {
  test("the default view is today, and tomorrow's booking is one filter away", async ({ page }) => {
    await signIn(page);
    await page.goto("/dashboard/patients");

    // Asserted against the table rather than the page: the same name can
    // appear in more than one element mid-render, and a strict-mode locator
    // makes that a flake rather than a finding.
    const table = page.getByRole("table");
    await expect(page.getByRole("heading", { name: "Appointments" })).toBeVisible();
    await expect(table).toContainText(TODAY_PATIENT);
    // The regression this guards: a day-scoped query showed nothing else.
    await expect(table).not.toContainText(TOMORROW_PATIENT);

    await page.goto("/dashboard/patients?range=tomorrow");
    await expect(page.getByRole("table")).toContainText(TOMORROW_PATIENT);
  });

  test("past bookings that never became a consultation are still reachable", async ({ page }) => {
    await signIn(page);

    // Cancelled last week: absent from consultation history by definition,
    // since that page reads completed consultations, not appointments.
    await page.goto("/dashboard/patients?range=past&status=all");
    await expect(page.getByRole("table")).toContainText(PAST_PATIENT);
  });

  test("the dashboard's upcoming list looks past midnight and links to the full view", async ({
    page,
  }) => {
    await signIn(page);

    const upcoming = page.locator(".card", {
      has: page.getByRole("heading", { name: /upcoming appointments/i }),
    });
    await expect(upcoming).toContainText(TOMORROW_PATIENT);

    await upcoming.getByRole("link", { name: /view all/i }).click();
    await expect(page).toHaveURL(/range=upcoming/);
    await expect(page.getByRole("table")).toContainText(TOMORROW_PATIENT);
  });

  test("search finds a patient by phone across every date", async ({ page }) => {
    await signIn(page);
    await page.goto("/dashboard/patients?range=all&status=all&q=9810012351");

    const table = page.getByRole("table");
    await expect(table).toContainText(PAST_PATIENT);
    await expect(table).not.toContainText(TODAY_PATIENT);
  });
});
