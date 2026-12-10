import { readFile, mkdir } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { extractText, getDocumentProxy } from "unpdf";
import { runMockedAnalysis } from "./fixtures/analysis";
test("automatic local history, editable letter and complete local downloads", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dashboard/history");
  await expect(page.getByText(/No saved analyses yet/)).toBeVisible();
  await runMockedAnalysis(page);
  await mkdir("test-results/exports", { recursive: true });
  async function download(label: string, file: string) {
    const result = page.waitForEvent("download");
    await page.getByRole("button", { name: label, exact: true }).click();
    await (await result).saveAs(file);
    return readFile(file);
  }
  const report = await download(
    "Download report PDF",
    "test-results/exports/report.pdf",
  );
  const parsed = await getDocumentProxy(new Uint8Array(report));
  expect((await extractText(parsed, { mergePages: true })).text).toContain(
    "Scoring methodology",
  );
  await page.getByRole("link", { name: "Create cover letter" }).click();
  await page.getByLabel("Company name").fill("Example Studio");
  await page
    .getByRole("combobox", { name: "Tone", exact: true })
    .selectOption("Formal");
  await page.getByRole("checkbox").check();
  let calls = 0;
  await page.route("/api/v1/cover-letter", (route) => {
    calls++;
    return route.fulfill({
      json: { letter: "Dear hiring team,\n\nI build dashboards." },
    });
  });
  await page
    .getByRole("button", { name: "Generate cover letter", exact: true })
    .click();
  const editor = page.getByLabel("Your draft");
  await expect(editor).toHaveValue(/Dear hiring team/);
  const edited =
    "Dear hiring team,\n\n" +
    "I build accessible dashboards for teams. ".repeat(160) +
    "\n\nKind regards,\nA. Example";
  await editor.fill(edited);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Regenerate cover letter" }).click();
  expect(calls).toBe(1);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy letter" }).click();
  // Windows translates clipboard line endings to CRLF. TXT below is checked byte-for-byte.
  expect(
    (await page.evaluate(() => navigator.clipboard.readText())).replace(
      /\r\n/g,
      "\n",
    ),
  ).toBe(edited);
  expect(
    (
      await download("Download TXT", "test-results/exports/letter.txt")
    ).toString(),
  ).toBe(edited);
  const letter = await getDocumentProxy(
    new Uint8Array(
      await download("Download PDF", "test-results/exports/letter.pdf"),
    ),
  );
  expect(letter.numPages).toBeGreaterThan(1);
  const extracted = (await extractText(letter, { mergePages: true })).text;
  expect(extracted).toContain("A. Example");
  expect(extracted.match(/dashboards/g)).toHaveLength(160);
  await page
    .getByRole("link", { name: "Analysis history", exact: true })
    .click();
  await page.waitForURL("**/dashboard/history");
  await page.reload();
  await expect(page.getByRole("link", { name: "Open report" })).toHaveCount(1);
  await page.getByRole("link", { name: "Open report" }).click();
  await page.getByRole("button", { name: "View full analysis" }).click();
  await expect(
    page.getByRole("heading", { name: "Senior Product Designer", level: 1 }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Analysis history", exact: true })
    .click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(/No saved analyses yet/)).toBeVisible();
});
