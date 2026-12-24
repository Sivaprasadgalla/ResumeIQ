import { expect, type Page } from "@playwright/test";

/**
 * Opens the upload page and waits until its controls respond. A file chosen
 * before React hydrates the server-rendered input is silently ignored.
 */
export async function openUpload(page: Page) {
  await page.goto("/dashboard/analyze");
  await expect(async () => {
    const chooser = page.waitForEvent("filechooser", { timeout: 1000 });
    await Promise.all([
      chooser,
      page.getByRole("button", { name: "Browse files" }).click(),
    ]);
  }).toPass({ timeout: 20000 });
}
