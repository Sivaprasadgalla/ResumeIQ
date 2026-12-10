import type { Redis } from "@upstash/redis";
import { z } from "zod";
const entry = z.strictObject({ until: z.number().int().positive() });
export async function readCooldown(redis: Redis, key: string, now: number) {
  const raw = await redis.get(key);
  if (raw === null) return 0;
  const parsed = entry.safeParse(raw);
  if (!parsed.success || parsed.data.until <= now) {
    await redis.del(key);
    return 0;
  }
  return Math.ceil((parsed.data.until - now) / 1000);
}
export async function writeCooldown(
  redis: Redis,
  key: string,
  until: number,
  ttlCap: number,
) {
  const seconds = Math.min(ttlCap, Math.ceil((until - Date.now()) / 1000));
  if (seconds > 0) await redis.set(key, { until }, { ex: seconds });
}
