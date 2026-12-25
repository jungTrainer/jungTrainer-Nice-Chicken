import { MENUS, RESEARCH, STAFF, BALANCE, REGIONS, type MenuId, type ResearchId, type StaffId } from "./content.ts";
import type { Won } from "./money.ts";

export const SAVE_VERSION = 1;

export interface GroupOrder { wants: MenuId[]; step: number; missed: number; endsAt: number }

export interface GameState {
  v: typeof SAVE_VERSION;
  createdAt: number;
  money: Won;
  /** 이번 회차에 번 돈 */
  earned: Won;
  /** 모든 회차에 번 돈 */
  earnedAll: Won;
  /** 1원보다 작은 자동 수익 나머지(원 × 1,000,000) */
  carry: bigint;
  taps: number;
  /** 화면을 켜 두고 논 시간 */
  playMs: number;
  combo: number;
  comboAt: number;
  bestCombo: number;
  tapBudget: number;
  menus: Record<MenuId, number>;
  fryer: number;
  staff: Record<StaffId, number>;
  /** 연 지점 수(1 = 창녕만) */
  regions: number;
  /** 지점을 연 뒤 그 지점에서 번 돈 */
  regionEarned: Won;
  /** 끝까지 본 지역 이야기 수 */
  stories: number;
  research: Record<ResearchId, number>;
  researching: { id: ResearchId; endsAt: number } | null;
  rushUntil: number;
  rushReadyAt: number;
  jackpotArmed: boolean;
  jackpotReadyAt: number;
  spatulaUntil: number;
  /** 다음 단체 주문이 오는 때(playMs 기준) */
  groupAt: number;
  group: GroupOrder | null;
  groupsDone: number;
  legacy: number;
  daily: { day: string; taps: number; upgrades: number; group: number };
  equip: { outfit: string; sign: string };
  sound: boolean;
  rng: number;
  lastSeen: number;
  /** 이미 반영한 아이템 사용 번호. 연결이 끊겼다 다시 보내도 두 번 적용되지 않는다. */
  applied: string[];
  /** 썼지만 아직 쓸 곳이 없는 아이템 효과. 쓸 수 있게 되면 곧바로 적용한다. */
  credits: { time_fridge: number; secret_note: number; group_flyer: number };
}

const zero = <T extends string>(list: readonly { id: T }[]) => Object.fromEntries(list.map((x) => [x.id, 0])) as Record<T, number>;

export function newState(now: number, seed = 1): GameState {
  return {
    v: SAVE_VERSION, createdAt: now, money: 0n, earned: 0n, earnedAll: 0n, carry: 0n,
    taps: 0, playMs: 0, combo: 0, comboAt: 0, bestCombo: 0, tapBudget: BALANCE.maxTapsPerSec,
    menus: { ...zero(MENUS), fried: 1 }, fryer: 1, staff: zero(STAFF),
    regions: 1, regionEarned: 0n, stories: 0,
    research: zero(RESEARCH), researching: null,
    rushUntil: 0, rushReadyAt: 0, jackpotArmed: false, jackpotReadyAt: 0, spatulaUntil: 0,
    groupAt: BALANCE.group.firstMs, group: null, groupsDone: 0,
    legacy: 0, daily: { day: "", taps: 0, upgrades: 0, group: 0 },
    equip: { outfit: "", sign: "" }, sound: true, rng: seed >>> 0 || 1, lastSeen: now, applied: [], credits: { time_fridge: 0, secret_note: 0, group_flyer: 0 },
  };
}

/** 손주에게 가게 물려주기: 가게는 처음부터, 꾸미기·기록·연구는 이어 간다. */
export function inherit(s: GameState, now: number): GameState {
  const next = newState(now, s.rng);
  return {
    ...next, createdAt: s.createdAt, earnedAll: s.earnedAll, taps: s.taps, playMs: s.playMs, bestCombo: s.bestCombo,
    research: s.research, researching: s.researching, groupAt: s.playMs + BALANCE.group.minMs, groupsDone: s.groupsDone,
    legacy: s.legacy + 1, daily: s.daily, equip: s.equip, sound: s.sound, applied: s.applied, credits: s.credits, spatulaUntil: s.spatulaUntil,
  };
}

export const serialize = (s: GameState): string => JSON.stringify(s, (_k, v) => (typeof v === "bigint" ? `${v}n` : v));

/** 저장을 읽는다. 모르는 값·깨진 값은 기본값으로 되돌리고, 읽을 수 없으면 null. */
export function deserialize(text: string, now: number): GameState | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text, (_k, v) => (typeof v === "string" && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== SAVE_VERSION) return null;
  const r = raw as Record<string, unknown>;
  const base = newState(now);
  const out = base as unknown as Record<string, unknown>;
  const num = (v: unknown, d: number, max = Number.MAX_SAFE_INTEGER) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d);
  for (const [key, d] of Object.entries(base)) {
    const v = r[key];
    if (typeof d === "bigint") out[key] = typeof v === "bigint" ? v : d;
    else if (typeof d === "number") out[key] = num(v, d);
    else if (typeof d === "boolean") out[key] = typeof v === "boolean" ? v : d;
  }
  const levels = <T extends string>(v: unknown, d: Record<T, number>, max: number) =>
    Object.fromEntries((Object.keys(d) as T[]).map((k) => [k, Math.floor(num((v as Record<string, unknown> | null)?.[k], d[k], max))])) as Record<T, number>;
  base.menus = levels(r["menus"], base.menus, BALANCE.maxLevel);
  base.menus.fried = Math.max(1, base.menus.fried);
  base.staff = levels(r["staff"], base.staff, BALANCE.maxLevel);
  base.research = levels(r["research"], base.research, 10);
  base.fryer = Math.min(BALANCE.maxLevel, Math.max(1, Math.floor(base.fryer)));
  base.regions = Math.min(REGIONS.length, Math.max(1, Math.floor(base.regions)));
  base.stories = Math.min(base.regions, Math.floor(base.stories));
  const q = r["researching"] as { id?: unknown; endsAt?: unknown } | null;
  if (q && RESEARCH.some((x) => x.id === q.id) && typeof q.endsAt === "number") base.researching = { id: q.id as ResearchId, endsAt: q.endsAt };
  const d = r["daily"] as Record<string, unknown> | undefined;
  if (d && typeof d["day"] === "string") base.daily = { day: d["day"], taps: num(d["taps"], 0), upgrades: num(d["upgrades"], 0), group: num(d["group"], 0) };
  const e = r["equip"] as Record<string, unknown> | undefined;
  if (e) base.equip = { outfit: typeof e["outfit"] === "string" ? e["outfit"] : "", sign: typeof e["sign"] === "string" ? e["sign"] : "" };
  if (Array.isArray(r["applied"])) base.applied = r["applied"].filter((x): x is string => typeof x === "string").slice(-200);
  const c = r["credits"] as Record<string, unknown> | undefined;
  for (const k of ["time_fridge", "secret_note", "group_flyer"] as const) base.credits[k] = Math.floor(num(c?.[k], 0, 999));
  base.group = null; // 진행 중이던 단체 주문은 이어 하지 않고 곧 새로 온다.
  base.groupAt = Math.min(base.groupAt, base.playMs + BALANCE.group.firstMs);
  if (!r["groupAt"]) base.groupAt = base.playMs + BALANCE.group.minMs;
  if (base.lastSeen > now) base.lastSeen = now; // 기기 시계를 되돌린 경우
  base.combo = 0;
  return base;
}
