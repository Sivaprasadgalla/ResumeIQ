import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { expect, it } from "vitest";
import {
  MODEL_RESERVE,
  REFUND,
  RELEASE,
  RESERVE,
} from "@/lib/security/operations";
it("reserves a shared rolling budget atomically and expires owner-scoped locks", async () => {
  const dir = await mkdtemp(join(tmpdir(), "resumeiq-redis-"));
  const windows = process.platform === "win32",
    bin = (name: string) =>
      windows
        ? join(
            process.env.ProgramFiles ?? "C:/Program Files",
            "Redis",
            name + ".exe",
          )
        : name;
  const port = await new Promise<number>((resolve, reject) => {
    const socket = createServer();
    socket.once("error", reject);
    socket.listen(0, "127.0.0.1", () => {
      const addr = socket.address();
      socket.close(() => {
        if (addr && typeof addr !== "string") resolve(addr.port);
        else reject(new Error("No test port"));
      });
    });
  });
  const password = randomUUID(),
    config = join(dir, "test.conf");
  await writeFile(
    config,
    [
      "bind 127.0.0.1",
      "port " + port,
      "requirepass " + password,
      'save ""',
      "appendonly no",
    ].join("\n"),
  );
  const server = spawn(bin("redis-server"), [config], {
    cwd: dir,
    windowsHide: true,
    stdio: "ignore",
  });
  let spawnError: Error | undefined;
  server.on("error", (err) => {
    spawnError = err;
  });
  const done = new Promise<void>((resolve) =>
    server.once("close", () => resolve()),
  );
  const cli = async (...args: string[]) =>
    (
      await promisify(execFile)(
        bin("redis-cli"),
        [
          "-h",
          "127.0.0.1",
          "-p",
          String(port),
          "-a",
          password,
          "--raw",
          ...args,
        ],
        { windowsHide: true },
      )
    ).stdout.trim();
  try {
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      if (spawnError) throw spawnError;
      try {
        ready = (await cli("ping")) === "PONG";
      } catch {}
      if (!ready) await new Promise((r) => setTimeout(r, 100));
    }
    expect(ready).toBe(true);
    let now = Date.now();
    const reserve = (lock: string, id: string, budget = 2, lease = 30000) =>
      cli(
        "eval",
        RESERVE,
        "3",
        "budget",
        "in-flight",
        lock,
        String(now),
        String(lease),
        "2",
        String(budget),
        id,
      ).then((s) => Number(s.split(/\s+/)[0]));
    expect(await reserve("same", "first")).toBe(0);
    expect(await reserve("same", "duplicate")).toBe(1);
    const outcomes = await Promise.all([
      reserve("two", "second"),
      reserve("three", "third"),
    ]);
    expect(outcomes.sort()).toEqual([0, 1]);
    await cli("eval", RELEASE, "2", "in-flight", "same", "wrong");
    expect(await cli("get", "same")).toBe("first");
    await cli("eval", RELEASE, "2", "in-flight", "same", "first");
    expect(await reserve("another", "fourth")).toBe(2);
    now += 86400001;
    expect(await reserve("fresh", "new", 2, 80)).toBe(0);
    await new Promise((r) => setTimeout(r, 140));
    expect(await cli("exists", "fresh")).toBe("0");

    const model = (daily = 3) =>
      cli(
        ...["eval", MODEL_RESERVE, "3", "day", "minute", "tokens"],
        ...[String(daily), "10", "1000", "10"],
      ).then((s) => s.split(/\s+/).map(Number));
    expect(await model()).toEqual([0, 0]);
    await cli("expire", "day", "50");
    expect(await model()).toEqual([0, 0]);
    // Later requests must not restart the daily window.
    expect(Number(await cli("ttl", "day"))).toBeLessThanOrEqual(50);
    const [denied, wait] = await model(2);
    expect(denied).toBe(2);
    expect(wait).toBeLessThanOrEqual(50);

    // A model refusal returns the shared budget entry and both leases.
    now += 86400001;
    expect(await reserve("refund", "refunded")).toBe(0);
    await cli("eval", REFUND, "3", "in-flight", "refund", "budget", "refunded");
    expect(await cli("zcard", "budget")).toBe("0");
    expect(await cli("exists", "refund", "in-flight")).toBe("0");
  } finally {
    server.kill();
    await done;
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
