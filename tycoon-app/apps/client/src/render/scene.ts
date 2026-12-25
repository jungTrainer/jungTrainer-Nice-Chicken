// 가게 장면. 130×160칸짜리 작은 도화지에 그리고 CSS로 키우므로 모든 점의 크기가 같다.
import { REGIONS, STAFF, type MenuId, type StaffId } from "../core/content.ts";
import { RIVALS, type GuestId } from "../core/content-fun.ts";
import { SPRITES, hasSprite, type Sprite } from "./sprites.ts";

export const W = 130, H = 160;
/** 가족이 서는 자리: [왼쪽 x, 발이 닿는 y]. 앞의 셋은 가게 창 안에 있어 위쪽만 보인다. */
const SPOTS: Record<StaffId, [number, number]> = { neighbor: [27, 107], daughter1: [46, 107], daughter2: [65, 107], soninlaw: [92, 131], grandson: [110, 140], ato: [111, 158] };
const INSIDE = new Set<StaffId>(["neighbor", "daughter1", "daughter2"]);
const BOSS = { x: 33, y: 155 }, FRYER = { x: 77, y: 156 }, GUEST = { x: 16, y: 157 };
interface Bit { s: Sprite; x: number; y: number; vx: number; vy: number; life: number }

export interface SceneView {
  region: number; staff: Partial<Record<StaffId, number>>; outfit: string; fryerLook: number; rush: boolean; gold: boolean; fever: boolean;
  guest: { id: GuestId; want: MenuId; done: number; left: number | null } | null;
  /** 0~1: 나타난 뒤 지난 비율 */
  spark: { at: number; x: number; burnt: boolean; live: boolean } | null; hen: { at: number; hits: number } | null; rival: { index: number; at: number } | null;
}
/** 황금 조각의 위치(도화지 칸). 튀김기에서 빠르게 솟아 매번 다른 곳으로 날아가다 공중에서 사라진다. 한 곳만 두드려서는 잡기 어렵게 넓게 퍼뜨린다. wind가 null이 아니면 대결 중이라 경주 막대에 가리지 않게 낮게 뜨고, 1이면 더 멀리 날아간다. */
export const sparkPos = (at: number, x: number, wind: number | null = null): [number, number] => {
  const p = 1 - (1 - Math.min(1, at)) ** 2, high = (x * 7.13) % 1; // x 하나에서 높이도 정한다
  return [94 + p * (wind ? -84 + x * 64 : -70 + x * 76), 134 - Math.sin(p * Math.PI * 0.8) * (wind === null ? 34 + high * 24 : 24 + high * 9)];
};
/** 황금닭의 위치. 맨 앞줄을 왼쪽에서 오른쪽으로 달리다 한 번 되돌아온다. */
export function henPos(at: number, hits: number): [number, number] {
  const p = at < 0.45 ? at / 0.45 : at < 0.7 ? 1 - ((at - 0.45) / 0.25) * 0.55 : 0.45 + ((at - 0.7) / 0.3) * 0.95;
  return [-8 + p * 112 + Math.sin(hits * 2.1) * 6, 155 - Math.abs(Math.sin(at * 34)) * 8];
}
export class Scene {
  private readonly g: CanvasRenderingContext2D;
  private readonly atlas: HTMLImageElement;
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
  calm = false;
  constructor(canvas: HTMLCanvasElement, sheets: { atlas: HTMLImageElement; bg: HTMLImageElement }) {
    canvas.width = W; canvas.height = H;
    this.g = canvas.getContext("2d")!;
    this.g.imageSmoothingEnabled = false;
    this.atlas = sheets.atlas; this.bg = sheets.bg;
  }
  /** 한 번 튀길 때 */
  fry(t: number, power: 0 | 1 | 2 = 0) {
    this.upUntil = t + 110;
    this.burst(FRYER.x + 17, FRYER.y - 20, this.calm ? 1 : [3, 14, 26][power]!, power ? 110 : 46);
  }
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
  static readonly guestSpot: [number, number] = [37 / W, 98 / H];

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
    people.forEach((p, i) => { if (SPOTS[p.id][1] <= BOSS.y) drawPerson(p.id, i); });
    const up = t < this.upUntil || (v.rush && Math.floor(t / 60) % 2 === 0), blink = t % 3400 < 130;
    const pose = up ? "up" : t < this.happyUntil || v.fever ? "happy" : blink ? "blink" : "idle";
    const look = `rooster${v.outfit ? "_" + v.outfit.replace("outfit_", "") : ""}_${pose}`;
    this.shadow(BOSS.x + 9, BOSS.y - 1, 28);
    this.put(hasSprite(look) ? look : `rooster_${pose}`, BOSS.x, BOSS.y - (this.calm || up ? 0 : Math.floor(t / (v.fever ? 160 : 520)) % 2));
    this.shadow(FRYER.x + 1, FRYER.y - 1, 34);
    this.put(`fryer${v.fryerLook}_${Math.floor(t / (v.rush || v.fever ? 70 : 260)) % 2}` as Sprite, FRYER.x, FRYER.y);
    this.put("basket", FRYER.x - 2, FRYER.y - (up ? 25 : 14));
    if (v.gold) for (let i = 0; i < 3; i++) this.put("spark", FRYER.x + 4 + ((i * 11 + Math.floor(t / 120)) % 26), FRYER.y - 18 - ((Math.floor(t / 90) + i * 7) % 16));
    if (v.rival) this.drawRival(t, v.rival); else this.drawGuest(t, v.guest);
    people.forEach((p, i) => { if (SPOTS[p.id][1] > BOSS.y) drawPerson(p.id, i); });
    if (v.hen) { const [x, y] = henPos(v.hen.at, v.hen.hits), back = v.hen.at >= 0.45 && v.hen.at < 0.7; this.shadow(x + 6, 155, 20); this.flip(`hen_${Math.floor(t / 90) % 2}` as Sprite, x, y, back); if (!this.calm) this.put("spark", x + ((Math.floor(t / 70) * 7) % 28), y - ((Math.floor(t / 90) * 5) % 22)); }
    if (v.spark) {
      const [x, y] = sparkPos(v.spark.at, v.spark.x, v.rival ? RIVALS[v.rival.index]!.wind : null), k = Math.floor(t / 80) % 2;
      g.fillStyle = k ? "rgba(255,246,208,.75)" : "rgba(255,211,78,.6)";
      if (v.spark.live && !v.spark.burnt) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + (k ? 0.4 : 0), R = 13 + k * 2; g.fillRect(Math.round(x + Math.cos(a) * R) - 1, Math.round(y + Math.sin(a) * R) - 1, 3, 3); }
      this.mid(v.spark.burnt ? "burnt" : "gold", x, y + 10);
    }
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0 && b.y < H + 8);
    for (const b of this.bits) { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; this.put(b.s, b.x, b.y); }
  }
  private drawGuest(t: number, v: SceneView["guest"]) {
    const b = this.bye;
    if (b) {
      const p = (t - b.t) / 420;
      if (p >= 1) this.bye = null;
      else { const id: Sprite = `g_${b.id}`; this.mid(id, GUEST.x - p * 34, GUEST.y - (b.happy ? Math.abs(Math.sin(p * Math.PI * 2)) * 7 : 0)); if (b.happy) this.mid("heart", GUEST.x - p * 14, GUEST.y - 34 - p * 14); }
    }
    if (!v) { this.guestId = ""; return; }
    const key = v.id; if (key !== this.guestId) { this.guestId = key; this.come = t; }
    const p = Math.min(1, (t - this.come) / 260), x = GUEST.x - (1 - p) * 34, id: Sprite = `g_${v.id}`, bob = this.calm ? 0 : Math.floor(t / 380) % 2;
    this.shadow(x - 9, GUEST.y - 1, 18); this.mid(id, x, GUEST.y - bob);
    if (p < 1) return;
    // 주문 말풍선: 원하는 메뉴와 담긴 만큼의 막대
    const g = this.g, top = Math.max(70, GUEST.y - SPRITES[id][3] - 31), l = 3, w = 26, special = v.left !== null;
    g.fillStyle = "#3A2216"; g.fillRect(l, top, w, 28); g.fillRect(l + 11, top + 28, 5, 1); g.fillRect(l + 12, top + 29, 3, 1);
    g.fillStyle = special ? "#FFD34E" : "#FFFFFF"; g.fillRect(l + 1, top + 1, w - 2, 26);
    this.mid(`m_${v.want}`, l + w / 2, top + 21);
    g.fillStyle = "#D9C39A"; g.fillRect(l + 3, top + 23, w - 6, 3);
    g.fillStyle = "#2F7D4F"; g.fillRect(l + 3, top + 23, Math.round((w - 6) * Math.min(1, v.done)), 3);
    if (v.left !== null) { g.fillStyle = "#C92C22"; g.fillRect(l + 1, top + 1, Math.round((w - 2) * v.left), 2); }
  }
  private drawRival(t: number, v: { index: number; at: number }) {
    const id: Sprite = `v_${RIVALS[v.index]!.id}`, fast = v.at > 0.7 ? 110 : 190, k = v.at > 0 && !this.calm ? Math.floor(t / fast) % 2 : 0;
    this.shadow(1, GUEST.y - 1, 32); this.put(id, 0, GUEST.y - k * 2);
    if (v.at > 0) this.put(k ? "piece_a" : "piece_b", 22 + k * 4, GUEST.y - 30 - k * 5);
  }
  private flip(id: Sprite, x: number, bottom: number, on: boolean) {
    if (!on) { this.put(id, x, bottom); return; }
    const [sx, sy, w, h] = SPRITES[id]; this.g.save(); this.g.translate(Math.round(x) + w, 0); this.g.scale(-1, 1); this.g.drawImage(this.atlas, sx, sy, w, h, 0, Math.round(bottom - h), w, h); this.g.restore();
  }
  private shadow(x: number, y: number, w: number) { this.g.fillStyle = "rgba(58,34,22,.22)"; this.g.fillRect(Math.round(x) + 1, y - 1, w - 2, 1); this.g.fillRect(Math.round(x), y, w, 1); }
}
/** 황금 조각·황금닭을 눌렀다고 볼 거리(도화지 칸). 손가락 크기에 맞춰 넉넉하다. */
export const HIT = { spark: 13, hen: 21 };
