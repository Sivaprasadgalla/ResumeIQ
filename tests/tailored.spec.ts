import { mkdir, readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { mockReport, runMockedAnalysis } from "./fixtures/analysis";
import { TAILORED_RESPONSE } from "./fixtures/tailored";

const endpoint = "/api/v1/tailored-resume";

async function openTailoring(page: Page) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await runMockedAnalysis(page);
  await page.getByRole("link", { name: "Tailor my resume" }).click();
  await page.waitForURL("**/dashboard/tailored-resume");
}

test("tailors, reviews, edits and downloads a resume", async ({ page }) => {
  test.setTimeout(90000);
  await openTailoring(page);
  const generate = page.getByRole("button", { name: "Tailor my resume" });

  // Consent is required before anything leaves the browser.
  const sent: Record<string, unknown>[] = [];
  await page.route(endpoint, (route) => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: TAILORED_RESPONSE });
  });
  await generate.click();
  expect(sent).toEqual([]);
  await page.getByLabel(/Facts your resume leaves out/).fill("Used Figma.");
  await page.getByRole("checkbox").check();
  await generate.click();

  const contact = page.getByLabel("Contact details");
  await expect(contact).toHaveValue(
    "candidate@example.test | +1 (202) 555-0147",
  );
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    title: mockReport.jobTitle,
    gaps: ["GraphQL"],
    notes: "Used Figma.",
    consent: true,
  });
  expect(JSON.stringify(sent[0])).not.toMatch(/candidate@|555-0147/);

  await expect(
    page.getByRole("heading", { name: "Check before sending" }),
  ).toBeVisible();
  await expect(
    page.getByText(/^Compare these with your original/),
  ).toBeVisible();
  await expect(page.getByText("1 unsupported item removed")).toBeVisible();
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(audit.violations).toEqual([]);

  // Edits reach the checks and every download.
  await page
    .getByLabel("Skills, one group per line")
    .fill("Core: TypeScript, GraphQL\nWorkflow: Office & <Figma>");
  await expect(
    page.getByRole("heading", { name: "Job terms named: 2 of 4" }),
  ).toBeVisible();
  await page
    .getByLabel("Bullet points, one per line")
    .fill("Defined efficient workflow offices.\nBuilt design systems.");

  await mkdir("test-results/exports", { recursive: true });
  const download = async (format: "Word" | "PDF" | "TXT") => {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: `Download ${format}` }).click();
    const file = await pending;
    const path = "test-results/exports/" + file.suggestedFilename();
    await file.saveAs(path);
    return { name: file.suggestedFilename(), bytes: await readFile(path) };
  };
  const txt = await download("TXT");
  expect(txt.name).toBe(
    "Sample-Product-Designer-Resume-Senior-Product-Designer.txt",
  );
  const expected = [
    "Sample Product Designer",
    "candidate@example.test | +1 (202) 555-0147",
    "Workflow: Office & <Figma>",
    "Example Studio | Leeds | 2022 - Present",
    "Defined efficient workflow offices.",
  ];
  for (const line of expected) expect(txt.bytes.toString()).toContain(line);

  const word = unzipSync(new Uint8Array((await download("Word")).bytes));
  const xml = strFromU8(word["word/document.xml"])
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
  for (const line of expected) expect(xml).toContain(line);

  // The app's own parser stands in for a tracking system reading the file.
  const pdf = await download("PDF");
  const parsed = await page.request.post("/api/v1/resume/parse", {
    multipart: {
      file: { name: pdf.name, mimeType: "application/pdf", buffer: pdf.bytes },
    },
  });
  expect(parsed.status()).toBe(200);
  const { text } = await parsed.json();
  let position = -1;
  for (const line of [
    ...expected.slice(0, 2),
    "Summary",
    "Skills",
    expected[2],
    "Work Experience",
    ...expected.slice(3),
  ]) {
    const next = text.indexOf(line, position + 1);
    expect(next, line).toBeGreaterThan(position);
    position = next;
  }

  // An edited resume is replaced only after confirmation.
  page.once("dialog", (dialog) => void dialog.dismiss());
  await page.getByRole("button", { name: "Tailor again" }).click();
  expect(sent).toHaveLength(1);

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      `overflow at ${width}`,
    ).toBeLessThanOrEqual(1);
  }
});

test("adds and removes entries and keeps the resume between pages", async ({
  page,
}) => {
  await openTailoring(page);
  await page.route(endpoint, (route) =>
    route.fulfill({ json: TAILORED_RESPONSE }),
  );
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Tailor my resume" }).click();
  await page
    .getByRole("button", { name: "Add entry to Work Experience" })
    .click();
  const added = page.getByRole("group", { name: "Work Experience 2" });
  await added.getByLabel("Title").fill("Junior Designer");

  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page
    .getByRole("link", { name: "Tailored resume", exact: true })
    .click();
  await expect(added.getByLabel("Title")).toHaveValue("Junior Designer");
  page.once("dialog", (dialog) => void dialog.accept());
  await page
    .getByRole("button", {
      name: "Remove Junior Designer from Work Experience",
    })
    .click();
  await expect(added).toHaveCount(0);

  // Clearing results would discard the resume, so it asks first.
  await page.getByRole("link", { name: "Results", exact: true }).click();
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toContain("tailored resume");
    void dialog.dismiss();
  });
  await page.getByRole("button", { name: "Clear results" }).click();
  await expect(
    page.getByRole("heading", { name: mockReport.jobTitle, level: 1 }),
  ).toBeVisible();
});

test("explains missing sources, failures and cancellation", async ({
  page,
}) => {
  await page.goto("/dashboard/tailored-resume");
  await expect(
    page.getByRole("button", { name: "Tailor my resume" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Start an analysis" }),
  ).toBeVisible();

  await openTailoring(page);
  await page.getByRole("checkbox").check();
  await page.route(endpoint, (route) =>
    route.fulfill({
      status: 429,
      json: {
        error: {
          code: "rate_limited",
          message: "Request limit reached. Try again in about 5 minutes.",
          retryable: true,
        },
      },
    }),
  );
  const generate = page.getByRole("button", { name: "Tailor my resume" });
  await generate.click();
  await expect(page.locator(".tool-card").getByRole("alert")).toHaveText(
    "Request limit reached. Try again in about 5 minutes.",
  );

  await page.unroute(endpoint);
  await page.route(endpoint, () => {});
  await generate.click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Tailoring cancelled.")).toBeVisible();
  await expect(generate).toBeEnabled();
});
