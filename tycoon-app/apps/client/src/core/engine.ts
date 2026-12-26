// 게임 규칙. 화면·저장·서버를 모르며, 같은 입력에는 늘 같은 결과가 나온다.
import { kstDay, type DailyId } from "@nice/shared";
import { BALANCE as B, MENUS, REGIONS, RESEARCH, RESEARCH_MAX, RESEARCH_MENU_INDEX, RESEARCH_TIME_GROWTH, STAFF, STAFF_PERK_LEVEL, type MenuId, type ResearchId, type StaffId } from "./content.ts";
import { FUN as F } from "./content-fun.ts";
import { COOK, FRY as R, PANTRY, RIDE, type IngId } from "./content-play.ts";
import { fryTick, quality, reload, resting, simmer, vatsOpen, type FryEvent, type Quality } from "./fry.ts";
import { addIngredient, fxPermille, giftRegion } from "./sauce.ts";
import { PM, autoMicroPerSec, autoPerSec, comboPermille, comboWindow, doublings, earn, fryerCost, groupUnit, hasCard, hasPerk, menuCost, pm, rand, staffCost, tapValue } from "./calc.ts";
import { addFever, battleOn, battlePoints, feed, feverMult, funTick, holdDuringGroup, sparkLive, sparkMult, type FunEvent } from "./fun.ts";
import { geometric, type Won } from "./money.ts";
import { inherit, type GameState, type GroupKind } from "./state.ts";

export * from "./calc.ts";
export * from "./fun.ts";
export * from "./fry.ts";
export * from "./sauce.ts";

export type BuyTarget = { kind: "menu"; id: MenuId } | { kind: "staff"; id: StaffId } | { kind: "fryer" };
export function levelOf(s: GameState, t: BuyTarget): number {
  return t.kind === "menu" ? s.menus[t.id] : t.kind === "staff" ? s.staff[t.id] : s.fryer;
}
export function unlocked(s: GameState, t: BuyTarget): boolean {
  if (t.kind === "fryer") return true;
  if (t.kind === "menu") {
    const i = MENUS.findIndex((m) => m.id === t.id);
    return s.regions > MENUS[i]!.region && (i === 0 || s.menus[MENUS[i - 1]!.id] > 0);
  }
  const i = STAFF.findIndex((m) => m.id === t.id);
  return s.regions > STAFF[i]!.region && s.menus.yang > 0 && (i === 0 || s.staff[STAFF[i - 1]!.id] > 0);
}
const costAt = (s: GameState, t: BuyTarget, lv: number) => (t.kind === "menu" ? (hasCard(s, "bargain") ? (menuCost(t.id, lv) * BigInt(100 - F.card.menuOff)) / 100n : menuCost(t.id, lv)) : t.kind === "staff" ? staffCost(t.id, lv) : fryerCost(lv));
/** want만큼(0이면 살 수 있는 만큼) 살 때의 개수와 값 */
export function quote(s: GameState, t: BuyTarget, want: number): { count: number; cost: Won } {
  const lv = levelOf(s, t);
  const max = Math.max(0, B.maxLevel - lv);
  let cost = 0n, count = 0;
  if (want > 0) {
    for (; count < Math.min(want, max); count++) cost += costAt(s, t, lv + count);
    return { count, cost };
  }
  while (count < max) {
    const c = costAt(s, t, lv + count);
    if (cost + c > s.money) break;
    cost += c; count++;
  }
  return count ? { count, cost } : { count: Math.min(1, max), cost: max ? costAt(s, t, lv) : 0n };
}

/* ---------- 행동 ---------- */
export type GameEvent =
  | { type: "menu_open"; id: MenuId } | { type: "staff_join"; id: StaffId } | { type: "staff_story"; id: StaffId } | { type: "staff_perk"; id: StaffId }
  | { type: "milestone"; level: number } | { type: "group_start" } | { type: "group_end"; reward: Won; perfect: boolean; cleared: boolean }
  | { type: "story_done"; region: number } | { type: "research_done"; id: ResearchId } | FunEvent | FryEvent;

export function rollDay(s: GameState, now: number): void {
  const day = kstDay(now);
  if (s.daily.day !== day) s.daily = { day, taps: 0, upgrades: 0, group: 0 };
}

/** 손을 댔다. 너무 빠른 입력이면 받지 않는다. */
function touch(s: GameState, now: number): boolean {
  if (s.tapBudget < 1) return false;
  s.tapBudget -= 1; s.actAt = now; s.simmerUntil = 0;
  return true;
}
export interface TapResult { won: Won; spark: boolean; events: GameEvent[] }
/** 화면을 누르면 불이 세진다. onSpark: 튀어오른 황금 조각을 바로 눌렀는지 */
export function tap(s: GameState, now: number, onSpark = false): TapResult | null {
  if (!touch(s, now)) return null;
  const events: GameEvent[] = [];
  if (!onSpark || !sparkLive(s, now)) { s.heat = Math.min(1, s.heat + R.tapHeat); return { won: 0n, spark: false, events }; }
  const won = ((tapValue(s, now) * pm(comboPermille(s, s.combo))) / PM) * sparkMult(s) * feverMult(s, now);
  s.spark = null; s.sparks++; s.comboAt = now;
  earn(s, won);
  feed(s, F.spark.pieces, true, now, events as FunEvent[]);
  addFever(s, F.fever.perSpark, now, events as FunEvent[]);
  return { won, spark: true, events };
}

/** 한 번 건질 때의 값(콤보·피버·바삭 전). 오래 익히는 메뉴일수록 많이 건진다. */
export const batchValue = (s: GameState, menu: MenuId, now: number): Won => (tapValue(s, now) * BigInt(R.pieces * COOK[menu])) / BigInt(R.baseMs);
export type ScoopResult =
  | { ok: false; why: "raw" | "empty" }
  | { ok: true; won: Won; quality: Quality; menu: MenuId; jackpot: boolean; fever: boolean; combo: number; tierUp: boolean; wanted: boolean; events: GameEvent[] };
/** i번째 튀김기를 건진다. 덜 익었으면 그대로 둔다. */
export function scoop(s: GameState, i: number, now: number): ScoopResult | null {
  const v = s.vats[i];
  if (!v || i >= vatsOpen(s) || s.group || (s.battle && !battleOn(s, now)) || !touch(s, now)) return null;
  if (v.wait > 0) return { ok: false, why: "empty" };
  const q = quality(s, v, now);
  if (!q) return { ok: false, why: "raw" };
  const before = s.combo, fever = now < s.feverUntil, events: GameEvent[] = [], menu = v.menu, wanted = !s.battle && s.guest?.want === menu;
  if (q === "crisp") { s.combo++; s.crisps++; } else if (q === "early") s.combo = Math.floor(s.combo / 2); // 기다리지 않고 막 건지면 콤보가 쌓이지 않는다
  s.comboAt = now;
  if (s.combo > s.bestCombo) s.bestCombo = s.combo;
  const p = comboPermille(s, s.combo);
  let won = ((batchValue(s, menu, now) * pm(R.pay[q]) * pm(p)) / (PM * PM)) * feverMult(s, now);
  const jackpot = s.jackpotArmed;
  if (jackpot) { won *= BigInt(B.jackpot.mult); s.jackpotArmed = false; s.jackpotReadyAt = now + B.jackpot.cooldownMs; }
  s.taps++; s.daily.taps++;
  earn(s, won);
  reload(v, R.dropMs);
  if (s.battle) battlePoints(s, (q === "crisp" ? F.battle.crisp : F.battle.plain) * Math.min(2000, p) * (COOK[menu] / R.baseMs), now, events as FunEvent[]);
  else feed(s, (q === "crisp" ? 2 : 1) + (wanted ? 1 : 0), true, now, events as FunEvent[]);
  addFever(s, q === "crisp" ? F.fever.crisp : F.fever.plain, now, events as FunEvent[]);
  return { ok: true, won, quality: q, menu, jackpot, fever, combo: s.combo, tierUp: p > comboPermille(s, before), wanted, events };
}

/* ---------- 배달 ---------- */
export const rideOpen = (s: GameState) => s.staff.neighbor > 0 || s.legacy > 0;
/** 더 늦은 날이 되어야 다시 찬다. 시계를 앞뒤로 돌려도 늘어나지 않는다. */
export const ridesLeft = (s: GameState, now: number) => (s.ride.day >= kstDay(now) ? Math.max(0, RIDE.perDay - s.ride.used) : RIDE.perDay);
/** 출발할 때 한 번을 쓴다. 남은 횟수가 없으면 보상 없는 연습이다. */
export function startRide(s: GameState, now: number): { paid: boolean } | null {
  if (!rideOpen(s) || s.group || s.battle) return null;
  if (!ridesLeft(s, now)) return { paid: false };
  const day = kstDay(now);
  s.ride = s.ride.day >= day ? { day: s.ride.day, used: s.ride.used + 1 } : { day, used: 1 };
  return { paid: true };
}
export function finishRide(s: GameState, r: { region: number; coins: number; stars: number; got: readonly IngId[]; quit?: boolean }, paid: boolean, now: number): { won: Won; best: boolean } {
  const best = !r.quit && r.coins > (s.rideBest[r.region] ?? 0);
  if (best) s.rideBest[r.region] = r.coins;
  if (!paid) return { won: 0n, best };
  const won = (groupUnit(s, now) * BigInt(r.coins * RIDE.coin + r.stars * RIDE.star) * pm(fxPermille(s, "ride"))) / PM;
  s.rides++; earn(s, won);
  for (const id of r.got) addIngredient(s, id, 1);
  return { won, best };
}

export function buy(s: GameState, t: BuyTarget, want = 1): GameEvent[] | null {
  if (!unlocked(s, t)) return null;
  const { count, cost } = quote(s, t, want);
  if (!count || cost > s.money) return null;
  s.money -= cost;
  const from = levelOf(s, t), to = from + count, ev: GameEvent[] = [];
  s.daily.upgrades += count;
  simmer(s, s.lastSeen); // 물건을 사는 동안 닭이 타지 않게 약불로 둔다
  if (t.kind === "menu") { s.menus[t.id] = to; if (!from && t.id === "yang" && !s.legacy) giftRegion(s, 0, PANTRY.start); if (!from) ev.push({ type: "menu_open", id: t.id }); }
  else if (t.kind === "fryer") s.fryer = to;
  else {
    s.staff[t.id] = to;
    if (!from) ev.push({ type: "staff_join", id: t.id });
    if (from < 10 && to >= 10) ev.push({ type: "staff_story", id: t.id });
    if (from < STAFF_PERK_LEVEL && to >= STAFF_PERK_LEVEL) ev.push({ type: "staff_perk", id: t.id });
  }
  if (doublings(to) > doublings(from)) ev.push({ type: "milestone", level: to });
  return ev;
}

export const nextRegion = (s: GameState) => REGIONS[s.regions] ?? null;
export const regionReady = (s: GameState) => !!nextRegion(s) && s.rivals >= s.regions && s.money >= nextRegion(s)!.cost;
export function openRegion(s: GameState): boolean {
  if (!regionReady(s)) return false;
  s.money -= nextRegion(s)!.cost;
  s.regions++;
  giftRegion(s, s.regions - 1, PANTRY.region);
  s.regionEarned = 0n;
  return true;
}
export const canInherit = (s: GameState) => s.rivals >= REGIONS.length;
export const handDown = (s: GameState, now: number): GameState | null => (canInherit(s) ? inherit(s, now) : null);

export const researchOpen = (s: GameState) => s.menus[MENUS[RESEARCH_MENU_INDEX].id] > 0 || s.legacy > 0;
export const researchMs = (id: ResearchId, lv: number) => Number(geometric(BigInt(RESEARCH.find((r) => r.id === id)!.baseMs), RESEARCH_TIME_GROWTH, lv));
export const researchTime = (s: GameState, id: ResearchId) => Math.round(researchMs(id, s.research[id]) / (hasCard(s, "scholar") ? F.card.research : 1));
export function startResearch(s: GameState, id: ResearchId, now: number): boolean {
  if (!researchOpen(s) || s.researching || s.research[id] >= RESEARCH_MAX) return false;
  s.researching = { id, endsAt: now + researchTime(s, id) };
  return true;
}

export const rushOpen = (s: GameState) => s.menus.soy_hot > 0;
export const jackpotOpen = (s: GameState) => s.regions > 1;
export function startRush(s: GameState, now: number): boolean {
  if (!rushOpen(s) || now < s.rushReadyAt) return false;
  s.rushUntil = now + B.rush.ms;
  s.rushReadyAt = now + B.rush.ms + B.rush.cooldownMs;
  return true;
}
export function armJackpot(s: GameState, now: number): boolean {
  if (!jackpotOpen(s) || s.jackpotArmed || now < s.jackpotReadyAt) return false;
  s.jackpotArmed = true;
  return true;
}

/* ---------- 단체 주문 ---------- */
export const openMenus = (s: GameState): MenuId[] => MENUS.filter((m) => s.menus[m.id] > 0).map((m) => m.id);
/** 단체 주문 때 누르는 메뉴판: 최근에 연 메뉴 4개까지 */
export const groupChoices = (s: GameState): MenuId[] => openMenus(s).slice(-4);
/** normal: 차례대로 / memory: 잠깐 보고 외워서(보상 2배) / speed: 주문이 많고 시간이 짧음(보상 1.5배) */
export function startGroup(s: GameState, now: number, kind?: GroupKind): boolean {
  const choices = groupChoices(s);
  if (s.group || s.battle || choices.length < 2) return false;
  const roll = rand(s);
  kind ??= s.groupsDone < 2 ? "normal" : roll < 0.4 ? "normal" : roll < 0.7 ? "memory" : "speed";
  const spec = B.group.kinds[kind], wants: MenuId[] = [];
  for (let i = 0; i < spec.orders; i++) wants.push(choices[Math.floor(rand(s) * choices.length)]!);
  if (new Set(wants).size === 1) wants[2] = choices[(choices.indexOf(wants[2]!) + 1) % choices.length]!;
  s.group = { kind, wants, step: 0, missed: 0, hideAt: spec.showMs ? now + spec.showMs : 0, endsAt: now + spec.timeMs + spec.showMs };
  s.hen = null; s.spark = null;
  return true;
}
/** 외우는 주문에서 지금 i번째 주문이 보이는지. 두 번 틀리면 다시 보여 준다. */
export const orderVisible = (s: GameState, i: number, now: number) => { const g = s.group; return !!g && (!g.hideAt || now < g.hideAt || i < g.step || g.missed >= 2); };
function endGroup(s: GameState, now: number, events: GameEvent[]): void {
  const g = s.group!, cleared = g.step >= g.wants.length, perfect = cleared && g.missed === 0;
  const reward = cleared ? (groupPay(s, now) * BigInt(perfect ? B.group.clearMult * 2 : B.group.clearMult) * pm(B.group.kinds[g.kind].permille)) / PM : 0n;
  s.group = null;
  s.groupAt = s.playMs + B.group.minMs + Math.floor(rand(s) * (B.group.maxMs - B.group.minMs));
  events.push({ type: "group_end", reward, perfect, cleared });
  if (cleared) { earn(s, reward); s.groupsDone++; s.daily.group++; addFever(s, F.fever.perGroup, now, events as FunEvent[]); }
}
const groupPay = (s: GameState, now: number) => ((groupUnit(s, now) * pm(fxPermille(s, "group"))) / PM) * (hasCard(s, "party_host") ? BigInt(F.card.group) : 1n);
export function serveGroup(s: GameState, id: MenuId, now: number): { correct: boolean; won: Won; events: GameEvent[] } | null {
  const g = s.group, events: GameEvent[] = [];
  if (!g || now >= g.endsAt) return null;
  if (g.wants[g.step] !== id) { g.missed++; g.endsAt -= 1500; return { correct: false, won: 0n, events }; }
  g.step++;
  if (g.hideAt) g.hideAt = Math.min(g.hideAt, now); // 누르기 시작하면 가린다
  const won = (groupPay(s, now) * BigInt(B.group.eachMult * B.group.kinds[g.kind].permille)) / 1000n;
  earn(s, won);
  if (g.step >= g.wants.length) endGroup(s, now, events);
  return { correct: true, won, events };
}

/* ---------- 시간 ---------- */
export interface TickResult { events: GameEvent[]; rushWon: Won; rushTaps: number }
/** 화면이 켜져 있는 동안 dt(ms)만큼 진행한다. paused: 창을 읽거나 배달을 나가 튀김기를 볼 수 없는 때 */
export function tick(s: GameState, dt: number, now: number, paused = false): TickResult {
  const events: GameEvent[] = [];
  dt = Math.max(0, Math.min(1000, dt));
  rollDay(s, now);
  s.playMs += dt;
  s.tapBudget = Math.min(B.maxTapsPerSec, s.tapBudget + (dt * B.maxTapsPerSec) / 1000);
  if (s.group) holdDuringGroup(s, dt); // 주문을 맞히는 동안 콤보·피버·손님의 시간은 멈춘다
  if (s.combo && !paused && now - s.comboAt > comboWindow() && !resting(s, now)) s.combo = 0;
  if (s.combo && now - s.actAt > 60_000) s.combo = 0;
  if (!paused) fryTick(s, dt, now, events as FryEvent[], (v) => { const won = batchValue(s, v.menu, now); earn(s, won); return won; });

  const micro = (autoMicroPerSec(s) * BigInt(Math.round(dt))) / PM + s.carry;
  earn(s, micro / 1_000_000n);
  s.carry = micro % 1_000_000n;

  let rushTaps = 0, rushWon = 0n;
  if (now < s.rushUntil + dt && s.rushUntil) {
    const upto = (t: number) => Math.floor((t * B.rush.tapsPerSec) / 1000);
    const end = Math.min(now, s.rushUntil), start = Math.max(now - dt, s.rushUntil - B.rush.ms);
    if (end > start) {
      const t0 = s.rushUntil - B.rush.ms;
      rushTaps = upto(end - t0) - upto(start - t0);
      rushWon = ((tapValue(s, now) * pm(comboPermille(s, s.combo))) / PM) * feverMult(s, now) * BigInt(rushTaps);
      earn(s, rushWon);
    }
  }
  finishResearch(s, now, events);
  spendCredits(s, now, events);
  if (s.group && now >= s.group.endsAt) endGroup(s, now, events);
  if (!s.group && !s.battle && !s.hen && now >= s.feverUntil && !s.guest?.until && s.playMs >= s.groupAt && startGroup(s, now)) events.push({ type: "group_start" });
  if (s.stories < s.regions && s.regionEarned >= REGIONS[s.stories]!.goal) {
    s.stories++;
    events.push({ type: "story_done", region: s.stories - 1 });
  }
  events.push(...funTick(s, dt, now));
  s.lastSeen = now;
  return { events, rushWon, rushTaps };
}
function finishResearch(s: GameState, now: number, events: GameEvent[]): void {
  const q = s.researching;
  if (!q || now < q.endsAt) return;
  s.research[q.id] = Math.min(RESEARCH_MAX, s.research[q.id] + 1);
  s.researching = null;
  events.push({ type: "research_done", id: q.id });
}

/** 쉬는 동안 번 돈. 앱을 다시 열 때 한 번 부른다. 돈은 claimOffline에서 받는다. */
export interface Offline { ms: number; won: Won; capped: boolean }
export function offline(s: GameState, now: number): Offline | null {
  const away = now - s.lastSeen;
  if (away < B.offlineMinMs) return null;
  const ms = Math.min(away, B.offlineMaxMs);
  let p = B.offlinePermille + s.research.fresh_oil * RESEARCH[4].per * 0.5;
  if (hasPerk(s, "daughter1")) p *= 1.2;
  if (hasCard(s, "night_shift")) p *= F.card.night;
  p = (p * fxPermille(s, "offline")) / 1000;
  const won = (((autoMicroPerSec(s) * BigInt(Math.floor(ms / 1000))) / 1_000_000n) * pm(Math.round(p))) / PM;
  return won > 0n ? { ms, won, capped: away > B.offlineMaxMs } : null;
}
export function claimOffline(s: GameState, o: Offline, now: number): void {
  earn(s, o.won);
  s.lastSeen = now;
}

/* ---------- 황금알 아이템 효과 ---------- */
export type UseCheck = "ok" | "no_auto" | "no_research" | "group_busy" | "unknown";
export function canUseItem(s: GameState, itemId: string): UseCheck {
  if (itemId === "golden_spatula") return "ok";
  if (itemId === "time_fridge") return autoPerSec(s) > 0n ? "ok" : "no_auto";
  if (itemId === "secret_note") return s.researching ? "ok" : "no_research";
  if (itemId === "group_flyer") return !s.group && !s.battle && groupChoices(s).length >= 2 ? "ok" : "group_busy";
  return "unknown";
}
/** key가 이미 반영된 사용이면 아무 일도 하지 않는다. */
export function applyItem(s: GameState, itemId: string, key: string, now: number): { events: GameEvent[]; won: Won } {
  const events: GameEvent[] = [];
  if (s.applied.includes(key)) return { events, won: 0n };
  if (itemId === "golden_spatula") s.spatulaUntil = Math.max(now, s.spatulaUntil) + B.spatula.ms;
  else if (Object.hasOwn(s.credits, itemId)) s.credits[itemId as keyof GameState["credits"]]++;
  s.applied = [...s.applied, key].slice(-200);
  return { events, won: spendCredits(s, now, events) };
}
/** 서버의 답을 기다리는 사이 연구가 끝나거나 단체 주문이 먼저 와도 쓴 아이템이 헛되지 않게 한다. */
function spendCredits(s: GameState, now: number, events: GameEvent[]): Won {
  const c = s.credits;
  let won = 0n;
  if (c.time_fridge && autoPerSec(s) > 0n) { won = autoPerSec(s) * BigInt((B.fridgeMs / 1000) * c.time_fridge); c.time_fridge = 0; earn(s, won); }
  if (c.secret_note && s.researching) { c.secret_note--; s.researching.endsAt = now; finishResearch(s, now, events); }
  if (c.group_flyer && !s.group && startGroup(s, now)) { c.group_flyer--; events.push({ type: "group_start" }); }
  return won;
}
/** 기기 시계를 앞으로 돌렸다가 되돌리면 대기 시간이 끝없이 길어진다. 정상 범위로 줄인다. */
export function clampTimers(s: GameState, now: number): void {
  if (s.ride.day > kstDay(now + 30 * 86_400_000)) s.ride.day = kstDay(now); // 시계가 크게 틀렸던 폰이 오래 막히지 않게
  s.rushUntil = Math.min(s.rushUntil, now + B.rush.ms);
  s.rushReadyAt = Math.min(s.rushReadyAt, now + B.rush.ms + B.rush.cooldownMs);
  s.jackpotReadyAt = Math.min(s.jackpotReadyAt, now + B.jackpot.cooldownMs);
  s.spatulaUntil = Math.min(s.spatulaUntil, now + 96 * B.spatula.ms);
  if (s.researching) s.researching.endsAt = Math.min(s.researching.endsAt, now + researchMs(s.researching.id, s.research[s.researching.id]));
  s.feverUntil = Math.min(s.feverUntil, now + F.fever.ms * F.card.feverX);
  s.simmerUntil = Math.min(s.simmerUntil, now + R.simmerMs);
  if (s.comboAt > now) s.comboAt = 0;
  if (s.actAt > now) s.actAt = 0;
  if (s.lastSeen > now) s.lastSeen = now;
}

export const dailyProgress = (s: GameState, id: DailyId) => Math.min(s.daily[id], B.daily[id]);
