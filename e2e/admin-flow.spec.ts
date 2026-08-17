import { test, expect } from "@playwright/test";

const ADMIN_EMAIL = "admin@mrdocly.test";
const ADMIN_PASSWORD = "AdminPass123!";
// Never mutated by any test — read-only assertions (list, filter, the
// reject dialog's validation gate) target her.
const PENDING_DOCTOR_NAME = "Dr. Priya Nair";
// The only test that actually confirms a rejection targets this doctor
// instead — a separate fixture so it can't race the read-only tests above
// when Playwright runs desktop and mobile projects in parallel.
const MUTATION_TARGET_NAME = "Dr. Neha Verma";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe("admin console", () => {
  test("root redirects unauthenticated visitors to /login", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("rejects a wrong password with an inline error, no navigation", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("login is shared across roles: a doctor account signs in fine here but lands on /dashboard, not /admin", async ({ page }) => {
    // doctor@mrdocly.test is a real, valid login — the unified login no
    // longer rejects by role. Role separation happens via the post-login
    // redirect and the route guards, not at the login gate itself.
    await page.goto("/login");
    await page.getByLabel("Email").fill("doctor@mrdocly.test");
    await page.getByLabel("Password", { exact: true }).fill("DemoPass123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("a doctor session cannot reach /admin — bounced back to their own /dashboard", async ({ page }) => {
    // requireAdmin() redirects a non-admin to /login, but the proxy sees an
    // already-authenticated visitor hitting /login and sends them to "/",
    // which the root dispatcher routes to /dashboard for a verified doctor
    // — so the net effect is "sent home," not "dropped at a dead-end login
    // screen."
    await page.goto("/login");
    await page.getByLabel("Email").fill("doctor@mrdocly.test");
    await page.getByLabel("Password", { exact: true }).fill("DemoPass123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("signs the admin in and lands on the overview", async ({ page }) => {
    await login(page);
    await expect(page.getByRole("heading", { name: /overview/i })).toBeVisible();
    // A KPI that is always rendered, unlike the old "Pending Verification"
    // stat — the needs-attention rows only appear when they have a non-zero
    // count, so asserting one of those would pass or fail on seed data.
    await expect(page.getByText("Ready to pay out")).toBeVisible();

    // A protected route survives a hard reload (DB-backed session).
    await page.reload();
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("an admin session cannot reach /dashboard — bounced back to their own /admin", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("visiting a protected route while unauthenticated bounces to /login", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("user management lists the seeded pending doctor and its filter works", async ({ page }) => {
    await login(page);
    await page.goto("/admin/users");
    await expect(page.getByText(PENDING_DOCTOR_NAME)).toBeVisible();

    await page.getByLabel("Filter users").selectOption("verified");
    await expect(page).toHaveURL(/filter=verified/);
    await expect(page.getByText("Dr. Chetan Shah")).toBeVisible();
  });

  test("reject dialog keeps the confirm button disabled until the reason is long enough", async ({ page }) => {
    await login(page);
    await page.goto("/admin/users");
    const row = page.locator("tr", { hasText: PENDING_DOCTOR_NAME });
    await row.getByRole("button", { name: /reject/i }).click();

    const confirmButton = page.getByRole("button", { name: /confirm rejection/i });
    await expect(confirmButton).toBeDisabled();

    await page.getByLabel("Rejection reason").fill("too short");
    await expect(confirmButton).toBeDisabled();
    await expect(page.getByText(/more characters needed/i)).toBeVisible();

    await page.getByLabel("Rejection reason").fill("Registration number couldn't be verified.");
    await expect(confirmButton).toBeEnabled();

    // Close without confirming — this test only checks the validation gate,
    // not the mutation itself (see the dedicated reject-flow test below,
    // which runs on a single project to avoid two workers racing the same
    // seeded row).
    await page.keyboard.press("Escape");
  });

  test("rejecting a pending doctor updates their status and logs the reason (single-project: mutates a dedicated seeded row)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "mutates a shared seeded row — run once, not per-viewport");

    await login(page);
    await page.goto("/admin/users");
    const row = page.locator("tr", { hasText: MUTATION_TARGET_NAME });
    await row.getByRole("button", { name: /reject/i }).click();
    await page.getByLabel("Rejection reason").fill("Registration number couldn't be verified against records.");
    await page.getByRole("button", { name: /confirm rejection/i }).click();

    // Radix Toast renders both the visible toast and a duplicate aria-live
    // announcement for screen readers — .first() picks the visible one.
    await expect(page.getByText(new RegExp(`Rejected ${MUTATION_TARGET_NAME}`)).first()).toBeVisible();
    // Once rejected, the row's Verify/Reject actions disappear (state
    // machine only allows them from "pending") but the row itself still
    // shows in the default "all users" view — assert the badge, not
    // absence, since this page never drops rejected users from view.
    await expect(row.getByText("Rejected")).toBeVisible();
    await expect(row.getByRole("button", { name: /reject/i })).toHaveCount(0);

    await page.goto("/admin/audit-log");
    // The audit log accumulates permanently across every run/reseed (by
    // design — it's a history, not a fixture) so a repeat test run can
    // leave more than one matching row here; .first() is correct, not a
    // workaround.
    await expect(page.getByText(new RegExp(`Rejected ${MUTATION_TARGET_NAME}`)).first()).toBeVisible();
  });

  test("users page blocks self-deactivation and shows the (you) marker", async ({ page }) => {
    await login(page);
    await page.goto("/admin/users");

    const selfRow = page.locator("tr", { hasText: ADMIN_EMAIL });
    await expect(selfRow.getByText("(you)")).toBeVisible();
    await expect(selfRow.getByRole("button", { name: /deactivate/i })).toBeDisabled();
  });

  test("signing out clears the session so the console redirects again", async ({ page }) => {
    await login(page);
    await page.getByRole("button", { name: /sign out/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});
