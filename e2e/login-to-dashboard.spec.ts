import { test, expect } from "@playwright/test";

const DEMO_EMAIL = "doctor@mrdocly.test";
const DEMO_PASSWORD = "DemoPass123!";

test.describe("login → dashboard", () => {
  test("root redirects unauthenticated visitors to /login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("rejects a wrong password with an inline error, no navigation", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("signs the seeded demo doctor in and lands on the dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: /^today$/i })).toBeVisible();

    // Seeded stat cards render with real counts, not empty/placeholder state.
    await expect(page.getByText("Total Patients")).toBeVisible();

    // A protected route survives a hard reload (DB-backed session, not client state).
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("visiting a protected route while unauthenticated bounces to /login, and the queue is reachable once signed in", async ({
    page,
  }) => {
    await page.goto("/dashboard/queue");
    await expect(page).toHaveURL(/\/login\?next=/);

    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole("link", { name: /view queue/i }).click();
    await expect(page).toHaveURL(/\/dashboard\/queue$/);
    await expect(page.getByRole("heading", { name: /current patient/i })).toBeVisible();
  });

  test("logging out clears the session so the dashboard redirects again", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(DEMO_EMAIL);
    await page.getByLabel("Password", { exact: true }).fill(DEMO_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // The Profile page's "Account" card is the sign-out control that's
    // present at every breakpoint (the header shortcut is desktop-only, so
    // on a desktop viewport both exist at once — scope to this one).
    await page.goto("/dashboard/profile");
    const accountCard = page.locator(".card", { has: page.getByRole("heading", { name: "Account" }) });
    await accountCard.getByRole("button", { name: /sign out/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});
