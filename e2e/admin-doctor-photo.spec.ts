import { test, expect } from "@playwright/test";
import path from "path";

/**
 * Admins could not set a doctor's photo at all: the only upload action ran
 * `requireDoctorAccount()`, and the control was hidden outside the doctor's
 * own profile — so a doctor onboarded over the phone had a live public
 * listing and no way for anyone but them to give it a face.
 *
 * Writes a real file under public/uploads/doctors (gitignored) and changes
 * one seeded doctor's photoUrl; `npm run db:seed` puts the row back.
 */
test("an admin can set a doctor's profile photo", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@mrdocly.test");
  await page.getByLabel("Password", { exact: true }).fill("AdminPass123!");
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/admin$/);

  await page.goto("/admin/users");
  await page.locator('a[href^="/admin/doctors/"]').first().click();
  await page.waitForURL(/\/admin\/doctors\//);

  await expect(page.getByRole("button", { name: /change this doctor's photo/i })).toBeVisible();
  await page.setInputFiles('input[type="file"]', path.join(process.cwd(), "public", "brand", "auth-right.webp"));
  await expect(page.getByText(/photo updated/i)).toBeVisible({ timeout: 15000 });
  const after = await page.locator("img.size-16").first().getAttribute("src");
  expect(after).toContain("/uploads/doctors/");
});
