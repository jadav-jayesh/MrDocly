import { test, expect } from "@playwright/test";

const ADMIN_EMAIL = "admin@mrdocly.test";
const ADMIN_PASSWORD = "AdminPass123!";

/**
 * Seeded, held by no doctor, and — unlike "ENT" — not a substring of another
 * row ("Dentist", "mental health"), which a row locator would match too.
 */
const TARGET = "Orthopedics";

async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

test.describe("specialty catalogue", () => {
  test("lists the catalogue with its symptom keywords and who holds each specialty", async ({ page }) => {
    await login(page);
    await page.goto("/admin/settings?tab=specialties");

    const row = page.locator("tr", { hasText: "Cardiology" });
    await expect(row).toContainText("chest pain");
    // The count is what turns retiring into a decision rather than a click.
    await expect(row).toContainText("doctor");

    // A specialty with no keywords is called out rather than left blank: it
    // is pickable but can never be auto-suggested on WhatsApp, and that is
    // the easiest thing on this screen to leave out by accident.
    await expect(page.locator("tr", { hasText: "General Physician" })).toContainText(
      "Not auto-suggested on WhatsApp",
    );
  });

  /**
   * A browser test because the bug it exists for could only happen in a
   * browser: react-hook-form hands the form the resolver's OUTPUT, so the
   * client posts `keywords` as a parsed array while the Server Action
   * re-parses expecting the textarea's raw string. Every unit test passed —
   * they call the action with a string, which is a shape the browser never
   * sends — and the admin got "Expected string, received array" under a
   * textarea that looked perfectly fine.
   */
  test("saves edited keywords round-trip, the shape the browser actually posts (single-project: mutates shared state)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "mutates the shared catalogue — run once, not per-viewport");

    await login(page);
    await page.goto("/admin/settings?tab=specialties");

    const row = page.locator("tr", { hasText: "Psychiatry" });
    await row.getByRole("button", { name: "Edit Psychiatry" }).click();
    const keywords = page.getByLabel("Symptom keywords");
    const original = await keywords.inputValue();

    await keywords.fill(`${original}\nPanic Attack`);
    await page.getByRole("button", { name: "Save changes" }).click();
    // Lowercased on the way in, because matching lowercases the patient's text.
    await expect(row).toContainText("panic attack");

    await row.getByRole("button", { name: "Edit Psychiatry" }).click();
    await page.getByLabel("Symptom keywords").fill(original);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(row).not.toContainText("panic attack");
  });

  test("retiring a specialty removes it from the doctor pickers, and reactivating brings it back (single-project: mutates shared state)", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "mutates the shared catalogue — run once, not per-viewport");

    await login(page);

    // The whole point of the catalogue being a table: this round-trip used to
    // require editing SPECIALTIES in src/lib/validation/auth.ts and deploying.
    await page.goto("/admin/users");
    await page.getByRole("button", { name: /add doctor/i }).click();
    await expect(page.getByLabel("Specialty")).toContainText(TARGET);
    await page.keyboard.press("Escape");

    await page.goto("/admin/settings?tab=specialties");
    await page.locator("tr", { hasText: TARGET }).getByRole("button", { name: `Retire ${TARGET}` }).click();
    await page.getByRole("button", { name: "Retire", exact: true }).click();
    await expect(page.locator("tr", { hasText: TARGET })).toContainText("Inactive");

    await page.goto("/admin/users");
    await page.getByRole("button", { name: /add doctor/i }).click();
    await expect(page.getByLabel("Specialty")).not.toContainText(TARGET);
    await page.keyboard.press("Escape");

    await page.goto("/admin/settings?tab=specialties");
    await page.locator("tr", { hasText: TARGET }).getByRole("button", { name: `Reactivate ${TARGET}` }).click();
    await expect(page.locator("tr", { hasText: TARGET })).toContainText("Active");

    await page.goto("/admin/users");
    await page.getByRole("button", { name: /add doctor/i }).click();
    await expect(page.getByLabel("Specialty")).toContainText(TARGET);
  });
});
