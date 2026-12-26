// 튀김 타이밍: 튀김기 세 칸이 저마다 익고, 바삭한 순간에 건지면 가장 많이 번다.
import { FUN as F, RIVALS } from "./content-fun.ts";
import { COOK, FRY as R } from "./content-play.ts";
import { MENUS, STAFF, type MenuId } from "./content.ts";
import { autoPerSec, hasCard, hasPerk, rand } from "./calc.ts";
import { fxPermille } from "./sauce.ts";
import type { GameState, Vat } from "./state.ts";

export type FryEvent = { type: "drop"; vat: number } | { type: "burnt"; vat: number; lost: number } | { type: "rescued"; vat: number; menu: MenuId; won: bigint } | { type: "helped"; vat: number; menu: MenuId };
export type Quality = "early" | "crisp" | "late";

/** 처음 하는 손님에게는 한 칸부터 보여 준다. */
export const vatsOpen = (s: GameState) => (s.legacy || s.taps >= 5 ? R.vats : s.taps >= 2 ? 2 : 1);
const foe = (s: GameState) => (s.battle ? RIVALS[s.battle.index]! : null);
/** 바삭한 때의 시작과 끝 */
export function crispRange(s: GameState): [number, number] {
  const half = R.half * (foe(s)?.window ?? 1) * (hasPerk(s, "daughter2") ? 1.2 : 1) * (fxPermille(s, "window") / 1000);
  return [Math.max(R.ripe + 0.02, 1 - half), Math.min(R.burn - 0.05, 1 + half)];
}
const fever = (s: GameState, now: number) => now < s.feverUntil;
/** 물건을 고르는 동안: 덜 익은 것은 건질 수 있게 될 때까지만 익고, 그 뒤로는 멈춘다. 때는 여전히 손으로 맞춰야 한다. */
export const simmering = (s: GameState, now: number) => !s.battle && now < s.simmerUntil && (s.taps >= 5 || s.legacy > 0) && now >= s.feverUntil && now >= s.rushUntil; // 피버와 주문 폭주는 어차피 타지 않으니 멈추지 않는다
/** 불이 약해 바삭한 채로 기다리는 때: 손을 오래 쉬거나 아직 배우는 동안 */
export const resting = (s: GameState, now: number) => !s.battle && (now - s.actAt > R.idleMs || (s.taps < 5 && !s.legacy));
export const cookSpeed = (s: GameState, now: number) => {
  const f = foe(s), gust = f?.gust ? 1 + 0.55 * Math.sin((now - s.battle!.startsAt) / 900) : 1;
  return (1 + s.heat * R.heatSpeed) * (fever(s, now) ? R.feverSpeed : 1) * (now < s.rushUntil ? R.rushSpeed : 1) * (fxPermille(s, "cook") / 1000) * (f?.speed ?? 1) * gust;
};
export const cookMs = (v: Vat) => COOK[v.menu];
export const quality = (s: GameState, v: Vat, now: number): Quality | null => {
  if (v.wait > 0 || v.p < R.ripe) return null;
  const [lo, hi] = crispRange(s);
  return fever(s, now) ? "crisp" : v.p < lo ? "early" : v.p <= hi ? "crisp" : "late";
};
function nextMenu(s: GameState): MenuId {
  const open = MENUS.filter((m) => s.menus[m.id] > 0).slice(-4).map((m) => m.id);
  if (s.guest && s.menus[s.guest.want] > 0 && rand(s) < 0.4) return s.guest.want;
  return open[Math.floor(rand(s) * open.length)]!;
}
export function reload(v: Vat, wait: number): void { v.wait = wait; v.p = 0; }
const helpers = (s: GameState) => STAFF.filter((x) => s.staff[x.id] > 0).length;

/** sell: 가족이 건진 것을 값으로 바꾸는 일(engine이 맡는다) */
export function fryTick(s: GameState, dt: number, now: number, ev: FryEvent[], sell: (v: Vat) => bigint): void {
  s.heat = Math.max(0, s.heat - (R.cool * dt) / 1000);
  if (s.group || (s.battle && now < s.battle.startsAt)) return;
  const slow = simmering(s, now); if (slow && s.combo) s.comboAt += dt;
  const rest = resting(s, now), safe = fever(s, now) || now < s.rushUntil, family = autoPerSec(s) > 0n, idle = !s.battle && now - s.actAt > R.helpMs, speed = cookSpeed(s, now), n = vatsOpen(s);
  s.vats.forEach((v, i) => {
    if (i >= n) return;
    if (v.wait > 0) {
      v.wait -= dt;
      if (v.wait > 0) return;
      v.wait = 0; v.p = 0; v.menu = nextMenu(s); ev.push({ type: "drop", vat: i });
      return;
    }
    const before = v.p;
    v.p += (dt * speed) / COOK[v.menu];
    if (slow) { v.p = Math.max(before, Math.min(v.p, R.ripe)); return; }
    if (rest) v.p = Math.max(before, Math.min(v.p, 1));
    else if (safe) v.p = Math.max(before, Math.min(v.p, R.burn - 0.12));
    if (idle && family && v.p >= 1) { ev.push({ type: "helped", vat: i, menu: v.menu }); reload(v, R.dropMs + 500); return; } // 수익은 '가족이 버는 돈'에 이미 들어 있다
    if (v.p < R.burn) return;
    if (family && !s.battle && s.playMs >= s.rescueAt) {
      s.rescueAt = s.playMs + R.rescueMs / helpers(s);
      ev.push({ type: "rescued", vat: i, menu: v.menu, won: sell(v) }); reload(v, R.dropMs); return;
    }
    const lost = s.combo; s.combo = hasCard(s, "long_combo") ? Math.floor(s.combo / 2) : 0; s.burns++;
    if (s.battle) s.battle.points = Math.max(0, s.battle.points - F.battle.burnt * 1000);
    ev.push({ type: "burnt", vat: i, lost }); reload(v, R.smokeMs);
  });
}
export function simmer(s: GameState, now: number): void { s.simmerUntil = now + R.simmerMs; }
