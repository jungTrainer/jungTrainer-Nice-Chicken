// 배달 달리기 화면. 길과 부딪힘은 core/ride.ts가 정하고 여기서는 그리고 조작을 전한다.
import { INGREDIENTS, RIDE as R, ROADS, type IngId } from "../core/content-play.ts";
import { rideStars, rideStep, steer, newRide, type Ride } from "../core/ride.ts";
import type { Sound } from "../platform/audio.ts";
import { SPRITES, icon, type Sprite } from "../render/sprites.ts";
import { h, noFling, setText, setWidth } from "./dom.ts";

const W = 130, LEFT = 23, LANE = 28;
/** 지점마다 [길가, 길가 얼룩, 길, 길 얼룩, 가장자리, 가운데 줄] */
const LOOK = [["#7DBB57", "#6BA847", "#C9A066", "#B98F55", "#8A6A3E", "#DDBB86"], ["#F3DCA4", "#E3C480", "#8C93A8", "#7E8599", "#FFF4DC", "#E3E8F2"], ["#2B2D55", "#343A6B", "#4B4F6C", "#43475F", "#F2B92E", "#D9C6A0"],
  ["#F3C3CF", "#EFA9BC", "#C2ADA0", "#B59E91", "#8E7668", "#F7E9E0"], ["#B9B2AC", "#A9A29C", "#77757A", "#6D6B70", "#F4F0E6", "#FFE27A"], ["#A54124", "#8A331C", "#C9683F", "#BA5B34", "#6E2614", "#E08A5C"]] as const;
const laneX = (l: number) => LEFT + LANE * l + LANE / 2;

export interface RideDone { coins: number; stars: number; got: IngId[]; quit: boolean }
/** 달리기를 시작한다. 끝나면 done을 한 번 부르고 화면을 치운다. */
export function openRide(root: HTMLElement, atlas: HTMLImageElement, region: number, o: { sound: Sound; paid: boolean; first: boolean; seed: number; /** 창이 떠 있거나 앱을 내린 동안 */ hold: () => boolean; done: (r: RideDone) => void }): { close(): void; /** 앱을 내렸다. 돌아오면 다시 세고 출발한다. */ pause(): void; ride: Ride } {
  const r = newRide(region, o.seed), road = ROADS[region]!, look = LOOK[region]!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = h("canvas", { "aria-hidden": "true" }), bar = h("i"), warm = h("span", { class: "warm" }), coins = h("b", { class: "jua" }), msg = h("div", { class: "ride-msg jua", role: "status" }), floats = h("div", { class: "floats" });
  const quit = h("button", { class: "btn", text: "그만" });
  const el = h("section", { class: "ride", tabindex: "-1", role: "application", "aria-label": `배달 달리기, ${road.name}` }, canvas, floats, msg,
    h("header", {}, h("div", { class: "ride-top" }, icon("scooter", 1.6), h("span", { class: "bar" }, bar), icon("map", 1.4)), h("div", { class: "ride-info" }, warm, h("span", { class: "coins" }, icon("coin", 1.6), coins), quit)));
  root.append(el); requestAnimationFrame(() => el.focus({ preventScroll: true })); // 출발 창이 닫히며 초점을 되돌린 뒤에
  const box = el.getBoundingClientRect(), H = Math.max(150, Math.min(300, Math.round((W * box.height) / box.width))), base = H - 26;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d")!; g.imageSmoothingEnabled = false;
  const put = (id: Sprite, cx: number, bottom: number) => { const [sx, sy, w, hh] = SPRITES[id]; g.drawImage(atlas, sx, sy, w, hh, Math.round(cx - w / 2), Math.round(bottom - hh), w, hh); };
  let x = laneX(1), last = performance.now(), ready = 1_500, over = 0, held = false, dead = false, tilt = 0, shown = -1;
  const pop = (text: string, lane: number, cls = "") => { const e = h("span", { class: `float go ${cls}`, text }); e.style.left = `${(laneX(lane) / W) * 100}%`; e.style.top = `${((base - 40) / H) * 100}%`; floats.append(e); setTimeout(() => e.remove(), 800); };
  const move = (dir: -1 | 1) => { if (ready > 700 || o.hold()) return; if (steer(r, dir)) { tilt = dir * 5; o.sound.swish(); } };
  const finish = (stars: number, quit = false) => { if (dead) return; dead = true; removeEventListener("keydown", key, true); el.remove(); o.done({ coins: r.coins, stars, got: r.got, quit }); };
  const key = (e: KeyboardEvent) => { if (o.hold()) return; if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) move(e.key === "ArrowLeft" ? -1 : 1); } else if (e.key === "Escape") { e.stopPropagation(); finish(0, true); } else if (e.key === "Tab") { e.preventDefault(); quit.focus(); } };
  addEventListener("keydown", key, true);
  quit.addEventListener("click", () => finish(0, true));
  let at: { id: number; x: number; moved: boolean } | null = null;
  noFling(el);
  el.addEventListener("pointerdown", (e) => { if ((e.target as HTMLElement).closest("button") || e.button) return; at = { id: e.pointerId, x: e.clientX, moved: false }; });
  el.addEventListener("pointermove", (e) => { if (!at || at.id !== e.pointerId) return; const d = e.clientX - at.x; if (Math.abs(d) >= 20) { move(d < 0 ? -1 : 1); at.x = e.clientX; at.moved = true; } });
  el.addEventListener("pointerup", (e) => { if (at?.id === e.pointerId && !at.moved) { const b = el.getBoundingClientRect(), tx = ((e.clientX - b.left) / b.width) * W; move(tx < laneX(r.lane) ? -1 : 1); } at = null; });
  el.addEventListener("pointercancel", () => { at = null; });
  setText(msg, o.first ? "좌우로 밀어 피해요!" : road.tip);

  const draw = (t: number) => {
    const scroll = r.dist, roadW = LANE * 3;
    g.fillStyle = look[0]; g.fillRect(0, 0, W, H);
    g.fillStyle = look[1]; for (let k = -1; k < H / 11 + 1; k++) { const y = ((k * 11 + scroll) % (H + 22)) - 11; g.fillRect((k * 29) % 19, y, 5, 2); g.fillRect(W - 18 + ((k * 17) % 15), y + 5, 4, 2); }
    g.fillStyle = look[2]; g.fillRect(LEFT, 0, roadW, H);
    g.fillStyle = look[3]; for (let k = 0; k < H / 9 + 2; k++) { const y = ((k * 9 + scroll) % (H + 18)) - 9; g.fillRect(LEFT + 3 + ((k * 37) % (roadW - 8)), y, 4, 1); }
    g.fillStyle = look[4]; g.fillRect(LEFT - 2, 0, 2, H); g.fillRect(LEFT + roadW, 0, 2, H);
    g.fillStyle = look[5]; for (const l of [1, 2]) for (let y = (scroll % 24) - 24; y < H; y += 24) g.fillRect(LEFT + LANE * l - 1, y, 2, 11);
    for (let k = 0; k < 14; k++) { const y = ((k * 37 + scroll) % (14 * 37)) - 40; if (y < H + 30) { put(`side_${region * 2 + (k % 2)}` as Sprite, k % 2 ? 10 : W - 10, y); } }
    if (r.t > R.ms - 2_400) put(`home_${region}` as Sprite, W / 2, base - 40 - Math.max(0, (R.ms - r.t) / 1000) * 100);
    for (const q of [...r.things].sort((a, b) => b.y - a.y)) {
      if (q.gone) continue;
      const y = base - q.y, cx = laneX(q.lane);
      if (y < -30 || y > H + 30) continue;
      if (q.kind === "block" && q.trick && road.trick === "drop" && q.y > R.meteorAt - 40) { // 운석: 그림자가 먼저 보이고, 가까워지면 떨어진다
        const k = Math.min(1, Math.max(0, (R.meteorAt - q.y) / 40)), wide = 5 + k * 6; g.fillStyle = "rgba(40,12,6,.45)"; g.beginPath(); g.ellipse(cx, y, wide, wide * 0.45, 0, 0, 7); g.fill();
        if (k > 0) put("o_meteor", cx, y + 4 - (1 - k) * 70); continue;
      }
      if (q.trick && (road.trick === "fly" || road.trick === "double")) { g.fillStyle = !calm && Math.floor(t / 140) % 2 ? "rgba(255,246,208,.55)" : "rgba(255,211,78,.45)"; g.beginPath(); g.arc(cx, y - 8, 15, 0, 7); g.fill(); } // 밟으면 좋은 것은 재료처럼 빛난다
      if (q.kind === "block") put(`o_${road.things[q.look]!}` as Sprite, cx, y + 4);
      else if (q.kind === "coin") put("coin", cx, y - (calm ? 0 : Math.floor(t / 160 + q.y / 9) % 2));
      else { g.fillStyle = !calm && Math.floor(t / 140) % 2 ? "rgba(255,246,208,.8)" : "rgba(255,211,78,.65)"; g.beginPath(); g.arc(cx, y - 7, 12, 0, 7); g.fill(); put(`n_${q.id!}`, cx, y); }
    }
    const hurt = r.t < r.hurtUntil;
    const left = r.flyUntil - r.t, up = left > 0 ? Math.sin((1 - left / R.flyMs) * Math.PI) * 20 : 0;
    if (up > 0) { g.fillStyle = "rgba(20,14,30,.4)"; g.beginPath(); g.ellipse(x, base + 9, 10, 4, 0, 0, 7); g.fill(); }
    if (!hurt || calm || Math.floor(t / 80) % 2) put(hurt ? "rider_hurt" : (`rider_${calm ? 0 : Math.floor(t / 90) % 2}` as Sprite), x + tilt * 0.3, base + 12 - up);
  };
  const frame = (t: number) => {
    if (dead) return;
    requestAnimationFrame(frame);
    const dt = Math.min(100, t - last); last = t;
    if (o.hold()) { held = true; return; }
    if (held) { held = false; if (!over) { ready = 2_600; msg.dataset["s"] = ""; msg.hidden = false; } } // 돌아오면 다시 세고 출발한다
    if (ready > 0) { ready -= dt; if (ready > 700 && r.t > 0) setText(msg, String(Math.ceil((ready - 700) / 640))); if (ready <= 700 && msg.dataset["s"] !== "go") { msg.dataset["s"] = "go"; setText(msg, "출발!"); o.sound.count(true); } if (ready <= 0) msg.hidden = true; }
    if (ready <= 700 && !over) for (const e of rideStep(r, dt)) {
      if (e.type === "coin") { o.sound.coin(r.coins); if (r.coins % 5 === 0) pop(`동전 ${r.coins}개`, e.lane); }
      else if (e.type === "ing") { o.sound.tip(); pop(INGREDIENTS.find((q) => q.id === e.id)!.name + "!", e.lane, "big"); }
      else if (e.type === "slide") { o.sound.swish(); tilt = 12; pop("미끌!", e.lane, "big"); }
      else if (e.type === "fly") { o.sound.tip(); pop("붕 떴어요!", e.lane, "big"); }
      else if (e.type === "bonus") { o.sound.coin(r.coins); pop("꽃잎 동전 +3", e.lane, "big"); }
      else if (e.type === "hit") { o.sound.wrong(); navigator.vibrate?.(90); pop(r.warm ? "쿵! 동전을 흘렸어요" : "치킨이 다 식었어요…", 1); if (!calm) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); } }
      else { over = t; o.sound.big(); setText(msg, "도착!"); msg.hidden = false; }
    }
    const to = laneX(r.lane); x += (to - x) * Math.min(1, dt / 55); tilt *= 0.86;
    draw(t);
    setWidth(bar, r.t / R.ms); setText(coins, String(r.coins));
    if (shown !== r.warm) { shown = r.warm; warm.replaceChildren(...[0, 1, 2].map((k) => icon(k < r.warm ? "warm_1" : "warm_0", 2))); warm.setAttribute("aria-label", `치킨 온기 ${r.warm}`); }
    if (over && t - over > 900) finish(rideStars(r));
  };
  requestAnimationFrame(frame);
  return { close: () => finish(0, true), pause: () => { held = true; at = null; }, ride: r };
}
