// 가게 장면. 130×160칸짜리 작은 도화지에 그리고 CSS로 키우므로 모든 점의 크기가 같다.
import { REGIONS, STAFF, type StaffId } from "../core/content.ts";
import { SPRITES, hasSprite, type Sprite } from "./sprites.ts";

export const W = 130, H = 160;
/** 가족이 서는 자리: [왼쪽 x, 발이 닿는 y] */
const SPOTS: Record<StaffId, [number, number]> = { neighbor: [0, 141], ato: [13, 157], daughter1: [17, 130], daughter2: [93, 127], soninlaw: [110, 135], grandson: [109, 158] };
const BOSS = { x: 33, y: 155 }, FRYER = { x: 77, y: 156 };
interface Bit { s: Sprite; x: number; y: number; vx: number; vy: number; life: number }

export interface SceneView { region: number; staff: Partial<Record<StaffId, number>>; outfit: string; fryerLook: number; rush: boolean; gold: boolean }
export class Scene {
  private readonly g: CanvasRenderingContext2D;
  private readonly atlas: HTMLImageElement;
  private readonly bg: HTMLImageElement;
  private bits: Bit[] = [];
  private upUntil = 0;
  private happyUntil = 0;
  private last = 0;
  private hop: Partial<Record<StaffId, number>> = {};
  calm = false;
  constructor(canvas: HTMLCanvasElement, sheets: { atlas: HTMLImageElement; bg: HTMLImageElement }) {
    canvas.width = W; canvas.height = H;
    this.g = canvas.getContext("2d")!;
    this.g.imageSmoothingEnabled = false;
    this.atlas = sheets.atlas; this.bg = sheets.bg;
  }
  /** 한 번 튀길 때 */
  fry(t: number, big = false) {
    this.upUntil = t + 110;
    const n = this.calm ? 1 : big ? 26 : 3;
    for (let i = 0; i < n && this.bits.length < 90; i++) {
      const s: Sprite = i % 3 === 0 ? "piece_a" : i % 3 === 1 ? "coin_s" : "drop";
      this.bits.push({ s, x: FRYER.x + 8 + Math.random() * 18, y: FRYER.y - 20, vx: (Math.random() - 0.5) * (big ? 110 : 46), vy: -60 - Math.random() * (big ? 90 : 45), life: 0.7 + Math.random() * 0.3 });
    }
  }
  cheer(t: number, ms = 1200) { this.happyUntil = Math.max(this.happyUntil, t + ms); }
  staffHop(id: StaffId, t: number) { this.hop[id] = t; }
  /** 가족 머리 위 말풍선 위치(0~1) */
  static spot(id: StaffId): [number, number] { const [x, y] = SPOTS[id]; return [(x + 10) / W, (y - (id === "ato" ? 20 : 31)) / H]; }

  private put(id: Sprite, x: number, bottom: number) { const [sx, sy, w, h] = SPRITES[id]; this.g.drawImage(this.atlas, sx, sy, w, h, Math.round(x), Math.round(bottom - h), w, h); }
  draw(t: number, v: SceneView) {
    const g = this.g, dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    const r = Math.min(REGIONS.length - 1, v.region);
    g.drawImage(this.bg, (r % 3) * W, Math.floor(r / 3) * H, W, H, 0, 0, W, H);
    const people = STAFF.filter((s) => v.staff[s.id]).sort((a, b) => SPOTS[a.id][1] - SPOTS[b.id][1]);
    const front = (y: number) => y > BOSS.y;
    const drawPerson = (id: StaffId, i: number) => {
      const [x, y] = SPOTS[id], since = t - (this.hop[id] ?? -9999);
      const jump = since < 320 ? Math.sin((since / 320) * Math.PI) * 6 : 0;
      const bob = this.calm ? 0 : Math.floor(t / (v.rush ? 130 : 420) + i * 0.7) % 2;
      this.shadow(x + 3, y - 1, 15); this.put(`s_${id}`, x, y - bob - jump);
    };
    people.forEach((p, i) => { if (!front(SPOTS[p.id][1])) drawPerson(p.id, i); });
    const up = t < this.upUntil || (v.rush && Math.floor(t / 60) % 2 === 0), blink = t % 3400 < 130;
    const pose = up ? "up" : t < this.happyUntil ? "happy" : blink ? "blink" : "idle";
    const look = `rooster${v.outfit ? "_" + v.outfit.replace("outfit_", "") : ""}_${pose}`;
    this.shadow(BOSS.x + 9, BOSS.y - 1, 28);
    this.put(hasSprite(look) ? look : `rooster_${pose}`, BOSS.x, BOSS.y - (this.calm || up ? 0 : Math.floor(t / 520) % 2));
    this.shadow(FRYER.x + 1, FRYER.y - 1, 34);
    this.put(`fryer${v.fryerLook}_${Math.floor(t / (v.rush ? 70 : 260)) % 2}` as Sprite, FRYER.x, FRYER.y);
    this.put("basket", FRYER.x - 2, FRYER.y - (up ? 25 : 14));
    if (v.gold) for (let i = 0; i < 3; i++) this.put("spark", FRYER.x + 4 + ((i * 11 + Math.floor(t / 120)) % 26), FRYER.y - 18 - ((Math.floor(t / 90) + i * 7) % 16));
    people.forEach((p, i) => { if (front(SPOTS[p.id][1])) drawPerson(p.id, i); });
    this.bits = this.bits.filter((b) => (b.life -= dt) > 0 && b.y < H + 8);
    for (const b of this.bits) { b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; this.put(b.s, b.x, b.y); }
  }
  private shadow(x: number, y: number, w: number) { this.g.fillStyle = "rgba(58,34,22,.22)"; this.g.fillRect(x + 1, y - 1, w - 2, 1); this.g.fillRect(x, y, w, 1); }
}
