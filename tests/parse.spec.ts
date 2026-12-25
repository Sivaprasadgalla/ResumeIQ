import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { normalizeText, redactContacts } from "../src/lib/pdf/text";
import {
  validateJob,
  validatePdf,
  prepareInputs,
} from "../src/features/resume/validation";
import { openUpload } from "./fixtures/upload";
const endpoint = "/api/v1/resume/parse";
const fixture = (name: string) =>
  readFileSync("tests/fixtures/" + name + ".pdf");
test("normalize text, preserve skills and validate the job boundary", async () => {
  expect(normalizeText("  A\r\n\r\n\r\n B\u0000\t C ")).toBe("A\n\nB C");
  expect(
    redactContacts("SQL +1 (202) 555-0147 user@example.test 2019–2024"),
  ).toBe("SQL [phone] [email] 2019–2024");
  expect(validateJob(" \n ")).toBeTruthy();
  expect(validateJob("a".repeat(15000))).toBe("");
  expect(validateJob("a".repeat(15001))).toBeTruthy();
  expect(
    await validatePdf(new File([fixture("resume")], "empty.pdf", { type: "" })),
  ).toBe("");
  expect(
    await validatePdf(new File(["invalid"], "empty.pdf", { type: "" })),
  ).toContain("lacks a PDF header");
});
test("parse all pages, preserve source preview and prepare redacted input", async ({
  request,
}) => {
  for (const name of ["resume", "two-pages"]) {
    const r = await request.post(endpoint, {
      multipart: {
        file: {
          name: "sample.pdf",
          mimeType: "application/pdf",
          buffer: fixture(name),
        },
      },
    });
    expect(r.status()).toBe(200);
    expect(r.headers()["cache-control"]).toBe("no-store");
    const doc = await r.json();
    expect(doc.pageCount).toBe(name === "resume" ? 1 : 2);
    expect(doc.characterCount).toBe(doc.text.length);
    expect(doc.text).toContain("TypeScript");
    if (name === "resume") {
      expect(doc.text).toContain("candidate@example.test");
      const prepared = prepareInputs(doc, " Designer ");
      expect(prepared.resumeText).toContain("[email]");
      expect(prepared.resumeText).not.toContain("555-0147");
      expect(prepared.jobDescription).toBe("Designer");
    } else expect(doc.text).toContain("\n\nExperience");
  }
});
test("reject invalid multipart and unsupported documents with safe errors", async ({
  request,
}) => {
  for (const [name, mimeType, buffer, status, code] of [
    ["a.pdf", "application/pdf", Buffer.alloc(0), 400, "invalid_file"],
    [
      "a.pdf",
      "application/pdf",
      fixture("resume").subarray(0, -7),
      422,
      "unreadable",
    ],
    ["a.txt", "text/plain", fixture("resume"), 415, "invalid_file"],
    [
      "a.pdf",
      "application/octet-stream",
      Buffer.from("invalid"),
      415,
      "invalid_file",
    ],
    ["a.pdf", "text/plain", fixture("resume"), 415, "invalid_file"],
    ["a.pdf", "application/pdf", Buffer.from("invalid"), 415, "invalid_file"],
    [
      "a.pdf",
      "application/pdf",
      Buffer.from("%PDF-1.7 invalid"),
      422,
      "unreadable",
    ],
    [
      "a.pdf",
      "application/pdf",
      Buffer.alloc(4 * 1024 * 1024 + 1),
      413,
      "invalid_file",
    ],
    ...(["blank", "image", "locked", "long"] as const).map(
      (n) =>
        [
          "a.pdf",
          "application/pdf",
          fixture(n),
          422,
          {
            blank: "no_text",
            image: "no_text",
            locked: "password",
            long: "text_limit",
          }[n],
        ] as const,
    ),
  ] as const) {
    const r = await request.post(endpoint, {
      multipart: { file: { name, mimeType, buffer } },
    });
    expect(r.status()).toBe(status);
    expect((await r.json()).error.code).toBe(code);
  }
  expect(
    (
      await request.post(endpoint, {
        multipart: {
          file: {
            name: "empty-mime.pdf",
            mimeType: "application/octet-stream",
            buffer: fixture("resume"),
          },
        },
      })
    ).status(),
  ).toBe(200);
  expect(
    (
      await request.post(endpoint, { multipart: { other: "missing" } })
    ).status(),
  ).toBe(400);
  expect(
    (await request.post(endpoint, { data: "not multipart" })).status(),
  ).toBe(415);
});
for (const [width, theme] of [
  [1440, "light"],
  [390, "dark"],
] as const) {
  test("extracted preview at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await openUpload(page);
    await page
      .locator("input[type=file]")
      .setInputFiles("tests/fixtures/two-pages.pdf");
    await expect(page.getByText(/Text extracted · 2 pages/)).toBeVisible();
    await page.getByRole("button", { name: "Preview extracted text" }).click();
    await expect(page.locator("pre")).toContainText("Designed tools");
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations).toEqual([]);
    await page
      .getByRole("textbox")
      .fill("Product designer with TypeScript and accessibility experience.");
    await page.screenshot({
      path: "docs/screenshots/processed-" + width + ".png",
      fullPage: true,
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Hide extracted text" }).click();
    await page.getByRole("button", { name: "Remove file" }).click();
    await expect(page.getByText(/Text extracted/)).toHaveCount(0);
  });
}
test("recover from processing errors and ignore removed in-flight uploads", async ({
  page,
}) => {
  await openUpload(page);
  const input = page.locator("input[type=file]");
  await page.route(
    endpoint,
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: { code: "busy", message: "Retry shortly." } },
      }),
    { times: 1 },
  );
  await input.setInputFiles("tests/fixtures/resume.pdf");
  await expect(
    page.getByRole("alert").filter({ hasText: "Retry shortly." }),
  ).toBeVisible();
  await expect(page.locator(".file-summary").last()).toHaveCSS("opacity", "1");
  const errorAxe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(errorAxe.violations).toEqual([]);
  await page.getByRole("button", { name: "Retry processing" }).click();
  await expect(page.getByText(/Text extracted/)).toBeVisible();
  let release!: () => void;
  const held = new Promise<void>((r) => {
    release = r;
  });
  await page.route(endpoint, async (route) => {
    await held;
    await route.abort().catch(() => {});
  });
  await input.setInputFiles("tests/fixtures/two-pages.pdf");
  await expect(page.getByText("Extracting text…")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Analyse resume" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Remove file" }).click();
  release();
  await expect(
    page.getByRole("button", { name: "Browse files" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry processing" }),
  ).toHaveCount(0);
});
test("drag-and-drop extracts text and replacement supersedes in-flight uploads", async ({
  page,
}) => {
  await page.goto("/dashboard/analyze", { waitUntil: "networkidle" });
  const dropzone = page.locator(".dropzone");
  await dropzone.evaluate((el) => {
    el.dispatchEvent(
      new DragEvent("dragover", { bubbles: true, cancelable: true }),
    );
  });
  await expect(dropzone).toHaveClass(/dragging/);
  await dropzone.evaluate(
    (el, bytes) => {
      const dt = new DataTransfer();
      dt.items.add(
        new File([new Uint8Array(bytes)], "dropped.pdf", {
          type: "",
        }),
      );
      el.dispatchEvent(
        new DragEvent("drop", { bubbles: true, dataTransfer: dt }),
      );
    },
    Array.from(fixture("resume")),
  );
  await expect(page.getByText(/Text extracted · 1 page/)).toBeVisible();
  let releaseFirst!: () => void;
  const firstHeld = new Promise<void>((r) => {
    releaseFirst = r;
  });
  let count = 0;
  await page.route(endpoint, async (route) => {
    count++;
    if (count === 1) {
      await firstHeld;
      await route.fulfill({
        status: 200,
        json: {
          text: "Stale first response",
          redactedText: "Stale first response",
          pageCount: 1,
          characterCount: 20,
          warnings: [],
        },
      });
      return;
    }
    await route.continue();
  });
  const input = page.locator("input[type=file]");
  await input.setInputFiles("tests/fixtures/resume.pdf");
  await expect(page.getByText("Extracting text…")).toBeVisible();
  await expect.poll(() => count).toBe(1);
  await input.setInputFiles("tests/fixtures/two-pages.pdf");
  await expect(page.getByText(/Text extracted · 2 pages/)).toBeVisible();
  releaseFirst();
  await expect(page.getByText("two-pages.pdf")).toBeVisible();
  await expect(page.getByText(/Text extracted · 2 pages/)).toBeVisible();
  await expect(page.locator("#pdf-error")).toHaveCount(0);
});

test("right-aligned dates stay with their job", async ({ request }) => {
  const response = await request.post("/api/v1/resume/parse", {
    multipart: {
      file: {
        name: "side-dates.pdf",
        mimeType: "application/pdf",
        buffer: fixture("side-dates"),
      },
    },
  });
  expect(response.status()).toBe(200);
  const { text } = await response.json();
  expect(text).toContain(
    "Software Developer, Contoso Retail Example Mar 2023 – Present",
  );
  expect(text).toContain(
    "Junior Developer, Fabrikam Logistics Example Jul 2020 – Feb 2023",
  );
  expect(text.startsWith("Riya Example")).toBe(true);
});

test("joined letters do not split words", async ({ request }) => {
  const response = await request.post("/api/v1/resume/parse", {
    multipart: {
      file: {
        name: "joined-letters.pdf",
        mimeType: "application/pdf",
        buffer: fixture("joined-letters"),
      },
    },
  });
  expect(response.status()).toBe(200);
  const { text } = await response.json();
  expect(text).toContain("Northfield Retail Example - Developer");
  expect(text).toContain("Improved the checkout flow by 30%.");
  expect(text).toContain("Skills React and Node.js");
});
