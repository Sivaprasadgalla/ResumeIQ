import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { runMockedAnalysis, encodeSse, mockReport } from "./fixtures/analysis";
import { openUpload } from "./fixtures/upload";
const analysisEndpoint = "/api/v1/analysis";
test("analysis redirects to results, powers skills/optimizer/workspace, and passes accessibility", async ({
  page,
  browser,
}) => {
  await mkdir("docs/screenshots", { recursive: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });

  await runMockedAnalysis(page);

  await expect(
    page.getByRole("heading", { name: "Senior Product Designer", level: 1 }),
  ).toBeVisible();
  await expect(
    page.getByText("Evidence checked", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("72%").first()).toBeVisible();
  await expect(page.getByText("N/A", { exact: true })).toBeVisible();
  await expect(page.locator(".recharts-pie-sector").first()).toBeAttached();

  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "docs/screenshots/results-light-1440.png",
    fullPage: true,
    animations: "disabled",
  });

  const resultsAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(resultsAxe.violations).toEqual([]);

  // Verify the report survives client navigation to the overview.
  await page.getByRole("link", { name: "Workspace overview" }).click();
  await page.waitForURL("**/dashboard");
  await expect(page.getByText("Active in-memory analysis")).toBeVisible();
  await expect(page.getByText("Recent analyses")).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/workspace-real-1440.png",
    fullPage: true,
    animations: "disabled",
  });

  await expect(page.getByText("72%", { exact: true }).first()).toBeVisible();

  // Navigate to Skill insights and test search, filters, and evidence toggles.
  await page.getByRole("link", { name: "Skill gap analysis" }).click();
  await page.waitForURL("**/dashboard/skills");
  await expect(
    page.getByRole("heading", { name: "Skill insights", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Showing 5 of 5 evaluated requirements"),
  ).toBeVisible();
  // Required not-evidenced gap ("GraphQL") should be prioritized first and expanded.
  await expect(page.locator(".skill-card h3").first()).toHaveText("GraphQL");
  await page.screenshot({
    path: "docs/screenshots/skills-1440.png",
    fullPage: true,
    animations: "disabled",
  });

  await page.getByLabel("Match status").selectOption("partial");
  await expect(
    page.getByText("Showing 2 of 5 evaluated requirements"),
  ).toBeVisible();
  await page.getByLabel("Search requirements").fill("nonexistent-skill");
  await expect(
    page.getByRole("heading", { name: "No matching requirements" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).last().click();
  await expect(
    page.getByText("Showing 5 of 5 evaluated requirements"),
  ).toBeVisible();

  const toggle = page.getByRole("button", { name: "View evidence" }).first();
  await toggle.click();
  await expect(
    page.getByText("Supporting resume quote:").first(),
  ).toBeVisible();

  const skillsAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(skillsAxe.violations).toEqual([]);

  // Navigate to Resume optimizer and verify copy and review progress.
  await page.getByRole("link", { name: "Resume optimizer" }).first().click();
  await page.waitForURL("**/dashboard/optimizer");
  await expect(
    page.getByRole("heading", { name: "Resume optimizer", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/optimizer-1440.png",
    fullPage: true,
    animations: "disabled",
  });

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy improvement" }).first().click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();

  await page.getByRole("button", { name: "Copy all improvements" }).click();
  await expect(page.getByRole("button", { name: "Copied all" })).toBeVisible();

  await page.getByRole("button", { name: "Mark as reviewed" }).first().click();
  await expect(page.getByText("1 of 2 reviewed")).toBeVisible();

  const optAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(optAxe.violations).toEqual([]);

  // A refresh clears review marks but brings back the saved report.
  await page.reload();
  await expect(page.getByText("0 of 2 reviewed")).toBeVisible();
  await page.goto("/dashboard/results");
  await expect(
    page.getByRole("heading", { name: "Senior Product Designer", level: 1 }),
  ).toBeVisible();

  // A browser with no saved report shows the empty state.
  const empty = await (await browser.newContext()).newPage();
  await empty.setViewportSize({ width: 1440, height: 900 });
  await empty.goto("/dashboard/optimizer");
  await expect(
    empty.getByRole("heading", {
      name: "No optimization suggestions available",
    }),
  ).toBeVisible();
  await empty.goto("/dashboard/results");
  await expect(
    empty.getByRole("heading", { name: "No active analysis in this tab" }),
  ).toBeVisible();
  await empty.screenshot({
    path: "docs/screenshots/results-empty-1440.png",
    fullPage: true,
    animations: "disabled",
  });
  await empty.context().close();
});

test("supports dark mode, palettes, responsive viewports, and mobile screenshots", async ({
  page,
}) => {
  await mkdir("docs/screenshots", { recursive: true });
  await page.emulateMedia({
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await runMockedAnalysis(page);

  await page.getByRole("button", { name: "Appearance preferences" }).click();
  await page.getByRole("menuitemradio", { name: "dark" }).click();
  await page.getByRole("button", { name: "Appearance preferences" }).click();
  await page.getByRole("menuitemradio", { name: "botanical" }).click();

  await expect(
    page.locator(".score-ring-value strong [aria-hidden]"),
  ).toHaveText("72%");
  await expect(page.locator(".stat-1 strong [aria-hidden]")).toHaveText("72%");
  await page.locator(".analysis-meta").scrollIntoViewIfNeeded();
  await expect(page.locator(".workspace-actions-card")).toHaveCSS(
    "opacity",
    "1",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: "docs/screenshots/results-dark-1440.png",
    fullPage: true,
    animations: "disabled",
  });

  for (const [width, height] of [
    [1920, 1080],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [360, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const route of [
      "/dashboard/results",
      "/dashboard/skills",
      "/dashboard/optimizer",
    ]) {
      // Client navigation preserves in-memory Zustand state across viewport checks.
      const label =
        route === "/dashboard/results"
          ? "Results"
          : route === "/dashboard/skills"
            ? "Skill insights"
            : "Resume optimizer";
      if (width <= 880) {
        await page.getByRole("button", { name: "Open navigation" }).click();
        await page
          .getByRole("dialog")
          .getByRole("link", { name: label, exact: true })
          .click();
      } else {
        await page
          .getByRole("link", { name: label, exact: true })
          .first()
          .click();
      }
      await page.waitForURL(`**${route}`);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);

      if (width === 390) {
        if (route === "/dashboard/results") {
          await expect(
            page.locator(".score-ring-value strong [aria-hidden]"),
          ).toHaveText("72%");
          await expect(page.locator(".stat-1 strong [aria-hidden]")).toHaveText(
            "72%",
          );
          for (const card of await page.locator("[data-reveal]").all()) {
            await card.scrollIntoViewIfNeeded();
            await expect(card).toHaveCSS("opacity", "1");
          }
          await expect(page.locator(".donut-sweep")).toHaveCSS(
            "--sweep",
            "360deg",
          );
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        const name = route.split("/").pop();
        await page.screenshot({
          path: `docs/screenshots/${name}-390.png`,
          fullPage: true,
          animations: "disabled",
        });
      }
    }
  }
});

test("supports cancellation and retry recovery on analysis errors", async ({
  page,
}) => {
  await openUpload(page);
  await page
    .locator("input[type=file]")
    .setInputFiles("tests/fixtures/resume.pdf");
  await expect(
    page.getByRole("button", { name: "Preview extracted text" }),
  ).toBeVisible({ timeout: 15000 });
  await page
    .getByRole("textbox", { name: "Job description" })
    .fill("Product designer with TypeScript.");
  await page.getByLabel(/Send the contact-masked resume text/).check();

  let releaseCancel!: () => void;
  const held = new Promise<void>((r) => {
    releaseCancel = r;
  });

  await page.route(
    analysisEndpoint,
    async (route) => {
      await held;
      await route.abort().catch(() => {});
    },
    { times: 1 },
  );

  // Listen before clicking: the request can start before the click resolves.
  const analysisRequest = page.waitForRequest((request) =>
    request.url().includes(analysisEndpoint),
  );
  await page.getByRole("button", { name: "Analyse resume" }).click();
  await analysisRequest;
  await page.getByRole("button", { name: "Cancel analysis" }).click();
  releaseCancel();

  await expect(page.getByText("Analysis cancelled.")).toBeVisible();

  await page.route(
    analysisEndpoint,
    (route) =>
      route.fulfill({
        status: 503,
        json: {
          error: {
            code: "provider_unavailable",
            message:
              "The processing service is temporarily unavailable. Retry shortly.",
            retryable: true,
          },
        },
      }),
    { times: 1 },
  );

  await page.getByRole("button", { name: "Retry analysis" }).click();
  await expect(
    page.getByText(
      "The processing service is temporarily unavailable. Retry shortly.",
    ),
  ).toBeVisible();

  await page.route(
    analysisEndpoint,
    (route) =>
      route.fulfill({
        status: 200,
        headers: { "Content-Type": "text/event-stream; charset=utf-8" },
        body: encodeSse([
          { type: "progress", stage: "requesting" },
          { type: "complete", report: mockReport },
        ]),
      }),
    { times: 1 },
  );

  await page.getByRole("button", { name: "Retry analysis" }).click();
  await page.waitForURL("**/dashboard/results");
  await expect(
    page.getByRole("heading", { name: "Senior Product Designer", level: 1 }),
  ).toBeVisible();
});
