import { MENUS, RESEARCH, STAFF, BALANCE, REGIONS, type MenuId, type ResearchId, type StaffId } from "./content.ts";
import { CARDS, FUN, GUESTS, type CardId, type GuestId } from "./content-fun.ts";
import { FRY, INGREDIENTS, PANTRY, RIDE, ROADS, SAUCES, type IngId, type SauceId } from "./content-play.ts";
import type { Won } from "./money.ts";

export const SAVE_VERSION = 1;

export type GroupKind = "normal" | "memory" | "speed";
/** hideAt: 외우는 주문을 가리는 때(0이면 가리지 않음) */
export interface GroupOrder { kind: GroupKind; wants: MenuId[]; step: number; missed: number; hideAt: number; endsAt: number }
/** got: 지금까지 담은 조각, hand: 그중 손으로 튀긴 조각, until: 떠나는 때(0이면 기다린다) */
export interface GuestNow { id: GuestId; want: MenuId; need: number; got: number; hand: number; until: number }
export interface Battle { index: number; startsAt: number; endsAt: number; points: number; goal: number }
/** 튀김기 한 칸. p: 익은 정도(1 = 딱 바삭), wait: 다음 닭을 넣기까지 남은 시간 */
export interface Vat { menu: MenuId; p: number; wait: number }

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
  /** 직접 건진 횟수 */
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
  feverGauge: number;
  feverUntil: number;
  /** 지금 손님. 저장하지 않으며 다시 켜면 새 손님이 온다. */
  guest: GuestNow | null;
  guestAt: number;
  /** 가족이 대신 튀기는 데 쌓인 시간 */
  helpMs: number;
  served: number;
  /** 도감: 손님마다 직접 판 횟수 */
  guests: Record<GuestId, number>;
  spark: { from: number; until: number; x: number } | null;
  sparkAt: number;
  sparks: number;
  hen: { from: number; until: number; hits: number } | null;
  henAt: number;
  hensCaught: number;
  /** 이번 회차에 고른 비법과, 지금 고르는 중인 세 장 */
  cards: CardId[];
  offer: CardId[];
  /** 이번 회차에 이긴 라이벌 수 */
  rivals: number;
  /** 지금까지 이긴 횟수(회차가 바뀌어도 남는다) */
  trophies: number;
  battle: Battle | null;
  /** 지금 상대에게 연달아 진 횟수. 질수록 조금씩 쉬워진다. */
  battleLosses: number;
  /** 손을 댄 마지막 때, 불 세기(0~1), 약불로 두는 때 */
  actAt: number;
  heat: number;
  simmerUntil: number;
  /** 튀김기 세 칸. 저장하지 않으며 다시 켜면 새로 넣는다. */
  vats: Vat[];
  /** 가족이 다음에 구해 줄 수 있는 때(playMs 기준) */
  rescueAt: number;
  crisps: number;
  burns: number;
  /** 밀지 않고 눌러서 건지기 */
  tapScoop: boolean;
  /** 찾은 양념, 지금 바른 양념, 가진 재료, 이미 섞어 본 조합 */
  sauces: SauceId[];
  sauce: SauceId | "";
  pantry: Record<IngId, number>;
  tried: string[];
  /** 오늘 배달: 날짜와 나간 횟수 */
  ride: { day: string; used: number };
  rides: number;
  /** 지점마다 한 번에 가장 많이 모은 동전 */
  rideBest: number[];
  daily: { day: string; taps: number; upgrades: number; group: number };
  equip: { outfit: string; sign: string };
  sound: boolean;
  music: boolean;
  rng: number;
  lastSeen: number;
  /** 이미 반영한 아이템 사용 번호. 연결이 끊겼다 다시 보내도 두 번 적용되지 않는다. */
  applied: string[];
  /** 썼지만 아직 쓸 곳이 없는 아이템 효과. 쓸 수 있게 되면 곧바로 적용한다. */
  credits: { time_fridge: number; secret_note: number; group_flyer: number };
}

const zero = <T extends string>(list: readonly { id: T }[]) => Object.fromEntries(list.map((x) => [x.id, 0])) as Record<T, number>;

/** 세 칸이 한꺼번에 익지 않게 시간을 어긋나게 넣는다. */
export const newVats = (): Vat[] => Array.from({ length: FRY.vats }, (_, i) => ({ menu: "fried", p: 0, wait: 200 + i * 1_100 }));

export function newState(now: number, seed = 1): GameState {
  return {
    v: SAVE_VERSION, createdAt: now, money: 0n, earned: 0n, earnedAll: 0n, carry: 0n,
    taps: 0, playMs: 0, combo: 0, comboAt: 0, bestCombo: 0, tapBudget: BALANCE.maxTapsPerSec,
    menus: { ...zero(MENUS), fried: 1 }, fryer: 1, staff: zero(STAFF),
    regions: 1, regionEarned: 0n, stories: 0,
    research: zero(RESEARCH), researching: null,
    rushUntil: 0, rushReadyAt: 0, jackpotArmed: false, jackpotReadyAt: 0, spatulaUntil: 0,
    groupAt: BALANCE.group.firstMs, group: null, groupsDone: 0,
    legacy: 0, feverGauge: 0, feverUntil: 0, guest: null, guestAt: 0, helpMs: 0, served: 0, guests: zero(GUESTS),
    spark: null, sparkAt: FUN.spark.firstMs, sparks: 0, hen: null, henAt: FUN.hen.firstMs, hensCaught: 0,
    cards: [], offer: [], rivals: 0, trophies: 0, battle: null, battleLosses: 0,
    actAt: 0, heat: 0, simmerUntil: 0, vats: newVats(), rescueAt: 0, crisps: 0, burns: 0, tapScoop: false, sauces: [], sauce: "", pantry: zero(INGREDIENTS), tried: [], ride: { day: "", used: 0 }, rides: 0, rideBest: ROADS.map(() => 0), daily: { day: "", taps: 0, upgrades: 0, group: 0 },
    equip: { outfit: "", sign: "" }, sound: true, music: true, rng: seed >>> 0 || 1, lastSeen: now, applied: [], credits: { time_fridge: 0, secret_note: 0, group_flyer: 0 },
  };
}

/** 손주에게 가게 물려주기: 가게는 처음부터, 꾸미기·기록·연구는 이어 간다. */
export function inherit(s: GameState, now: number): GameState {
  const next = newState(now, s.rng);
  return {
    ...next, createdAt: s.createdAt, earnedAll: s.earnedAll, taps: s.taps, playMs: s.playMs, bestCombo: s.bestCombo,
    research: s.research, researching: s.researching, groupAt: s.playMs + BALANCE.group.minMs, groupsDone: s.groupsDone,
    legacy: s.legacy + 1, daily: s.daily, equip: s.equip, sound: s.sound, music: s.music, applied: s.applied, credits: s.credits,
    guests: s.guests, served: s.served, sparks: s.sparks, hensCaught: s.hensCaught, trophies: s.trophies, guestAt: s.playMs, sparkAt: s.playMs + 5000, henAt: s.playMs + FUN.hen.firstMs,
    spatulaUntil: s.spatulaUntil, crisps: s.crisps, burns: s.burns, tapScoop: s.tapScoop, rescueAt: s.playMs,
    sauces: s.sauces, sauce: s.sauce, pantry: s.pantry, tried: s.tried, ride: s.ride, rides: s.rides, rideBest: s.rideBest,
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
  base.guests = levels(r["guests"], base.guests, 1_000_000_000);
  const cards = (v: unknown) => (Array.isArray(v) ? [...new Set(v)].filter((x): x is CardId => CARDS.some((k) => k.id === x)) : []);
  base.cards = cards(r["cards"]);
  base.offer = cards(r["offer"]).filter((x) => !base.cards.includes(x)).slice(0, 3);
  // 대결이 생기기 전의 저장: 이미 연 지점의 라이벌은 이긴 것으로 친다.
  if (typeof r["rivals"] !== "number") base.trophies = base.rivals = base.regions - 1;
  base.rivals = Math.min(base.regions, Math.floor(base.rivals));
  base.trophies = Math.floor(Math.min(base.trophies, 10_000));
  const list = r["sauces"];
  if (Array.isArray(list)) base.sauces = SAUCES.filter((x) => list.includes(x.id)).map((x) => x.id);
  base.sauce = base.sauces.find((x) => x === r["sauce"]) ?? "";
  base.pantry = levels(r["pantry"], base.pantry, PANTRY.max);
  // 양념이 생기기 전의 저장: 이미 연 지점의 재료를 한 번 채워 준다.
  if (!r["pantry"] && base.menus.yang) for (const x of INGREDIENTS) if (x.region < base.regions) base.pantry[x.id] = PANTRY.start;
  if (Array.isArray(r["tried"])) base.tried = [...new Set(r["tried"].filter((x): x is string => typeof x === "string" && x.length < 60))].slice(-600);
  const run = r["ride"] as Record<string, unknown> | undefined;
  if (run && typeof run["day"] === "string") base.ride = { day: run["day"], used: Math.floor(num(run["used"], 0, RIDE.perDay)) };
  if (Array.isArray(r["rideBest"])) base.rideBest = ROADS.map((_, i) => Math.floor(num((r["rideBest"] as unknown[])[i], 0, 9999)));
  base.heat = 0; base.actAt = 0; base.simmerUntil = 0; base.rescueAt = Math.min(base.rescueAt, base.playMs + FRY.rescueMs);
  base.feverGauge = Math.min(base.feverGauge, FUN.fever.full - 1);
  base.guest = null; base.spark = null; base.hen = null; base.battle = null; // 진행 중이던 장면은 새로 시작한다
  for (const [key, first] of [["guestAt", 0], ["sparkAt", 5_000], ["henAt", FUN.hen.maxMs]] as const) base[key] = Math.min(base[key] || Infinity, base.playMs + first);
  base.group = null; // 진행 중이던 단체 주문은 이어 하지 않고 곧 새로 온다.
  base.groupAt = Math.min(base.groupAt, base.playMs + BALANCE.group.firstMs);
  if (!r["groupAt"]) base.groupAt = base.playMs + BALANCE.group.minMs;
  if (base.lastSeen > now) base.lastSeen = now; // 기기 시계를 되돌린 경우
  base.combo = 0;
  return base;
}
