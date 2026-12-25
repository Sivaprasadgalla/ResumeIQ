import { expect, test } from "@playwright/test";
import { mockReport, runMockedAnalysis } from "./fixtures/analysis";

test("starting over asks before discarding a letter", async ({ page }) => {
  await page.goto("/dashboard/cover-letter");
  const draft = page.getByLabel("Your draft");
  const nav = page
    .getByRole("navigation", { name: "Workspace navigation" })
    .first();
  const start = nav.getByRole("link", { name: "New analysis" });
  await expect(async () => {
    await draft.fill("My own letter.");
    await expect(page.getByText("3 words")).toBeVisible({ timeout: 500 });
  }).toPass();

  const messages: string[] = [];
  page.once("dialog", (dialog) => {
    messages.push(dialog.message());
    void dialog.dismiss();
  });
  await start.click();
  expect(messages).toEqual([expect.stringContaining("cover letter")]);
  await expect(page).toHaveURL(/cover-letter$/);
  await expect(draft).toHaveValue("My own letter.");

  page.once("dialog", (dialog) => void dialog.accept());
  await start.click();
  await expect(page).toHaveURL(/analyze$/);
  await nav.getByRole("link", { name: "Cover letters" }).click();
  await expect(draft).toHaveValue("");

  // Nothing is left to lose, so the next click must not ask.
  page.once("dialog", (dialog) => {
    messages.push(dialog.message());
    void dialog.dismiss();
  });
  await start.click();
  await expect(page).toHaveURL(/analyze$/);
  expect(messages).toHaveLength(1);
});

test("clearing results asks before discarding a letter", async ({ page }) => {
  await runMockedAnalysis(page);
  await page.getByRole("link", { name: "Create cover letter" }).click();
  await page.getByLabel("Your draft").fill("My own letter.");
  await page.getByRole("link", { name: "Results", exact: true }).click();
  page.once("dialog", (dialog) => void dialog.dismiss());
  await page.getByRole("button", { name: "Clear results" }).click();
  await expect(
    page.getByRole("heading", { name: mockReport.jobTitle, level: 1 }),
  ).toBeVisible();
});

test("workspace pages have their own titles", async ({ page }) => {
  for (const [path, title] of [
    ["tailored-resume", "Tailored resume"],
    ["cover-letter", "Cover letters"],
    ["history", "Analysis history"],
    ["settings", "Settings"],
    ["history/example", "Saved report"],
  ]) {
    await page.goto("/dashboard/" + path);
    await expect(page).toHaveTitle(title + " · ResumeIQ");
    await expect(
      page.getByRole("navigation", { name: "Breadcrumb" }),
    ).toHaveText("Workspace" + title);
  }
});

test("a single improvement is not plural", async ({ page }) => {
  await runMockedAnalysis(page, {
    ...mockReport,
    suggestions: mockReport.suggestions.slice(0, 1),
  });
  await page.getByRole("link", { name: "Analysis history" }).click();
  await expect(page.getByText("1 matched skill · 1 improvement")).toBeVisible();
});

test("sidebar icons keep their size beside a scrollbar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/dashboard");
  await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>(".desktop-sidebar");
    if (sidebar) sidebar.style.paddingRight = "15px";
  });
  const widths = await page
    .locator(".desktop-sidebar .nav-link > svg:first-child")
    .evaluateAll((icons) =>
      icons.map((icon) => icon.getBoundingClientRect().width),
    );
  expect(widths).toEqual(Array(10).fill(18));
});
