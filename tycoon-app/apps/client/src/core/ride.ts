// 배달 달리기 한 판. 화면과 돈을 모르며, 같은 씨앗과 같은 조작에는 늘 같은 길이 나온다.
import { INGREDIENTS, RIDE as R, type IngId } from "./content-play.ts";

/** y: 앞으로 남은 거리(0 = 오토바이 자리). 음수면 지나갔다. */
export interface RideThing { kind: "block" | "coin" | "ing"; lane: number; y: number; look: number; id?: IngId; gone?: boolean }
export type RideEvent = { type: "coin"; lane: number } | { type: "ing"; id: IngId; lane: number } | { type: "hit"; lane: number } | { type: "end" };
export interface Ride {
  region: number; t: number; lane: number; dist: number; warm: number; coins: number; got: IngId[]; hurtUntil: number; things: RideThing[]; done: boolean;
  seed: number; nextRow: number; free: number; rows: number;
}
const FAR = 190;
export function newRide(region: number, seed: number): Ride {
  return { region, t: 0, lane: 1, dist: 0, warm: R.warmth, coins: 0, got: [], hurtUntil: 0, things: [], done: false, seed: seed >>> 0 || 1, nextRow: 150, free: 1, rows: 0 };
}
function rnd(r: Ride): number { let t = (r.seed = (r.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const lerp = ([a, b]: readonly [number, number] | readonly number[], p: number) => a! + (b! - a!) * p;
export const rideSpeed = (r: Ride) => lerp(R.speed, Math.min(1, r.t / R.ms));

/** 다음 줄. 비어 있는 길(free)이 한 칸씩만 옮겨 가므로 언제나 피할 수 있다. */
function row(r: Ride): void {
  const p = Math.min(1, r.t / R.ms), y = FAR, prev = r.free;
  r.rows++;
  const step = Math.floor(rnd(r) * 3) - 1;
  r.free = Math.max(0, Math.min(R.lanes - 1, r.free + step));
  const others = [0, 1, 2].filter((l) => l !== r.free);
  // 길이 바뀌는 줄에서는 앞 줄의 빈칸도 비워 두어 옆으로 옮길 틈을 준다.
  const blocks = others.filter((l) => !(l === prev && prev !== r.free) && rnd(r) < 0.55 + p * 0.35);
  for (const lane of blocks) r.things.push({ kind: "block", lane, y, look: Math.floor(rnd(r) * 3) });
  if (r.rows % 6 === 0) { const pool = INGREDIENTS.filter((x) => x.region === r.region || (x.region === 0 && rnd(r) < 0.4)); r.things.push({ kind: "ing", lane: r.free, y, look: 0, id: pool[Math.floor(rnd(r) * pool.length)]!.id }); }
  else if (rnd(r) < 0.8) for (let k = 0; k < 2; k++) r.things.push({ kind: "coin", lane: r.free, y: y + k * 13 - 6, look: 0 });
}
export function steer(r: Ride, dir: -1 | 1): boolean {
  const to = r.lane + dir;
  if (r.done || to < 0 || to >= R.lanes) return false;
  r.lane = to; return true;
}
/** dt(ms)만큼 달린다. 큰 dt는 잘게 나누어 건너뛰지 않게 한다. */
export function rideStep(r: Ride, dt: number): RideEvent[] {
  const ev: RideEvent[] = [];
  for (let left = Math.min(250, dt); left > 0 && !r.done; left -= 16) {
    const d = Math.min(16, left), go = (rideSpeed(r) * (r.t < r.hurtUntil ? 0.55 : 1) * d) / 1000;
    r.t += d; r.dist += go;
    for (const x of r.things) {
      x.y -= go;
      if (x.gone || x.lane !== r.lane || x.y > 11 || x.y < -9) continue;
      if (x.kind === "block") { if (r.t < r.hurtUntil) continue; x.gone = true; r.hurtUntil = r.t + R.hurtMs; r.warm = Math.max(0, r.warm - 1); ev.push({ type: "hit", lane: x.lane }); }
      else { x.gone = true; if (x.kind === "coin") { r.coins++; ev.push({ type: "coin", lane: x.lane }); } else { r.got.push(x.id!); ev.push({ type: "ing", id: x.id!, lane: x.lane }); } }
    }
    r.things = r.things.filter((x) => x.y > -40);
    r.nextRow -= go;
    // 끝나기 전 마지막 구간은 비워 도착하는 모습을 보여 준다.
    if (r.nextRow <= 0 && r.t < R.ms - 2_200) { row(r); r.nextRow = lerp(R.rowGap, Math.min(1, r.t / R.ms)); }
    if (r.t >= R.ms) { r.done = true; ev.push({ type: "end" }); }
  }
  return ev;
}
/** 별: 식지 않은 만큼 1~3개. 다 식어도 도착하면 1개는 준다. */
export const rideStars = (r: Pick<Ride, "warm" | "coins">) => Math.max(1, r.warm);
