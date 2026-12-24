import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { createViteServer } from "vitest/node";

const root = resolve(import.meta.dirname, "..");
const USAGE = `Usage: pnpm compare:models [--live] [--runs 1] [--models id,id]

Without --live, prints the plan and makes no requests.`;

async function main() {
  const { values } = parseArgs({
    options: {
      live: { type: "boolean", default: false },
      runs: { type: "string", default: "1" },
      models: { type: "string" },
      help: { type: "boolean", default: false },
    },
  });
  if (values.help) return console.log(USAGE);
  const runs = Number(values.runs);
  if (!Number.isInteger(runs) || runs < 1)
    throw new Error("--runs must be a whole number of at least 1.");

  const require = createRequire(import.meta.url);
  const nextRequire = createRequire(require.resolve("next/package.json"));
  nextRequire("@next/env").loadEnvConfig(root, false, {
    info() {},
    error: console.error,
  });

  // Vite resolves the TypeScript sources and the @/ alias. It never listens.
  const vite = await createViteServer({
    root,
    configFile: false,
    logLevel: "error",
    appType: "custom",
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { "@": resolve(root, "src") } },
  });
  try {
    const load = (path) => vite.ssrLoadModule(path);
    const compare = await load("/scripts/compare-models/compare.ts");
    const report = await load("/scripts/compare-models/report.ts");
    const { COMPARISON_CASES } = await load("/scripts/compare-models/cases.ts");
    const { getModelRegistry } = await load("/src/lib/ai/models.ts");
    const { PROMPT_VERSION } = await load("/src/schemas/analysis.ts");
    const { LETTER_PROMPT_VERSION } = await load("/src/schemas/letter.ts");

    const ids = values.models
      ? [...new Set(values.models.split(",").map((id) => id.trim()))].filter(
          Boolean,
        )
      : compare.DEFAULT_MODELS;
    const calls = compare.callsPerModel(COMPARISON_CASES.length, runs);
    const registry = getModelRegistry();
    console.log(`${calls} requests per model, ${calls * ids.length} in total:`);
    for (const id of ids) {
      const quota = registry.find((model) => model.id === id)?.quota;
      if (!quota) throw new Error(`${id} is not in the app's model registry.`);
      const budget = compare.safeLimit(quota, "day");
      console.log(`  ${id}: ${calls} of ${quota.requestsPerDay} per day`);
      if (calls > budget)
        throw new Error(
          `${id} has a safe budget of ${budget} requests a day. Lower --runs.`,
        );
    }
    if (!values.live)
      return console.log("\nNo requests were made. Add --live to run it.");

    const models = compare.liveModels(ids);
    console.log(
      "\nThese requests use the same Google quota as the app, but the app's own counters do not include them.\n",
    );
    // The letter handler logs operations as JSON, which would bury progress.
    console.info = () => {};
    const results = await compare.compareModels(
      models,
      COMPARISON_CASES,
      runs,
      {
        wait,
        onResult: (r) =>
          console.log(
            `${r.model} · ${r.caseId} · ${r.operation}: ${r.outcome} (${(r.durationMs / 1000).toFixed(1)} s)`,
          ),
      },
    );
    const date = new Date().toISOString();
    const folder = resolve(root, "model-comparison");
    const file = resolve(
      folder,
      `${date.slice(0, 19).replaceAll(":", "-")}.md`,
    );
    await mkdir(folder, { recursive: true });
    await writeFile(
      file,
      report.renderReport(results, {
        date: date.slice(0, 10),
        runs,
        promptVersions: `analysis prompt ${PROMPT_VERSION}, letter prompt ${LETTER_PROMPT_VERSION}`,
      }),
    );
    console.log();
    for (const { Model, ...summary } of report.summarize(results)) {
      console.log(Model);
      for (const [name, value] of Object.entries(summary))
        console.log(`  ${name}: ${value}`);
    }
    console.log(`\nLetters and details: ${file}`);
    if (!results.some((r) => r.outcome === "ok")) process.exitCode = 1;
  } finally {
    await vite.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
