import { runMockedAnalysis } from "./fixtures/analysis";
import { expect, test } from "@playwright/test";
import { openUpload } from "./fixtures/upload";

declare global {
  interface Window {
    counterFrames: number[];
  }
}

test("dashboard reveals on entry, then stays settled after scrolling and rerenders", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  // Record rendered frames from before hydration so this also catches a static counter.
  await page.addInitScript(() => {
    const frames: number[] = [];
    window.counterFrames = frames;
    function sample() {
      const counter = document.querySelector(".stat-1 strong [aria-hidden]");
      if (counter) frames.push(parseInt(counter.textContent || "", 10));
      if (frames.length < 240) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await runMockedAnalysis(page);
  const counter = page.locator(".stat-1 strong [aria-hidden]");
  await expect
    .poll(() =>
      page.evaluate(() => window.counterFrames.some((n) => n > 0 && n < 72)),
    )
    .toBe(true);
  await expect(counter).toHaveText("72%");
  const row = page.locator(".workspace-actions-card").last();
  await expect(row).toHaveCSS("opacity", "0");
  await row.scrollIntoViewIfNeeded();
  await expect(row).toHaveCSS("opacity", "1");
  await page.locator(".donut-sweep").scrollIntoViewIfNeeded();
  await expect(page.locator(".donut-sweep")).toHaveCSS("--sweep", "360deg");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(row).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Appearance preferences" }).click();
  await page.getByRole("menuitemradio", { name: "botanical" }).click();
  await expect(counter).toHaveText("72%");
  await expect(row).toHaveCSS("opacity", "1");
});

test("reduced motion exposes final values and offscreen content immediately", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await runMockedAnalysis(page);
  await expect(page.locator(".stat-1 strong [aria-hidden]")).toHaveText("72%");
  await expect(page.locator(".workspace-actions-card").last()).toHaveCSS(
    "opacity",
    "1",
  );
  await expect(page.locator(".bar-track i").first()).toHaveCSS(
    "transform",
    "none",
  );
  await expect(page.locator(".donut-sweep")).toHaveCSS("mask-image", "none");
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.click();
  await expect(page.getByRole("dialog")).toHaveCSS("transform", "none");
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});

test("sidebar and drawer use their specified durations and restore focus", async ({
  page,
}) => {
  await page.goto("/dashboard/analyze");
  const shell = page.locator(".shell");
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect(shell).toHaveCSS("transition-duration", "0.4s");
  await expect(page.locator(".desktop-sidebar")).toHaveCSS("width", "76px");
  await page.setViewportSize({ width: 390, height: 844 });
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toHaveCSS("transition-duration", /0\.45s/);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.click();
  await expect(drawer).toBeVisible();
  await drawer.getByRole("link", { name: "Overview" }).click();
  await expect(
    page.getByRole("heading", { name: "Workspace overview" }),
  ).toBeVisible();
});
test("file changes crossfade and keep the native picker available", async ({
  page,
}) => {
  await openUpload(page);
  const input = page.locator("input[type=file]");
  await input.setInputFiles({
    name: "sample.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7"),
  });
  await expect(
    page.locator(".file-summary").filter({ hasText: "sample.pdf" }),
  ).toHaveCSS("opacity", "1");
  const button = page.getByRole("button", { name: "Remove file" });
  await button.click();
  await expect(
    page.getByRole("button", { name: "Browse files" }),
  ).toBeFocused();
  await expect(page.locator(".file-summary[aria-hidden=true]")).toContainText(
    "sample.pdf",
  );
  await expect(page.locator(".file-summary")).toHaveCount(1);
  await expect(page.locator(".file-summary")).toContainText(
    "Drop your resume here",
  );
});
test("compatibility bars grow to the displayed values when their tracks enter view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 600 });
  await runMockedAnalysis(page);
  const track = page.locator(".bar-track").first();
  const fill = track.locator("i");
  await expect(fill).toHaveCSS("transform", "matrix(0, 0, 0, 1, 0, 0)");
  const growth = track.evaluate(async (el) => {
    const fill = el.querySelector("i")!;
    const start = performance.now();
    let intermediate = false;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    while (performance.now() - start < 4000) {
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      const scale = new DOMMatrix(getComputedStyle(fill).transform).a;
      if (scale > 0 && scale < 1) intermediate = true;
      if (scale === 1) return intermediate;
    }
    return false;
  });
  expect(await growth).toBe(true);
  await expect(fill).toHaveCSS("transform", "none");
});
