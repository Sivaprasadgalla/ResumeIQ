import { mkdir, writeFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { runMockedAnalysis } from "./fixtures/analysis";
const sizes = [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [430, 932],
  [390, 844],
  [360, 800],
  [320, 568],
  [844, 390],
] as const;
const root = "docs/screenshots/release";
test("all workspace and public routes across viewport sizes", async ({
  page,
}) => {
  test.setTimeout(300000);
  await mkdir(root, { recursive: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const overflow: string[] = [];
  const scans: string[] = [];
  async function inspect(name: string, axe = false) {
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("body")).not.toContainText(
      /[\uFFFD]|\u00C3[\u0080-\u00BF]|\u00E2\u20AC|\u00C2\u00B7/u,
    );
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      const extra = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      if (extra > 1) overflow.push(name + " " + width + "px +" + extra);
      if ([1440, 390, 768].includes(width))
        await page.screenshot({
          path: root + "/" + name + "-" + width + ".png",
          fullPage: true,
          animations: "disabled",
        });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    if (axe) {
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      for (const v of result.violations)
        scans.push(
          name +
            " " +
            v.id +
            " " +
            v.nodes.map((n) => n.target.join(",")).join(" "),
        );
    }
  }
  for (const [name, path] of Object.entries({
    landing: "/",
    empty: "/dashboard",
    upload: "/dashboard/analyze",
    privacy: "/privacy",
    "not-found": "/absent-page",
    settings: "/dashboard/settings",
    history: "/dashboard/history",
    "empty-letter": "/dashboard/cover-letter",
    "empty-tailored": "/dashboard/tailored-resume",
  })) {
    await page.goto(path);
    await inspect(
      name,
      [
        "landing",
        "privacy",
        "settings",
        "history",
        "empty-letter",
        "empty-tailored",
      ].includes(name),
    );
  }
  await page.goto("/dashboard/history");
  await runMockedAnalysis(page);
  await inspect("results");
  async function nav(label: string, route: string) {
    await page.getByRole("link", { name: label, exact: true }).first().click();
    await page.waitForURL("**/" + route);
  }
  await nav("Skill insights", "skills");
  await inspect("skills");
  await nav("Resume optimizer", "optimizer");
  await inspect("optimizer");
  await nav("Cover letters", "cover-letter");
  await page
    .getByLabel("Your draft")
    .fill(
      "Dear hiring team,\n\nI bring experience building accessible design systems. I would welcome the opportunity to discuss this role.\n\nKind regards,\nAlex",
    );
  await inspect("letter", true);
  await nav("Analysis history", "history");
  await inspect("saved-history");
  await nav("Open report", "mock-analysis-phase4");
  await inspect("saved-report", true);
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await inspect("real-workspace");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.screenshot({ path: root + "/drawer-390.png" });
  await page.keyboard.press("Escape");
  await writeFile(
    "test-results/responsive-audit.json",
    JSON.stringify({ sizes, overflow, scans }, null, 2),
  );
  expect(overflow).toEqual([]);
  expect(scans).toEqual([]);
});
test("production navigation timings", async ({ page }) => {
  await page.goto("/dashboard");
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => ({
    navigation: performance.getEntriesByType("navigation")[0].toJSON(),
    resources: performance.getEntriesByType("resource").map((entry) => ({
      kind: (entry as PerformanceResourceTiming).initiatorType,
      bytes: (entry as PerformanceResourceTiming).transferSize,
    })),
  }));
  await writeFile(
    "test-results/navigation-timing.json",
    JSON.stringify(metrics, null, 2),
  );
});
