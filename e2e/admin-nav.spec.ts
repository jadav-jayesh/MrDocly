import { test, expect } from "@playwright/test";

const ADMIN_EMAIL = "admin@mrdocly.test";
const ADMIN_PASSWORD = "AdminPass123!";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/admin$/);
}

test.describe("admin nav", () => {
  test("badges the same count Overview reports", async ({ page }, testInfo) => {
    await signIn(page);

    // Read the expected number off the page rather than hardcoding the seed's:
    // admin-flow.spec.ts rejects one of the two seeded pending doctors, so the
    // count depends on run order. The claim under test is that the nav agrees
    // with Overview — which is the whole point of the badge, since it exists so
    // nobody has to open Overview to find out.
    const attention = await page.getByText(/doctors? awaiting verification/).innerText();
    const pending = attention.match(/^(\d+)/)?.[1];
    expect(pending, "Overview should report a pending-verification count").toBeTruthy();

    if (testInfo.project.name === "mobile") {
      // The bar's slots are too narrow for a count, so it degrades to a dot
      // whose accessible name carries the number.
      await expect(
        page.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: /Doctors/ }),
      ).toHaveAccessibleName(new RegExp(`${pending} waiting`));
      return;
    }

    const sidebar = page.locator("aside").getByRole("navigation", { name: "Admin" });
    await expect(sidebar.getByRole("link", { name: /Doctors/ })).toContainText(pending!);
  });

  test("the audit log and the admin's own account are views, and their old routes still land", async ({
    page,
  }) => {
    await signIn(page);

    await page.goto("/admin/audit-log");
    await expect(page).toHaveURL(/\/admin\/oversight\?type=audit/);
    await expect(page.getByRole("columnheader", { name: "Event" })).toBeVisible();
    // The audit tab filters by action, not by the record tables' status.
    await expect(page.getByLabel("Filter by action")).toBeVisible();

    await page.goto("/admin/profile");
    await expect(page).toHaveURL(/\/admin\/settings\?tab=account/);
    await expect(page.getByRole("heading", { name: "Account details" })).toBeVisible();

    // And back to the platform settings, which is the same route with no query.
    await page.getByRole("navigation", { name: "Settings section" }).getByRole("link", { name: "Platform" }).click();
    await expect(page).toHaveURL(/\/admin\/settings$/);
    await expect(page.getByLabel("Support email")).toBeVisible();
  });
});
