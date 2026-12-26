// 재미 요소: 손님과 도감, 황금 조각, 피버, 황금닭, 비법 카드, 라이벌 대결.
// 화면을 모르며 엔진(engine.ts)의 tap·tick에서 불린다. 돈이나 황금알을 내고 확률을 사는 장치는 없다.
import { BALANCE as B, MENUS, RESEARCH_MAX } from "./content.ts";
import { CARDS, FUN as F, GUESTS, RIVALS, type CardId, type Guest, type GuestId } from "./content-fun.ts";
import { autoPerSec, earn, groupUnit, hasCard, rand, tapValue } from "./calc.ts";
import { INGREDIENTS, PANTRY, type IngId } from "./content-play.ts";
import { addIngredient, fxPermille } from "./sauce.ts";
import type { Won } from "./money.ts";
import { newVats, type GameState } from "./state.ts";

export type FunEvent =
  | { type: "guest_come"; id: GuestId } | { type: "guest_left"; id: GuestId }
  | { type: "guest_done"; id: GuestId; won: Won; byHand: boolean; first: boolean; star: boolean; gift: { id: IngId; n: number } | null }
  | { type: "fever_start" } | { type: "fever_end" } | { type: "spark" } | { type: "hen_come" } | { type: "hen_gone" }
  | { type: "card_offer" } | { type: "battle_end"; index: number; won: boolean; reward: Won };

const guestOf = (id: GuestId): Guest => GUESTS.find((g) => g.id === id)!;
/** 최근에 손으로 누르고 있었는지. 자리를 비운 사이 특별한 손님이나 황금닭이 헛걸음하지 않게 한다. */
const active = (s: GameState, now: number, ms: number) => now - s.actAt <= ms;
export const isFever = (s: GameState, now: number) => now < s.feverUntil;
export const feverMult = (s: GameState, now: number) => (isFever(s, now) ? BigInt(F.fever.mult * (hasCard(s, "hot_fever") ? F.card.feverMult : 1)) : 1n);

/* ---------- 피버 ---------- */
export const feverMs = (s: GameState) => F.fever.ms * (hasCard(s, "hot_fever") ? F.card.feverX : 1);
export function addFever(s: GameState, points: number, now: number, ev: FunEvent[]): void {
  if (isFever(s, now)) return;
  s.feverGauge += (points * fxPermille(s, "fever")) / 1000;
  if (s.feverGauge < F.fever.full) return;
  s.feverGauge = 0;
  s.feverUntil = now + feverMs(s);
  ev.push({ type: "fever_start" });
}

/* ---------- 손님 ---------- */
export const guestPool = (s: GameState) => GUESTS.filter((g) => g.region < s.regions);
function spawnGuest(s: GameState, now: number, ev: FunEvent[]): void {
  const lively = active(s, now, 5000), roll = rand(s) * 100, more = ((hasCard(s, "famous") ? F.card.special : 1) * fxPermille(s, "special")) / 1000;
  const tier = !lively ? "common" : roll < F.guest.starPct * more ? "star" : roll < (F.guest.starPct + F.guest.rarePct) * more ? "rare" : "common";
  const pool = guestPool(s).filter((g) => g.tier === tier);
  // 지금 지점의 손님이 다른 지점 손님보다 두 배 자주 온다.
  const bag = pool.flatMap((g) => (g.region === s.regions - 1 ? [g, g] : [g]));
  const g = s.served ? bag[Math.floor(rand(s) * bag.length)]! : GUESTS[0]; // 첫 손님은 늘 같은 사람
  const open = MENUS.filter((m) => s.menus[m.id] > 0);
  s.guest = { id: g.id, want: open[Math.floor(rand(s) * open.length)]!.id, need: F.guest.need[tier], got: 0, hand: 0, until: tier === "common" ? 0 : now + F.guest.stayMs[tier] };
  ev.push({ type: "guest_come", id: g.id });
}
/** 손님 접시에 n조각을 담는다. */
export function feed(s: GameState, n: number, byHand: boolean, now: number, ev: FunEvent[]): void {
  const g = s.guest;
  if (!g) return;
  g.got += n;
  if (byHand) g.hand += n;
  if (g.got < g.need) return;
  const info = guestOf(g.id), hand = Math.min(g.hand, g.need), counted = hand * 2 >= g.need;
  // 팁은 손으로 튀긴 만큼만 준다. 자리를 비워도 손님은 오지만 도감과 팁은 직접 팔아야 는다.
  const won = ((tapValue(s, now) * BigInt(fxPermille(s, "tip"))) / 1000n) * BigInt(hand) * BigInt(F.guest.tip[info.tier]) * (hasCard(s, "big_tip") ? BigInt(F.card.tip) : 1n) * (hasCard(s, "famous") && info.tier !== "common" ? BigInt(F.card.specialTip) : 1n);
  const before = s.guests[g.id];
  if (counted) s.guests[g.id]++;
  s.guest = null;
  s.guestAt = s.playMs + F.guest.gapMs;
  s.served++;
  earn(s, won);
  const gift = counted && s.menus.yang > 0 ? giveIngredient(s, info) : null;
  ev.push({ type: "guest_done", gift, id: g.id, won, byHand: counted, first: counted && before === 0, star: counted && F.dexSteps.includes(s.guests[g.id]) && before > 0 });
}
/** 손님이 고마워하며 자기 동네 재료를 준다. */
function giveIngredient(s: GameState, g: Guest): { id: IngId; n: number } | null {
  if (rand(s) * 100 >= PANTRY.giftPct[g.tier]) return null;
  const home = rand(s) < 0.7 ? g.region : 0, pool = INGREDIENTS.filter((x) => x.region === home), id = pool[Math.floor(rand(s) * pool.length)]!.id, n = PANTRY.gift[g.tier];
  addIngredient(s, id, n);
  return { id, n };
}
export const dexStars = (visits: number) => F.dexSteps.filter((n) => visits >= n).length;
export const dexComplete = (s: GameState, region: number) => GUESTS.filter((g) => g.region === region).every((g) => s.guests[g.id] > 0);

/* ---------- 황금 조각 ---------- */
/** 막 튀어오른 순간에는 아직 맞지 않는다. 튀김기만 보고 두드려서는 잡히지 않게 한다. */
export const sparkLive = (s: GameState, now: number) => !!s.spark && now >= s.spark.from + F.spark.blindMs && now < s.spark.until;
/** 튀어오른 황금 조각을 눌렀을 때의 값(콤보·피버 포함) */
export const sparkMult = (s: GameState) => BigInt(F.spark.mult * (hasCard(s, "sharp_eye") ? F.card.spark : 1));

/* ---------- 황금닭 ---------- */
export interface HenResult { won: Won; caught: boolean; events: FunEvent[] }
export function hitHen(s: GameState, now: number): HenResult | null {
  const hen = s.hen;
  if (!hen || now >= hen.until || s.tapBudget < 1) return null;
  s.tapBudget -= 1;
  const events: FunEvent[] = [];
  hen.hits++;
  s.actAt = s.comboAt = now; // 닭을 쫓는 동안 콤보가 끊기지 않는다
  let won = tapValue(s, now) * BigInt(F.hen.hitMult);
  const caught = hen.hits >= F.hen.hits;
  if (caught) {
    won += groupUnit(s, now) * BigInt(F.hen.rewardMult) * (hasCard(s, "hen_friend") ? BigInt(F.card.hen) : 1n);
    s.hen = null; s.hensCaught++;
    s.henAt = nextHen(s);
    addFever(s, F.fever.full, now, events);
  }
  earn(s, won);
  return { won, caught, events };
}
function nextHen(s: GameState): number {
  const wait = F.hen.minMs + rand(s) * (F.hen.maxMs - F.hen.minMs);
  return s.playMs + Math.round(wait * (hasCard(s, "hen_friend") ? F.card.henGap : 1));
}

/* ---------- 비법 카드 ---------- */
/** 지금까지 고를 수 있었던 횟수: 세 번째 메뉴를 열 때 1번, 지점을 열 때마다 1번 */
export const picksEarned = (s: GameState) => (s.menus.soy_hot > 0 ? 1 : 0) + (s.regions - 1);
/** 연구를 다 마쳤으면 연구 카드는 쓸모가 없으므로 내놓지 않는다. */
const researchDone = (s: GameState) => Object.values(s.research).every((n) => n >= RESEARCH_MAX);
function offerCards(s: GameState, ev: FunEvent[]): void {
  if (s.offer.length || s.cards.length >= picksEarned(s)) return;
  const left = CARDS.filter((c) => !s.cards.includes(c.id) && !(c.id === "scholar" && researchDone(s))).map((c) => c.id);
  while (s.offer.length < 3 && left.length) s.offer.push(left.splice(Math.floor(rand(s) * left.length), 1)[0]!);
  if (s.offer.length) ev.push({ type: "card_offer" });
}
export function pickCard(s: GameState, id: CardId): boolean {
  if (!s.offer.includes(id)) return false;
  s.cards.push(id);
  s.offer = [];
  return true;
}

/* ---------- 라이벌 대결 ---------- */
export const rivalReady = (s: GameState) => !s.battle && !s.group && s.stories >= s.regions && s.rivals < s.regions;
export const battleGoal = (s: GameState, i: number) => Math.round(RIVALS[i]!.goal * 1000 * Math.max(F.battle.minEase, (s.battleLosses ? F.battle.ease * F.battle.easeMore ** (s.battleLosses - 1) : 1)));
export function startBattle(s: GameState, now: number): boolean {
  if (!rivalReady(s)) return false;
  const i = s.rivals;
  s.battle = { index: i, startsAt: now + F.battle.countdownMs, endsAt: now + F.battle.countdownMs + F.battle.ms, points: 0, goal: battleGoal(s, i) };
  s.combo = 0; s.guest = null; s.hen = null; s.spark = null;
  s.vats = newVats(); s.actAt = now; s.heat = 0;
  return true;
}
/** 상대가 지금까지 판 비율(0~1). 앞서거니 뒤서거니 하도록 속도가 출렁인다. */
export function rivalProgress(s: GameState, now: number): number {
  const b = s.battle;
  if (!b) return 0;
  const p = Math.min(1, Math.max(0, (now - b.startsAt) / (b.endsAt - b.startsAt)));
  return p >= 1 ? 1 : Math.max(0, p - 0.045 * Math.sin(p * Math.PI * 6));
}
export const battleOn = (s: GameState, now: number) => !!s.battle && now >= s.battle.startsAt && now < s.battle.endsAt;
/** 앱을 내리거나 그만두면 진 것으로 치지 않는다. */
export function quitBattle(s: GameState): void { s.battle = null; }
export function battlePoints(s: GameState, points: number, now: number, ev: FunEvent[]): void {
  const b = s.battle;
  if (!b || !battleOn(s, now)) return;
  b.points = Math.max(0, b.points + (points > 0 && isFever(s, now) ? points * F.battle.feverMult : points));
  if (b.points >= b.goal) endBattle(s, true, now, ev);
}
function endBattle(s: GameState, won: boolean, now: number, ev: FunEvent[]): void {
  const index = s.battle!.index, reward = won ? groupUnit(s, now) * BigInt(F.battle.rewardMult) : 0n;
  s.battle = null;
  if (won) { s.rivals++; s.trophies++; s.battleLosses = 0; earn(s, reward); } else s.battleLosses++;
  s.guestAt = s.playMs + 1500; s.sparkAt = Math.max(s.sparkAt, s.playMs + 3000); s.vats = newVats();
  ev.push({ type: "battle_end", index, won, reward });
}

/* ---------- tick에서 부르는 곳 ---------- */
export function funTick(s: GameState, dt: number, now: number): FunEvent[] {
  const ev: FunEvent[] = [];
  if (s.feverUntil && now >= s.feverUntil) { s.feverUntil = 0; ev.push({ type: "fever_end" }); }
  if (s.spark && now >= s.spark.until) s.spark = null;
  if (s.battle && now >= s.battle.endsAt) endBattle(s, false, now, ev);
  const busy = !!s.group || !!s.battle;

  if (!busy && !s.spark && s.playMs >= s.sparkAt && active(s, now, 4000)) {
    const [lo, hi] = F.spark.gap, often = fxPermille(s, "spark") / 1000;
    s.spark = { from: now, until: now + F.spark.lifeMs, x: rand(s) };
    s.sparkAt = s.playMs + Math.max(F.spark.lifeMs + 300, Math.round((F.spark.lifeMs + lo + rand(s) * (hi - lo)) / often));
    ev.push({ type: "spark" });
  }
  if (s.hen && now >= s.hen.until) { s.hen = null; s.henAt = nextHen(s); ev.push({ type: "hen_gone" }); }
  if (!busy && !s.hen && s.playMs >= s.henAt && active(s, now, 5000)) { s.hen = { from: now, until: now + F.hen.lifeMs, hits: 0 }; ev.push({ type: "hen_come" }); }

  if (!busy) {
    if (s.guest?.until && now >= s.guest.until) { ev.push({ type: "guest_left", id: s.guest.id }); s.guest = null; s.guestAt = s.playMs + F.guest.gapMs; }
    if (!s.guest && s.playMs >= s.guestAt) spawnGuest(s, now, ev);
    // 손을 떼고 있으면 가족이 대신 천천히 판다.
    if (s.guest && !active(s, now, 6000) && autoPerSec(s) > 0n) {
      s.helpMs += dt;
      while (s.helpMs >= F.guest.helpMs) { s.helpMs -= F.guest.helpMs; feed(s, 1, false, now, ev); }
    }
  }
  offerCards(s, ev);
  return ev;
}
/** 단체 주문을 맞히는 동안 콤보·피버·손님의 시간을 멈춘다. */
export function holdDuringGroup(s: GameState, gap: number): void {
  if (s.guest?.until) s.guest.until += gap;
  if (s.feverUntil) s.feverUntil += gap;
  if (s.combo) s.comboAt += gap;
}
/** 창을 읽는 동안 gap만큼 시간을 멈춘다. */
export function holdTimers(s: GameState, gap: number): void {
  if (s.group) { s.group.endsAt += gap; if (s.group.hideAt) s.group.hideAt += gap; }
  if (!s.group) holdDuringGroup(s, gap); // 주문 중에는 tick이 이미 멈춰 준다
  if (s.hen) { s.hen.from += gap; s.hen.until += gap; }
  if (s.spark) { s.spark.from += gap; s.spark.until += gap; }
  if (s.battle) { s.battle.startsAt += gap; s.battle.endsAt += gap; }
  if (!s.group) s.groupAt = Math.max(s.groupAt, s.playMs + B.group.afterDialogMs);
  if (!s.hen) s.henAt = Math.max(s.henAt, s.playMs + B.group.afterDialogMs);
}
