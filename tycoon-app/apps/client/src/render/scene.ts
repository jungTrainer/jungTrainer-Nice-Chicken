// 가게 장면. 130×160칸짜리 작은 도화지에 그리고 CSS로 키우므로 모든 점의 크기가 같다.
import { REGIONS, STAFF, type MenuId, type StaffId } from "../core/content.ts";
import { RIVALS, type GuestId } from "../core/content-fun.ts";
import { SPRITES, hasSprite, type Sprite } from "./sprites.ts";

export const W = 130, H = 160;
/** 가족이 서는 자리: [왼쪽 x, 발이 닿는 y]. 앞의 셋은 가게 창 안에 있어 위쪽만 보이고, 나머지는 튀김대 뒤에 선다. */
const SPOTS: Record<StaffId, [number, number]> = { neighbor: [27, 107], daughter1: [46, 107], daughter2: [65, 107], soninlaw: [92, 134], grandson: [110, 138], ato: [84, 133] };
const INSIDE = new Set<StaffId>(["neighbor", "daughter1", "daughter2"]);
const BOSS = { x: 41, y: 141 }, GUEST = { x: 16, y: 133 };
/** 튀김기 한 칸의 자리. 화면의 누르는 곳(.vats)도 이 숫자에 맞춘다. */
export const VAT = { x: (i: number) => 2 + i * 43, w: 42, top: 125, bottom: 158 };
interface Bit { s: Sprite; x: number; y: number; vx: number; vy: number; life: number }

export interface SceneView {
  /** 위쪽 정보에 가리지 않고 보이는 첫 줄(도화지 칸) */
  top: number;
  region: number; staff: Partial<Record<StaffId, number>>; outfit: string; fryerLook: number;
  /** p: 익은 정도, zone: [건질 수 있는 때, 바삭 시작, 바삭 끝, 타는 때] */
  vats: { open: boolean; menu: MenuId; p: number; wait: number; stage: "raw" | "early" | "crisp" | "late" }[]; zone: [number, number, number, number]; hideGauge: boolean; heat: number; guide: boolean;
  rush: boolean; gold: boolean; fever: boolean;
  guest: { id: GuestId; want: MenuId; done: number; left: number | null } | null;
  /** 0~1: 나타난 뒤 지난 비율 */
  spark: { at: number; x: number; live: boolean } | null; hen: { at: number; hits: number } | null; rival: { index: number; at: number } | null;
}
/** 황금 조각의 위치(도화지 칸). 튀김대에서 빠르게 솟아 매번 다른 곳으로 날아가다 공중에서 사라진다. */
export const sparkPos = (at: number, x: number): [number, number] => {
  const p = 1 - (1 - Math.min(1, at)) ** 2, high = (x * 7.13) % 1; // x 하나에서 높이도 정한다
  return [65 + p * (-48 + x * 96), 122 - Math.sin(p * Math.PI * 0.8) * (22 + high * 20)];
};
/** 황금닭의 위치. 튀김대 바로 뒤를 왼쪽에서 오른쪽으로 달리다 한 번 되돌아온다. */
export function henPos(at: number, hits: number): [number, number] {
  const p = at < 0.45 ? at / 0.45 : at < 0.7 ? 1 - ((at - 0.45) / 0.25) * 0.55 : 0.45 + ((at - 0.7) / 0.3) * 0.95;
  return [-8 + p * 112 + Math.sin(hits * 2.1) * 6, 127 - Math.abs(Math.sin(at * 34)) * 8];
}
export class Scene {
  private readonly g: CanvasRenderingContext2D;
  readonly atlas: HTMLImageElement;
  private readonly bg: HTMLImageElement;
  private rays: HTMLCanvasElement[] = [];
  private bits: Bit[] = [];
  private upUntil = 0;
  private happyUntil = 0;
  private last = 0;
  private hop: Partial<Record<StaffId, number>> = {};
  private come = 0;
  private bye: { id: GuestId; t: number; happy: boolean } | null = null;
  private guestId = "";
  private flying: { menu: MenuId; crisp: boolean; i: number; t: number }[] = [];
  private dropAt = [-9999, -9999, -9999];
  private ashAt = [-9999, -9999, -9999];
  private tints = new Map<string, HTMLCanvasElement>();
  calm = false;
  constructor(canvas: HTMLCanvasElement, sheets: { atlas: HTMLImageElement; bg: HTMLImageElement }) {
    canvas.width = W; canvas.height = H;
    this.g = canvas.getContext("2d")!;
    this.g.imageSmoothingEnabled = false;
    this.atlas = sheets.atlas; this.bg = sheets.bg;
  }
  /** 튀김기에서 건져 손님 쪽으로 날린다. */
  lift(i: number, menu: MenuId, crisp: boolean, t: number, power: 0 | 1 | 2 = 0) {
    this.upUntil = t + 170; this.flying.push({ menu, crisp, i, t });
    this.burst(VAT.x(i) + 21, 130, this.calm ? 1 : [4, 11, 26][power]!, power ? 105 : 50);
  }
  drop(i: number, t: number) { this.dropAt[i] = t; }
  ash(i: number, t: number) { this.ashAt[i] = t; this.burst(VAT.x(i) + 21, 128, 5, 40, "drop"); }
  burst(x: number, y: number, n: number, spread = 70, only?: Sprite) {
    for (let i = 0; i < (this.calm ? Math.min(2, n) : n) && this.bits.length < 110; i++) {
      const s: Sprite = only ?? (i % 3 === 0 ? "piece_a" : i % 3 === 1 ? "coin_s" : "drop");
      this.bits.push({ s, x: x + (Math.random() - 0.5) * 18, y, vx: (Math.random() - 0.5) * spread, vy: -60 - Math.random() * spread * 0.9, life: 0.7 + Math.random() * 0.35 });
    }
  }
  cheer(t: number, ms = 1200) { this.happyUntil = Math.max(this.happyUntil, t + ms); }
  staffHop(id: StaffId, t: number) { this.hop[id] = t; }
  /** 손님이 떠나는 모습. happy면 콩콩 뛰고 하트를 남긴다. */
  guestBye(id: GuestId, t: number, happy: boolean) { this.bye = { id, t, happy }; if (happy) this.burst(GUEST.x, GUEST.y - 26, 6, 60, "coin_s"); }
  /** 말풍선을 놓을 위치(0~1) */
  static spot(id: StaffId): [number, number] { const [x, y] = SPOTS[id]; return [(x + 10) / W, (y - (id === "ato" ? 20 : INSIDE.has(id) ? 18 : 31)) / H]; }
  static readonly guestSpot: [number, number] = [33 / W, 72 / H];

  private put(id: Sprite, x: number, bottom: number, crop = 0) {
    const [sx, sy, w, h] = SPRITES[id], hh = crop ? Math.min(h, crop) : h;
    this.g.drawImage(this.atlas, sx, sy, w, hh, Math.round(x), Math.round(bottom - hh), w, hh);
  }
  private mid(id: Sprite, cx: number, bottom: number) { this.put(id, cx - SPRITES[id][2] / 2, bottom); }
  /** 피버 때 뒤에서 도는 햇살. 점 그림답게 미리 한 칸씩 칠해 둔다. */
  private ray(f: number) {
    if (!this.rays.length) for (let k = 0; k < 4; k++) {
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d")!;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = Math.atan2(y - 122, x - 56) / Math.PI * 8 + k / 4, on = Math.floor(a + 100) % 2 === 0;
        g.fillStyle = on ? "rgba(255,211,78,.62)" : "rgba(245,120,35,.5)"; g.fillRect(x, y, 1, 1);
      }
      this.rays.push(c);
    }
    return this.rays[f % 4]!;
  }
  draw(t: number, v: SceneView) {
    const g = this.g, dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    const r = Math.min(REGIONS.length - 1, v.region);
    g.drawImage(this.bg, (r % 3) * W, Math.floor(r / 3) * H, W, H, 0, 0, W, H);
    if (v.fever) g.drawImage(this.ray(this.calm ? 0 : Math.floor(t / 90)), 0, 0);
    const beat = this.calm ? 0 : v.rush || v.fever ? 130 : 420;
    const people = STAFF.filter((s) => v.staff[s.id]).sort((a, b) => SPOTS[a.id][1] - SPOTS[b.id][1]);
    const drawPerson = (id: StaffId, i: number) => {
      const [x, y] = SPOTS[id], since = t - (this.hop[id] ?? -9999), jump = since < 320 ? Math.sin((since / 320) * Math.PI) * 6 : 0;
      const bob = beat ? Math.floor(t / beat + i * 0.7) % 2 : 0;
      if (INSIDE.has(id)) this.put(`s_${id}`, x, y, 16 + bob + Math.round(jump / 2));
      else { this.shadow(x + 3, y - 1, 15); this.put(`s_${id}`, x, y - bob - jump); }
    };
    people.forEach((p, i) => drawPerson(p.id, i));
    const up = t < this.upUntil || (v.rush && Math.floor(t / 60) % 2 === 0), blink = t % 3400 < 130;
    const pose = up ? "up" : t < this.happyUntil || v.fever ? "happy" : blink ? "blink" : "idle";
    const look = `rooster${v.outfit ? "_" + v.outfit.replace("outfit_", "") : ""}_${pose}`;
    this.put(hasSprite(look) ? look : `rooster_${pose}`, BOSS.x, BOSS.y - (this.calm || up ? 0 : Math.floor(t / (v.fever ? 160 : 520)) % 2));
    if (v.rival) this.drawRival(t, v.rival); else this.drawGuest(t, v.guest, v.top);
    if (v.hen) { const [x, y] = henPos(v.hen.at, v.hen.hits), back = v.hen.at >= 0.45 && v.hen.at < 0.7; this.flip(`hen_${Math.floor(t / 90) % 2}` as Sprite, x, y, back); if (!this.calm) this.put("spark", x + ((Math.floor(t / 70) * 7) % 28), y - ((Math.floor(t / 90) * 5) % 22)); }
    for (let k = 0; k < v.vats.length; k++) this.drawVat(t, v, k);
    if (v.spark) {
      const [x, y] = sparkPos(v.spark.at, v.spark.x), k = this.calm ? 1 : Math.floor(t / 80) % 2;
      g.fillStyle = k ? "rgba(255,246,208,.75)" : "rgba(255,211,78,.6)";
      if (v.spark.live) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (k ? 0.4 : 0), R = 13 + k * 2; g.fillRect(Math.round(x + Math.cos(a) * R) - 1, Math.round(y + Math.sin(a) * R) - 1, 3, 3); }
      this.mid("gold", x, y + 10);
    }
    this.flying = this.flying.filter((f) => t - f.t < 330);
    for (const f of this.flying) {
      const p = (t - f.t) / 330, x0 = VAT.x(f.i) + 21, to: [number, number] = v.rival ? [x0, 70] : [GUEST.x, 116];
      this.mid(`m_${f.menu}`, x0 + (to[0] - x0) * p, 134 + (to[1] - 134) * p - Math.sin(p * Math.PI) * 34);
      if (f.crisp && !this.calm) this.put("spark", x0 + (to[0] - x0) * p - 8, 122 + (to[1] - 122) * p - Math.sin(p * Math.PI) * 34);
    }
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0 && b.y < H + 8);
    for (const b of this.bits) { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; this.put(b.s, b.x, b.y); }
  }
  /** 익은 정도에 따라 물든 메뉴 그림. 한 번 만들어 두고 다시 쓴다. */
  private tinted(menu: MenuId, key: string, color: string) {
    const k = menu + key; let c = this.tints.get(k);
    if (!c) {
      const [sx, sy, w, h] = SPRITES[`m_${menu}`]; c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d")!; g.drawImage(this.atlas, sx, sy, w, h, 0, 0, w, h);
      if (color) { g.globalCompositeOperation = "source-atop"; g.fillStyle = color; g.fillRect(0, 0, w, h); }
      this.tints.set(k, c);
    }
    return c;
  }
  private drawVat(t: number, v: SceneView, i: number) {
    const g = this.g, d = v.vats[i]!, x = VAT.x(i), top = VAT.top, hot = v.fever || v.rush, boil = Math.floor(t / (hot ? 70 : 240 - v.heat * 150)) % 2;
    this.put(`vat${v.fryerLook}_${this.calm || !d.open ? 0 : boil}` as Sprite, x, VAT.bottom);
    if (!d.open) { g.fillStyle = "rgba(58,34,22,.5)"; g.fillRect(x + 1, top + 1, VAT.w - 2, 31); return; }
    const flame = hot || v.heat > 0.66 ? 2 : v.heat > 0.25 ? 1 : 0;
    for (let k = 0; k < 3; k++) this.put(`flame${flame}_${this.calm ? 0 : (boil + k) % 2}` as Sprite, x + 5 + k * 12, VAT.bottom - 1);
    if (t - this.ashAt[i]! < 1250) { this.mid("ash", x + 21, top + 14); if (!this.calm) this.mid(`smoke_${Math.floor(t / 160) % 2}` as Sprite, x + 21 + Math.sin(t / 200) * 2, top + 4 - ((t - this.ashAt[i]!) / 1250) * 14); }
    else if (d.wait <= 0) {
      const [ripe, lo, hi, burn] = v.zone, fall = Math.min(1, (t - this.dropAt[i]!) / 150), p = d.p, crisp = d.stage === "crisp";
      const [key, color] = d.stage === "raw" ? (p < ripe * 0.55 ? ["r", "rgba(250,236,208,.72)"] : ["q", "rgba(248,226,186,.48)"]) : d.stage === "early" ? ["e", "rgba(248,226,186,.2)"] : crisp ? ["", ""] : p < (hi + burn) / 2 ? ["l", "rgba(48,20,8,.36)"] : ["b", "rgba(34,14,8,.62)"];
      const img = this.tinted(d.menu, key!, color!), bob = this.calm ? 0 : crisp ? Math.floor(t / 90) % 2 : boil, y = top + 15 - (1 - fall) * 16;
      if (crisp) { g.fillStyle = this.calm || Math.floor(t / 110) % 2 ? "rgba(255,240,150,.9)" : "rgba(255,211,78,.65)"; g.fillRect(x + 7, top - 7, VAT.w - 14, 18); g.fillRect(x + 3, top - 4, VAT.w - 6, 14); }
      g.drawImage(img, Math.round(x + 3), Math.round(y - img.height - 1 + bob)); g.drawImage(img, Math.round(x + VAT.w - 3 - img.width), Math.round(y - img.height - bob));
      g.fillStyle = "#E8962B"; g.fillRect(x + 4, top + 12, VAT.w - 8, 3); g.fillStyle = "#FFE9A8";
      if (!this.calm) for (let k = 0; k < 5; k++) g.fillRect(x + 5 + ((k * 7 + Math.floor(t / 110) * 5) % (VAT.w - 11)), top + 11 + ((k + boil) % 3), 2, 1);
      if (d.stage === "late" && !this.calm) this.mid(`smoke_${Math.floor(t / 180) % 2}` as Sprite, x + 21, top - 6 - (Math.floor(t / 90) % 6));
      if (crisp && !this.calm) for (let k = 0; k < 3; k++) this.put("spark", x + 3 + ((k * 13 + Math.floor(t / 100) * 9) % 34), top - 2 - ((k * 7 + Math.floor(t / 80) * 3) % 16));
      if (v.guide && d.stage !== "raw" && i === v.vats.findIndex((q) => q.open && q.wait <= 0 && q.stage !== "raw")) this.mid("swipe", x + 21, top + 6 - Math.floor((t / 80) % 8) * 2);
      // 막대: 어두운 곳 → 익음 → 바삭(노랑) → 타기 직전(빨강)
      const bx = x + 5, by = top + 18, w = 32, at = (q: number) => Math.round((Math.min(q, burn) / burn) * w);
      if (v.hideGauge) { g.fillStyle = "#C9B79A"; for (let k = 0; k < 3; k++) { g.fillRect(bx + 6 + k * 9, by + 1, 3, 1); g.fillRect(bx + 8 + k * 9, by + 2, 1, 1); g.fillRect(bx + 7 + k * 9, by + 3, 1, 1); g.fillRect(bx + 7 + k * 9, by + 5, 1, 1); } }
      else {
        g.fillStyle = "#6B4A34"; g.fillRect(bx, by, w, 6);
        g.fillStyle = "#D98A3A"; g.fillRect(bx + at(ripe), by, at(burn) - at(ripe), 6);
        g.fillStyle = "#C92C22"; g.fillRect(bx + at(hi), by, w - at(hi), 6);
        g.fillStyle = crisp && !this.calm && Math.floor(t / 110) % 2 ? "#FFFFFF" : "#FFE14A"; g.fillRect(bx + at(lo), by, at(hi) - at(lo), 6);
        const nx = bx + Math.min(w - 2, at(p)); g.fillStyle = "#2B1A12"; g.fillRect(nx - 1, by - 2, 4, 10); g.fillStyle = "#FFFFFF"; g.fillRect(nx, by - 1, 2, 8);
      }
    }
  }
  private drawGuest(t: number, v: SceneView["guest"], first: number) {
    const b = this.bye;
    if (b) {
      const p = (t - b.t) / 420;
      if (p >= 1) this.bye = null;
      else { const id: Sprite = `g_${b.id}`; this.mid(id, GUEST.x - p * 34, GUEST.y - (b.happy ? Math.abs(Math.sin(p * Math.PI * 2)) * 7 : 0)); if (b.happy) this.mid("heart", GUEST.x - p * 14, GUEST.y - 34 - p * 14); }
    }
    if (!v) { this.guestId = ""; return; }
    const key = v.id; if (key !== this.guestId) { this.guestId = key; this.come = t; }
    const p = Math.min(1, (t - this.come) / 260), x = GUEST.x - (1 - p) * 34, id: Sprite = `g_${v.id}`, bob = this.calm ? 0 : Math.floor(t / 380) % 2;
    this.mid(id, x, GUEST.y - bob);
    if (p < 1) return;
    // 주문 말풍선: 원하는 메뉴와 담긴 만큼의 막대
    const g = this.g, tight = first > 72, top = tight ? first + 1 : GUEST.y - SPRITES[id][3] - 31, l = 3, w = 26, tall = tight ? 25 : 28, special = v.left !== null;
    g.fillStyle = "#3A2216"; g.fillRect(l, top, w, tall); if (!tight) { g.fillRect(l + 11, top + 28, 5, 1); g.fillRect(l + 12, top + 29, 3, 1); }
    g.fillStyle = special ? "#FFD34E" : "#FFFFFF"; g.fillRect(l + 1, top + 1, w - 2, tall - 2);
    this.mid(`m_${v.want}`, l + w / 2, top + tall - 6);
    g.fillStyle = "#D9C39A"; g.fillRect(l + 3, top + tall - 5, w - 6, 3);
    g.fillStyle = "#2F7D4F"; g.fillRect(l + 3, top + tall - 5, Math.round((w - 6) * Math.min(1, v.done)), 3);
    if (v.left !== null) { g.fillStyle = "#C92C22"; g.fillRect(l + 1, top + 1, Math.round((w - 2) * v.left), 2); }
  }
  private drawRival(t: number, v: { index: number; at: number }) {
    const id: Sprite = `v_${RIVALS[v.index]!.id}`, fast = v.at > 0.7 ? 110 : 190, k = v.at > 0 && !this.calm ? Math.floor(t / fast) % 2 : 0;
    this.put(id, 0, GUEST.y - k * 2);
    if (v.at > 0) this.put(k ? "piece_a" : "piece_b", 22 + k * 4, GUEST.y - 30 - k * 5);
  }
  private flip(id: Sprite, x: number, bottom: number, on: boolean) {
    if (!on) { this.put(id, x, bottom); return; }
    const [sx, sy, w, h] = SPRITES[id]; this.g.save(); this.g.translate(Math.round(x) + w, 0); this.g.scale(-1, 1); this.g.drawImage(this.atlas, sx, sy, w, h, 0, Math.round(bottom - h), w, h); this.g.restore();
  }
  private shadow(x: number, y: number, w: number) { this.g.fillStyle = "rgba(58,34,22,.22)"; this.g.fillRect(Math.round(x) + 1, y - 1, w - 2, 1); this.g.fillRect(Math.round(x), y, w, 1); }
}
/** 황금 조각·황금닭을 눌렀다고 볼 거리(도화지 칸). 손가락 크기에 맞춰 넉넉하다. */
export const HIT = { spark: 15, hen: 21 };
