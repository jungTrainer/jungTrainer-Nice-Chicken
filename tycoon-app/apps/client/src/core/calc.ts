// 돈 계산. 상태를 읽기만 하는 함수들과, 돈을 더하는 earn·난수 rand.
import { BALANCE as B, MENUS, REGIONS, RESEARCH, STAFF, STAFF_PERK_LEVEL, STAFF_TRIPLE_LEVEL, type MenuId, type StaffId } from "./content.ts";
import { FUN as F, GUESTS, type CardId } from "./content-fun.ts";
import { FRY, PANTRY } from "./content-play.ts";
import { fxPermille } from "./sauce.ts";
import { geometric, type Won } from "./money.ts";
import type { GameState } from "./state.ts";

/* ---------- 계산 ---------- */
export const doublings = (lv: number) => B.milestones.filter((m) => lv >= m).length;
const levelPower = (lv: number) => BigInt(lv) << BigInt(doublings(lv));
export const nextMilestone = (lv: number): number | null => B.milestones.find((m) => m > lv) ?? null;

export const PM = 1000n;
export const hasPerk = (s: GameState, id: StaffId) => s.staff[id] >= STAFF_PERK_LEVEL;
export const pm = (v: number) => BigInt(v);

export const hasCard = (s: GameState, id: CardId) => s.cards.includes(id);
/** 도감에서 모은 별의 수 */
export const dexTotal = (s: GameState) => GUESTS.reduce((n, g) => n + F.dexSteps.filter((k) => s.guests[g.id] >= k).length, 0);

/** 메뉴 1개가 한 조각당 더해 주는 값(배율 전). 레벨마다 첫 값의 20%씩, 고비 레벨마다 2배 */
export function menuPiece(id: MenuId, lv: number): Won {
  return (MENUS.find((m) => m.id === id)!.piece * BigInt(lv + 4) * (1n << BigInt(doublings(lv)))) / 5n;
}
/** 한 조각을 팔 때 버는 돈: 열린 메뉴 값의 합 × 전체 배율 */
export function pieceValue(s: GameState): Won {
  let v = 0n;
  for (const m of MENUS) if (s.menus[m.id]) v += menuPiece(m.id, s.menus[m.id]);
  for (let i = 1; i < s.regions; i++) v = (v * pm(REGIONS[i]!.permille)) / PM;
  v = (v * pm(1000 + s.research.secret_sauce * RESEARCH[0].per)) / PM;
  if (hasPerk(s, "grandson")) v = (v * 1200n) / PM;
  v = (v * pm(1000 + s.sauces.length * PANTRY.permille)) / PM;
  v = (v * pm(1000 + dexTotal(s) * F.dexPermille) * pm(1000 + s.trophies * F.trophyPermille)) / (PM * PM);
  return v * (pm(B.legacyPermille) / PM) ** BigInt(s.legacy);
}
export const comboWindow = () => FRY.comboMs;
/** [콤보 수, 배율]. 비법 '멈추지 않는 손'이 있으면 한 단계가 더 생긴다. */
export const comboTiers = (s: GameState): readonly (readonly [number, number])[] => (hasCard(s, "long_combo") ? [...B.comboTiers, F.card.comboTier] : B.comboTiers);
export function comboPermille(s: GameState, combo: number): number {
  let p = 1000;
  for (const [at, v] of comboTiers(s)) if (combo >= at) p = v;
  return p;
}
/** 튀김기 레벨만큼 한 번에 건지는 조각이 늘어난다(레벨 × FRY.pieces) */
export const fryerPieces = (lv: number) => BigInt(lv);
/** 직접 튀긴 것의 기준값(튀김기 레벨만큼의 조각). 건지면 이 값의 FRY.pieces배 남짓을 번다. 가족이 많아져도 손맛이 남도록 가족 수익의 5%를 함께 더한다. */
export function tapValue(s: GameState, now: number): Won {
  let v = pieceValue(s) * fryerPieces(s.fryer) + (autoPerSec(s) * pm(B.tapShareOfAuto)) / PM;
  v = (v * pm(1000 + s.research.crispy * RESEARCH[1].per)) / PM;
  if (hasPerk(s, "neighbor")) v = (v * 1300n) / PM;
  if (hasCard(s, "strong_arm")) v = (v * BigInt(F.card.hand * 10)) / 10n;
  v = (v * pm(fxPermille(s, "hand"))) / PM;
  if (now < s.spatulaUntil) v = (v * pm(B.spatula.permille)) / PM;
  return v;
}
/** 가족 1명이 1초에 튀기는 조각 수 × 1000 */
export function staffRate(id: StaffId, lv: number): bigint {
  if (!lv) return 0n;
  const r = BigInt(STAFF.find((x) => x.id === id)!.rate) * levelPower(lv);
  return lv >= STAFF_TRIPLE_LEVEL ? r * 3n : r;
}
/** 가족이 1초에 버는 돈 × 1,000,000 (소수점 보존) */
export function autoMicroPerSec(s: GameState): bigint {
  let rate = 0n;
  for (const x of STAFF) rate += staffRate(x.id, s.staff[x.id]);
  let v = pieceValue(s) * rate * pm(1000 + s.research.training * RESEARCH[2].per); // 조각‰ × ‰
  if (hasPerk(s, "soninlaw")) v = (v * 1300n) / PM;
  v = (v * pm(fxPermille(s, "auto"))) / PM;
  return hasCard(s, "quick_family") ? (v * BigInt(F.card.family * 10)) / 10n : v;
}
export const autoPerSec = (s: GameState): Won => autoMicroPerSec(s) / 1_000_000n;

export const menuCost = (id: MenuId, lv: number): Won => geometric(MENUS.find((m) => m.id === id)!.cost, B.menuCostGrowth, lv);
export const fryerCost = (lv: number): Won => geometric(B.fryerCostBase, B.fryerCostGrowth, lv - 1);
export const staffCost = (id: StaffId, lv: number): Won => geometric(STAFF.find((x) => x.id === id)!.cost, B.staffCostGrowth, lv);

/** 단체 주문·황금닭·대결 보상의 기준값 */
export function groupUnit(s: GameState, now: number): Won {
  const byTap = tapValue(s, now), byAuto = autoPerSec(s) / 2n;
  let v = byTap > byAuto ? byTap : byAuto;
  v = (v * pm(1000 + s.research.menu_board * RESEARCH[3].per)) / PM;
  if (hasPerk(s, "ato")) v = (v * 1500n) / PM;
  return v;
}

export function rand(s: GameState): number {
  // mulberry32: 상태에 씨앗을 두어 저장·재현이 된다.
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function earn(s: GameState, won: Won): void {
  s.money += won; s.earned += won; s.earnedAll += won; s.regionEarned += won;
}
