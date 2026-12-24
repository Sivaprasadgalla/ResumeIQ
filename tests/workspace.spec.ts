import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { openUpload } from "./fixtures/upload";
const viewports = [
  [1920, 1080],
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 800],
] as const;
async function capture(page: Page, name: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  const dir =
    width === 1440 || width === 390
      ? "docs/screenshots"
      : "test-results/viewports";
  await mkdir(dir, { recursive: true });
  await page.screenshot({
    path: `${dir}/${name}-${width}.png`,
    fullPage: true,
    animations: "disabled",
  });
}
for (const [width, height] of viewports) {
  test(`dashboard and upload at ${width} × ${height}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const [route, name, title] of [
      ["/dashboard", "dashboard", "Workspace overview"],
      ["/dashboard/analyze", "upload", "New analysis"],
    ]) {
      await page.goto(route);
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
      if (name === "dashboard") {
        await expect(
          page.getByRole("heading", { name: "Your workspace is ready" }),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await capture(page, name, width);
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(
        axe.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}
test("real workspace, legacy URLs, collapse, and mobile drawer", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Launch workspace" }).click();
  await expect(
    page.getByRole("heading", { name: "Your workspace is ready" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/empty.png" });
  await page.goto("/dashboard?view=sample");
  await expect(
    page.getByRole("heading", { name: "Your workspace is ready" }),
  ).toBeVisible();
  await expect(page.locator(".stat-1")).toHaveCount(0);
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(
    page.getByRole("button", { name: "Expand sidebar" }),
  ).toBeVisible();
  await page.screenshot({ path: "test-results/collapsed.png" });
  await page.getByRole("link", { name: "Cover letters" }).click();
  await expect(
    page.getByRole("heading", { name: "Cover letters" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.screenshot({ path: "test-results/drawer.png" });
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "New analysis" })
    .click();
  await expect(
    page.getByRole("heading", { name: "New analysis" }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
async function choose(page: Page, value: string) {
  await page.getByRole("button", { name: "Appearance preferences" }).click();
  await page.getByRole("menuitemradio", { name: value, exact: true }).click();
}
test("palettes and appearance persist and follow the system", async ({
  page,
}) => {
  await page.goto("/dashboard");
  const html = page.locator("html");
  for (const theme of ["dark", "light"]) {
    await choose(page, theme);
    await expect(html).toHaveClass(new RegExp(theme));
    for (const palette of ["botanical", "warm", "lavender", "neutral"]) {
      await choose(page, palette);
      await expect(html).toHaveAttribute("data-palette", palette);
      await page.reload();
      await expect(html).toHaveAttribute("data-palette", palette);
      await expect(html).toHaveClass(new RegExp(theme));
      // Compare settled colours after the last staggered card has appeared.
      await expect(page.locator(".empty")).toHaveCSS("opacity", "1");
      await page.screenshot({ path: `test-results/${theme}-${palette}.png` });
      const result = await new AxeBuilder({ page })
        .withRules(["color-contrast"])
        .analyze();
      expect(
        result.violations.map((v) => v.nodes.map((n) => n.target)),
      ).toEqual([]);
    }
  }
  await choose(page, "system");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveClass(/light/);
});
test("form validates, replaces, removes, and checks a dropped PDF locally", async ({
  page,
}) => {
  await openUpload(page);
  const input = page.getByLabel("Resume PDF", { exact: true });
  const analyze = page.getByRole("button", { name: "Analyse resume" });
  await analyze.click();
  await expect(
    page.getByText("Choose a resume PDF before continuing."),
  ).toBeVisible();
  await expect(
    page.getByText("Paste the job description before continuing."),
  ).toBeVisible();
  for (const [name, mimeType, buffer, error] of [
    ["resume.txt", "text/plain", Buffer.from("text"), "ending in .pdf"],
    [
      "bad.pdf",
      "application/pdf",
      Buffer.from("plain text"),
      "lacks a PDF header",
    ],
    ["empty.pdf", "application/pdf", Buffer.alloc(0), "file is empty"],
    [
      "large.pdf",
      "application/pdf",
      Buffer.alloc(4 * 1024 * 1024 + 1),
      "exceeds 4 MB",
    ],
  ] as const) {
    await input.setInputFiles({ name, mimeType, buffer });
    await expect(
      page.getByRole("alert").filter({ hasText: error }),
    ).toBeVisible();
  }
  const maxPdf = Buffer.alloc(4 * 1024 * 1024);
  maxPdf.write("%PDF-1.7");
  const picker = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Browse files" }).click();
  await (
    await picker
  ).setFiles({
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: maxPdf,
  });
  await expect(page.getByText("4.0 MB")).toBeVisible();
  const replace = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace file" }).click();
  await (
    await replace
  ).setFiles({
    name: "another.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7"),
  });
  await expect(page.getByText("another.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Remove file" }).click();
  await expect(page.getByText("another.pdf")).toHaveCount(0);
  await page.locator(".dropzone").evaluate(
    (el, bytes) => {
      const dt = new DataTransfer();
      dt.items.add(
        new File([new Uint8Array(bytes)], "dropped.pdf", {
          type: "application/pdf",
        }),
      );
      el.dispatchEvent(
        new DragEvent("drop", { bubbles: true, dataTransfer: dt }),
      );
    },
    Array.from(readFileSync("tests/fixtures/resume.pdf")),
  );
  await expect(page.getByText("dropped.pdf")).toBeVisible();
  const jd = page.getByRole("textbox", { name: "Job description" });
  await jd.fill("   ");
  await analyze.click();
  await expect(
    page.getByText("Paste the job description before continuing."),
  ).toBeVisible();
  await jd.fill("A".repeat(15000));
  await expect(page.getByText(/Character limit reached/)).toBeVisible();
  const submissions: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") submissions.push(r.url());
  });
  await analyze.click();
  await expect(
    page.getByText("Confirm external processing before analysing."),
  ).toBeVisible();
  expect(submissions).toEqual([]);
  await page.reload();
  await expect(jd).toHaveValue("");
  await expect(page.getByText("dropped.pdf")).toHaveCount(0);
});
