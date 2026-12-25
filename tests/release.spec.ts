import { test, expect } from "@playwright/test";
import { mockReport, runMockedAnalysis } from "./fixtures/analysis";
test("production response boundaries and private metadata", async ({
  request,
  page,
}) => {
  const landing = await request.get("/");
  const headers = landing.headers();
  expect(headers["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(headers["content-security-policy"]).toContain("'nonce-");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect((await request.get("/api/v1/health")).status()).toBe(200);
  for (const route of [
    "/api/v1/analysis",
    "/api/v1/cover-letter",
    "/api/v1/tailored-resume",
    "/api/v1/resume/parse",
  ]) {
    expect((await request.get(route)).status()).toBe(405);
    const rejected = await request.post(route, {
      headers: { origin: "https://unrelated.example" },
      data: {},
    });
    expect(rejected.status()).toBe(403);
    expect(rejected.headers()["cache-control"]).toContain("no-store");
  }
  expect(
    (
      await request.post("/api/v1/analysis", {
        data: { resumeText: "Example", jobDescription: "Role", consent: true },
      })
    ).status(),
  ).toBe(503);
  expect(
    (
      await request.post("/api/v1/cover-letter", { data: { consent: false } })
    ).status(),
  ).toBe(400);
  await page.goto("/dashboard/settings");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
});
test("history reuses matching reports and supports clearing saved records", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto("/dashboard/history");
  await runMockedAnalysis(page);
  await page.goto("/dashboard/history");
  await expect(page.getByRole("link", { name: "Open report" })).toHaveCount(1);
  await runMockedAnalysis(page, mockReport, true);
  await page.goto("/dashboard/history");
  await expect(page.getByRole("link", { name: "Open report" })).toHaveCount(1);
  const rows = await page.evaluate(
    () =>
      new Promise<unknown[]>((resolve, reject) => {
        const open = indexedDB.open("resumeiq-history");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("reports");
          const read = tx.objectStore("reports").getAll();
          read.onsuccess = () => resolve(read.result);
          tx.oncomplete = () => db.close();
        };
      }),
  );
  expect(Object.keys(rows[0] as object).sort()).toEqual([
    "breakdown",
    "date",
    "id",
    "improvements",
    "inputFingerprint",
    "report",
    "score",
    "title",
    "version",
  ]);
  expect((rows[0] as { inputFingerprint: string }).inputFingerprint).toMatch(
    /^[a-f0-9]{64}$/u,
  );
  expect(JSON.stringify(rows)).not.toContain("candidate@example.test");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear saved history" }).click();
  await expect(page.getByRole("status")).toContainText("cleared");
  await expect(page.getByText(/No saved analyses yet/)).toBeVisible();
});
test("unavailable storage and workspace reset have visible recovery", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", {
      get() {
        throw new Error("Unavailable");
      },
    });
  });
  await page.goto("/dashboard/settings");
  await expect(page.getByText(/Cannot read local history/)).toBeVisible();
  await page.getByRole("link", { name: "Cover letters", exact: true }).click();
  await page.getByLabel("Your draft").fill("Work in progress");
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Clear current workspace" }).click();
  await page.getByRole("link", { name: "Cover letters", exact: true }).click();
  await expect(page.getByLabel("Your draft")).toHaveValue("");
});
