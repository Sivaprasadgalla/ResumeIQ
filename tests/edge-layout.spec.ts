import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { runMockedAnalysis, mockReport } from "./fixtures/analysis";
import { openUpload } from "./fixtures/upload";

test("long report labels and upload feedback stay within the viewport", async ({
  page,
}) => {
  test.setTimeout(90000);
  const dir = "docs/screenshots/release/states";
  await mkdir(dir, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openUpload(page);
  let resume!: () => void;
  const pending = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/api/v1/resume/parse", async (route) => {
    await pending;
    await route.fulfill({
      status: 503,
      json: {
        error: {
          code: "busy",
          message: "PDF processing is busy. Retry shortly.",
        },
      },
    });
  });
  await page
    .locator("input[type=file]")
    .setInputFiles("tests/fixtures/resume.pdf");
  await expect(page.getByText("Extracting text…")).toBeVisible();
  const widths = [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
    [844, 390],
  ];
  async function check(name: string) {
    for (const [width, height] of widths) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        )
        .toBe(true);
      if (width === 390 || width === 1440)
        await page.screenshot({
          path: dir + "/" + name + "-" + width + ".png",
          fullPage: true,
        });
    }
  }
  await check("parsing");
  resume();
  await expect(
    page.getByRole("button", { name: "Retry processing" }),
  ).toBeVisible();
  await check("parse-error");
  await page.unroute("**/api/v1/resume/parse");
  const report = structuredClone(mockReport);
  report.jobTitle =
    "Multidisciplinary engineering and accessibility specialist "
      .repeat(3)
      .slice(0, 160);
  report.requirements[0].name = "Interoperability".repeat(10);
  report.suggestions[0].improved =
    "Implemented accessible components and documented integration patterns. ".repeat(
      8,
    );
  await runMockedAnalysis(page, report);
  await check("long-results");
  await page.getByRole("link", { name: "Explore all 5 requirements" }).click();
  await expect(
    page.getByRole("heading", { name: "Skill insights", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".skill-card").first()).toBeVisible();
  await check("long-skills");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page
    .getByRole("link", { name: "Resume optimizer", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Resume optimizer", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy improvement" }).first(),
  ).toBeVisible();
  await check("long-optimizer");
});
