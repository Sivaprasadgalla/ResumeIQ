import { chromium, firefox, webkit } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const origin = process.env.SMOKE_ORIGIN ?? "http://127.0.0.1:3264";
if (new URL(origin).hostname !== "127.0.0.1")
  throw new Error("Use the local synthetic test server.");
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  if (process.env.SMOKE_BROWSER && process.env.SMOKE_BROWSER !== name) continue;
  const browser = await engine.launch({ timeout: 20000 });
  try {
    const record = name === "chromium";
    if (record) await mkdir("docs/demo", { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      ...(record
        ? {
            recordVideo: {
              dir: "test-results/video",
              size: { width: 1280, height: 800 },
            },
          }
        : {}),
    });
    context.setDefaultTimeout(15000);
    const page = await context.newPage();
    await page.goto(origin + "/dashboard");
    await page
      .getByRole("link", { name: "Cover letters", exact: true })
      .first()
      .click();
    await page
      .getByLabel("Your draft")
      .fill(
        "Dear hiring team,\n\nI build accessible interfaces with TypeScript. I would welcome the opportunity to discuss the role.\n\nKind regards,\nAlex",
      );
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "Cover letters", exact: true })
      .click();
    assert.match(
      await page.getByLabel("Your draft").inputValue(),
      /TypeScript/,
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const video = page.video();
    await context.close();
    if (video) await video.saveAs("docs/demo/workspace.webm");
    console.log(
      name + " desktop navigation, mobile drawer and letter edit passed",
    );
  } finally {
    await browser.close();
  }
}
