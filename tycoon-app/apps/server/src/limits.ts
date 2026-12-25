import type { Db } from "./db.ts";
import { ApiError } from "./errors.ts";

export interface RateLimiter {
  hit(key: string, limit: number, windowMs: number, now: number): Promise<void>;
  /** 지난 기록 치우기. 손님 요청과 따로 주기적으로 부른다(main.ts). */
  sweep(now: number): Promise<void>;
}
/** 같은 창(window)의 횟수를 DB에 함께 센다. 사용자가 크게 늘면 이 인터페이스 그대로 Redis로 바꾼다. */
export function dbLimiter(db: Db): RateLimiter {
  return {
    async hit(key, limit, windowMs, now) {
      const start = Math.floor(now / windowMs) * windowMs;
      const r = await db.query<{ hits: number }>(
        "INSERT INTO rate_limits(key, window_start, hits) VALUES ($1, $2, 1) ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1 RETURNING hits", [key, start]);
      if (r[0]!.hits > limit) throw new ApiError("rate_limited", { retryAfterMs: start + windowMs - now });
    },
    async sweep(now) { await db.query("DELETE FROM rate_limits WHERE window_start < $1", [now - 7_200_000]); },
  };
}
