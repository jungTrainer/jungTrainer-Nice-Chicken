// 배달 달리기 한 판. 화면과 돈을 모르며, 같은 씨앗과 같은 조작에는 늘 같은 길이 나온다.
import { INGREDIENTS, RIDE as R, ROADS, type IngId } from "./content-play.ts";

/** y: 앞으로 남은 거리(0 = 오토바이 자리). 음수면 지나갔다. trick: 그 길에만 있는 특별한 것, walk: 오가는 두 줄 */
export interface RideThing { kind: "block" | "coin" | "ing"; lane: number; y: number; look: number; id?: IngId; gone?: boolean; trick?: boolean; walk?: [number, number] }
export type RideEvent = { type: "coin"; lane: number } | { type: "ing"; id: IngId; lane: number } | { type: "hit" | "slide" | "fly" | "bonus"; lane: number } | { type: "end" };
export interface Ride {
  region: number; t: number; lane: number; dist: number; warm: number; coins: number; got: IngId[]; hurtUntil: number; flyUntil: number; things: RideThing[]; done: boolean;
  /** nextY: 다음 줄이 놓일 자리 */
  seed: number; nextY: number; free: number; rows: number;
}
/** 화면 위쪽 끝보다 먼 곳에서 놓아야 갑자기 나타나지 않는다. */
const FAR = 300;
export function newRide(region: number, seed: number): Ride {
  const r: Ride = { region, t: 0, lane: 1, dist: 0, warm: R.warmth, coins: 0, got: [], hurtUntil: 0, flyUntil: 0, things: [], done: false, seed: seed >>> 0 || 1, nextY: 150, free: 1, rows: 0 };
  lay(r); return r;
}
function rnd(r: Ride): number { let t = (r.seed = (r.seed + 0x6d2b79f5) >>> 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const lerp = ([a, b]: readonly [number, number] | readonly number[], p: number) => a! + (b! - a!) * p;
export const rideSpeed = (r: Ride) => lerp(R.speed, Math.min(1, r.t / R.ms));

/** 다음 줄. 비어 있는 길(free)이 한 칸씩만 옮겨 가므로 언제나 피할 수 있다. */
function row(r: Ride, y: number, p: number): void {
  const prev = r.free, trick = ROADS[r.region]!.trick;
  r.rows++;
  r.free = Math.max(0, Math.min(R.lanes - 1, r.free + Math.floor(rnd(r) * 3) - 1));
  const others = [0, 1, 2].filter((l) => l !== r.free);
  // 길이 바뀌는 줄에서는 앞 줄의 빈칸도 비워 두어 옆으로 옮길 틈을 준다.
  const blocks = others.filter((l) => !(l === prev && prev !== r.free) && rnd(r) < 0.55 + p * 0.35);
  if (trick === "walk" && prev === r.free && r.free !== 1 && rnd(r) < 0.6) { r.things.push({ kind: "block", lane: others[0]!, y, look: 2, trick: true, walk: [others[0]!, others[1]!] }); blocks.length = 0; }
  for (const lane of blocks) {
    const look = Math.floor(rnd(r) * 3), special = look === 2 && trick !== "walk";
    // 급한 것은 멀리서 빨리 와서 제 줄과 함께 닿는다.
    r.things.push({ kind: "block", lane, y: special && trick === "fast" ? y * R.fast : y, look, ...(special ? { trick: true } : {}) });
    // 장애물 앞에 놓인 동전: 먹고 바로 비켜야 한다.
    if (!(special && (trick === "fly" || trick === "double")) && rnd(r) < 0.4) for (const back of [52, 40, 28]) if (!r.things.some((x) => x.lane === lane && Math.abs(x.y - (y - back)) < 11)) r.things.push({ kind: "coin", lane, y: y - back, look: 0 });
  }
  if (r.rows % 6 === 0) { const pool = INGREDIENTS.filter((x) => x.region === r.region || (x.region === 0 && rnd(r) < 0.4)); r.things.push({ kind: "ing", lane: r.free, y, look: 0, id: pool[Math.floor(rnd(r) * pool.length)]!.id }); }
  else if (rnd(r) < 0.5) for (let k = 0; k < 2; k++) r.things.push({ kind: "coin", lane: r.free, y: y + k * 13 - 6, look: 0 });
}
/** 보이는 곳 너머까지 줄을 놓는다. 도착하기 직전에 닿을 줄은 놓지 않는다. */
function lay(r: Ride): void {
  while (r.nextY < FAR) {
    const at = r.t + (r.nextY / rideSpeed(r)) * 950, p = Math.min(1, at / R.ms);
    if (at < R.ms - 700) row(r, r.nextY, p);
    r.nextY += lerp(R.rowGap, p);
  }
}
export function steer(r: Ride, dir: -1 | 1): boolean {
  const to = r.lane + dir;
  if (r.done || to < 0 || to >= R.lanes) return false;
  r.lane = to; return true;
}
const WALK_MS = 1_900;
/** dt(ms)만큼 달린다. 큰 dt는 잘게 나누어 건너뛰지 않게 한다. */
export function rideStep(r: Ride, dt: number): RideEvent[] {
  const ev: RideEvent[] = [], trick = ROADS[r.region]!.trick;
  for (let left = Math.min(250, dt); left > 0 && !r.done; left -= 16) {
    const d = Math.min(16, left), go = (rideSpeed(r) * (r.t < r.hurtUntil ? 0.55 : 1) * d) / 1000;
    r.t += d; r.dist += go; r.nextY -= go;
    for (const x of r.things) {
      x.y -= x.trick && trick === "fast" ? go * R.fast : go;
      if (x.walk) { const k = (r.t % WALK_MS) / WALK_MS, q = k < 0.5 ? k * 2 : 2 - k * 2; x.lane = x.walk[0] + (x.walk[1] - x.walk[0]) * q; }
      if (x.gone || Math.abs(x.lane - r.lane) > 0.55 || x.y > 11 || x.y < -9) continue;
      if (x.kind === "coin") { x.gone = true; r.coins++; ev.push({ type: "coin", lane: x.lane }); continue; }
      if (x.kind === "ing") { x.gone = true; r.got.push(x.id!); ev.push({ type: "ing", id: x.id!, lane: x.lane }); continue; }
      if (r.t < r.flyUntil) continue;
      if (x.trick && trick === "fly") { x.gone = true; r.flyUntil = r.t + R.flyMs; ev.push({ type: "fly", lane: x.lane }); continue; }
      if (x.trick && trick === "double") { x.gone = true; r.coins += 3; ev.push({ type: "bonus", lane: x.lane }); continue; }
      if (r.t < r.hurtUntil) continue;
      x.gone = true;
      if (x.trick && trick === "slide") { const dir = r.lane === 0 ? 1 : r.lane === 2 ? -1 : rnd(r) < 0.5 ? -1 : 1; r.lane += dir; ev.push({ type: "slide", lane: r.lane }); continue; }
      r.hurtUntil = r.t + R.hurtMs; r.warm = Math.max(0, r.warm - 1); r.coins = Math.max(0, r.coins - R.spill); ev.push({ type: "hit", lane: x.lane });
    }
    r.things = r.things.filter((x) => x.y > -40);
    lay(r);
    if (r.t >= R.ms) { r.done = true; ev.push({ type: "end" }); }
  }
  return ev;
}
/** 별: 식지 않은 만큼 1~3개. 다 식어도 도착하면 1개는 준다. */
export const rideStars = (r: Pick<Ride, "warm" | "coins">) => Math.max(1, r.warm);
