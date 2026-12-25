// 돈은 모두 정수 원(BigInt)이다. 소수점 오차가 생기지 않는다.
export type Won = bigint;

const UNITS = ["", "만", "억", "조", "경", "해", "자", "양", "구", "간", "정", "재", "극"];

/** 1,234원 · 12.3만원 · 1.23억원처럼 유효숫자 3자리로 줄인다. 버림이라 실제보다 크게 보이지 않는다. */
export function fmtWon(won: Won, suffix = "원"): string {
  if (won < 0n) return "-" + fmtWon(-won, suffix);
  const s = won.toString();
  if (won < 10_000n) return Number(won).toLocaleString("ko-KR") + suffix;
  const group = Math.min(UNITS.length - 1, Math.floor((s.length - 1) / 4));
  const intLen = s.length - group * 4;
  const int = s.slice(0, intLen);
  const decimals = Math.max(0, 3 - intLen);
  const frac = s.slice(intLen, intLen + decimals).replace(/0+$/, "");
  const head = intLen > 3 ? Number(int.slice(0, 15)).toLocaleString("ko-KR") : int;
  return head + (frac ? "." + frac : "") + UNITS[group] + suffix;
}

/** base × (num/1000)^n 을 올림 없이 정수로 계산한다. */
const powCache = new Map<string, Won>();
export function geometric(base: Won, permille: number, n: number): Won {
  const key = `${base}|${permille}|${n}`;
  let v = powCache.get(key);
  if (v === undefined) {
    v = (base * BigInt(permille) ** BigInt(n)) / 1000n ** BigInt(n);
    if (powCache.size > 5000) powCache.clear();
    powCache.set(key, v);
  }
  return v;
}

export const mulPermille = (won: Won, permille: number): Won => (won * BigInt(Math.round(permille))) / 1000n;

/** 0~1 진행률. 아주 큰 수도 안전하다. */
export function ratio(a: Won, b: Won): number {
  if (b <= 0n) return 1;
  if (a >= b) return 1;
  if (a <= 0n) return 0;
  return Number((a * 10_000n) / b) / 10_000;
}
