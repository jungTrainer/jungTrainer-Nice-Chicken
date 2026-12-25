import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";

export interface RateLimiter { hit(key: string, limit: number, windowMs: number, now: number): Promise<void> }
/** 같은 창(window)의 횟수를 DB에 함께 센다. 사용자가 크게 늘면 이 인터페이스 그대로 Redis로 바꾼다. */
export function dbLimiter(db: Db): RateLimiter {
  let lastSweep = 0;
  return {
    async hit(key, limit, windowMs, now) {
      const start = Math.floor(now / windowMs) * windowMs;
      const r = await db.query<{ hits: number }>(
        "INSERT INTO rate_limits(key, window_start, hits) VALUES ($1, $2, 1) ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits", [key, start]);
      if (now - lastSweep > 600_000) { lastSweep = now; await db.query("DELETE FROM rate_limits WHERE window_start < $1", [now - 7_200_000]); }
      if (r[0]!.hits > limit) throw new ApiError("rate_limited", { retryAfterMs: start + windowMs - now });
    },
  };
}
