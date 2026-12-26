// 화면과 조작. 규칙은 core/engine.ts, 황금알은 platform/wallet.ts가 맡고 여기서는 보여 주고 전달만 한다.
import { DAILY_REWARDS, ITEMS, PRODUCTS, kstDay, type ApiErrorCode, type DailyId, type ItemId, type Product, type ShopItem } from "@nice/shared";
import { BALANCE as B, ENDING, MENUS, REGIONS, RESEARCH, RESEARCH_MAX, STAFF, STAFF_PERK_LEVEL, STAFF_STORY_LEVEL, STAFF_TRIPLE_LEVEL, storyReward, type MenuId, type StaffId } from "../core/content.ts";
import { FUN as F, GUESTS, RIVALS, dexReward, type GuestId } from "../core/content-fun.ts";
import { COOK, FRY, INGREDIENTS, ROADS, SAUCES, sauceText, type IngId } from "../core/content-play.ts";
import * as E from "../core/engine.ts";
import { fmtWon, ratio, type Won } from "../core/money.ts";
import { newState, serialize, type GameState } from "../core/state.ts";
import type { Sound } from "../platform/audio.ts";
import { LocalWallet, UseQueue, totalEggs, type WalletPort } from "../platform/wallet.ts";
import type { StoragePort } from "../platform/storage.ts";
import type { Api } from "../platform/api.ts";
import type { CloudSave } from "../platform/cloud.ts";
import { H, HIT, Scene, VAT, W, henPos, sparkPos } from "../render/scene.ts";
import { icon, type Sprite } from "../render/sprites.ts";
import { Dialogs } from "./dialogs.ts";
import { BattleBox, hasBatchim, showBattleEnd, showCards, showDex, showMyCards, showRival } from "./fun.ts";
import { showMix, showSauceBook, type MixHooks } from "./mix.ts";
import { openRide } from "./ride.ts";
import { fmtTime, h, noFling, setClass, setDisabled, setText, setWidth } from "./dom.ts";

type Tab = "menu" | "family" | "research" | "region" | "shop";
const TABS: [Tab, string, Sprite][] = [["menu", "메뉴판", "book"], ["family", "가족", "family"], ["research", "연구", "flask"], ["region", "지점", "map"], ["shop", "상점", "bag"]];
const ERRORS: Partial<Record<ApiErrorCode | "offline", string>> = {
  offline: "인터넷 연결을 확인하고 다시 눌러 주세요.", not_enough_eggs: "황금알이 모자라요.", already_owned: "이미 가지고 있어요.",
  not_in_inventory: "가진 아이템이 없어요.", rate_limited: "조금 뒤에 다시 눌러 주세요.", unauthorized: "이 폰의 가게는 다른 폰으로 옮겨졌어요.",
};
const DAILY_TEXT: Record<DailyId, [string, Sprite]> = { taps: ["치킨 건지기", "pot"], upgrades: ["레벨 올리기", "arrow"], group: ["단체 주문 성공", "family"] };
const pct = (permille: number) => `${permille / 10}%`;

export interface GameDeps {
  state: GameState; root: HTMLElement; scene: (canvas: HTMLCanvasElement) => Scene; storage: StoragePort; save: (data: string) => boolean;
  wallet: WalletPort; sound: Sound; api: Api | null; cloud: CloudSave | null; demo: boolean; parse: (text: string) => GameState | null;
}
interface Row { el: HTMLElement; update(now: number): void }

export class Game {
  s: GameState;
  private readonly d: GameDeps;
  private readonly dialogs: Dialogs;
  private readonly uses: UseQueue;
  private readonly sceneArt: Scene;
  private tab: Tab = "menu";
  private amount = 1;
  private rows: Row[] = [];
  private listKey = "";
  private lastFrame = 0; private lastUi = 0; private lastDraw = 0; private lastSave = 0; private lastPush = 0;
  private running = false;
  private hintTaps: number;
  private toastTimer = 0; private sayTimer = 0;
  private readonly el!: ReturnType<Game["build"]>;
  private floatAt = 0;
  private saveWarned = false;
  private groupKey = "";
  private readonly battleBox = new BattleBox();
  private counted = 0; private reached = 0; private shakeTimer = 0; private demoKind = 0;
  private press = new Map<number, { x: number; y: number; vat: number; used: boolean }>();
  private swipeTips = 0;
  private clearTop = 0;
  /** 손가락이 목록 위에 있는 동안에는 목록을 새로 만들지 않고 떼면 만든다. */
  private held = 0; private stale = false;
  private raf = 0; private fired = false;
  /** 배달하는 동안 일어난 일. 길을 가리지 않게 돌아온 뒤에 알려 준다. */
  private later: E.GameEvent[] = [];
  private riding: { close(): void; pause(): void } | null = null;

  constructor(d: GameDeps) {
    this.d = d; this.s = d.state; this.hintTaps = d.state.taps;
    this.el = this.build();
    this.dialogs = new Dialogs(d.root, () => { d.root.querySelector(".toast")?.remove(); this.press.clear(); }); // 누르고 있던 손가락으로 창 뒤의 닭을 건지지 않게
    this.sceneArt = d.scene(this.el.canvas);
    this.sceneArt.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    d.sound.enabled = this.s.sound; d.sound.music = this.s.music;
    this.uses = new UseQueue(d.storage, d.wallet, (id, key) => {
      const r = E.applyItem(this.s, id, key, Date.now());
      this.save(); this.handle(r.events);
      if (r.won > 0n) this.float(`+${fmtWon(r.won)}`, 0.5, 0.55, true);
    });
  }

  /* ---------- 뼈대 ---------- */
  private build() {
    const canvas = h("canvas", { "aria-hidden": "true" });
    const tap = h("button", { class: "tap", label: "화면을 눌러 불 키우기" });
    const vats = Array.from({ length: FRY.vats }, (_, i) => { const b = h("button", { class: "vat", label: `${i + 1}번 튀김기` }); b.style.left = `${((VAT.x(i) - 0.5) / W) * 100}%`; b.style.width = `${((VAT.w + 1) / W) * 100}%`; return b; });
    const vatBox = h("div", { class: "vats" }, ...vats);
    const sign = h("div", { class: "sign", text: "나이스 치킨" }), floats = h("div", { class: "floats" });
    const stage = h("div", { class: "stage" }, canvas, sign);
    const regionPic = h("span"), regionName = h("b", { class: "name jua" }), regionBar = h("i");
    const region = h("button", { class: "plate region", onclick: () => this.go("region") }, regionPic, h("span", {}, regionName, h("span", { class: "bar" }, regionBar)));
    const missionDot = h("span", { class: "dot", text: "!", hidden: true });
    const missions = h("button", { class: "plate tool", label: "오늘의 할 일", onclick: () => this.showMissions() }, icon("cal", 2), missionDot);
    const settings = h("button", { class: "plate tool", label: "설정", onclick: () => this.showSettings() }, icon("gear", 2));
    const money = h("b", { class: "num" }), rate = h("small"), eggs = h("b", { class: "num" });
    const eggBtn = h("button", { class: "plate eggs", onclick: () => this.go("shop") }, icon("egg", 2), eggs);
    const hud = h("header", { class: "hud" }, h("div", {}, region, missions, settings), h("div", {}, h("div", { class: "plate money" }, icon("coin", 2), money, rate), eggBtn));
    const rushText = h("span"), jackText = h("span");
    const rush = h("button", { class: "skill", onclick: () => this.rush() }, icon("fire", 2), rushText);
    const jack = h("button", { class: "skill", onclick: () => this.jackpot() }, icon("bolt", 2), jackText);
    const rideText = h("span"), rideBtn = h("button", { class: "skill go", hidden: true, onclick: () => this.askRide() }, icon("scooter", 1.7), rideText);
    const skills = h("div", { class: "skills" }, rideBtn, rush, jack);
    const combo = h("b", { class: "jua" });
    const chipText = h("span"), chip = h("div", { class: "chip", hidden: true }, icon("i_golden_spatula", 1), chipText);
    const hint = h("div", { class: "hint jua", text: "노릇해지면 위로 밀어요!" });
    const groupBox = h("section", { class: "group", hidden: true, "aria-live": "polite" });
    const feverFill = h("i"), feverText = h("span", { text: "피버" }), fever = h("div", { class: "fever" }, feverFill, combo, feverText);
    const scene = h("main", { class: "scene" }, stage, tap, vatBox, hud, skills, chip, hint, groupBox, this.battleBox.el, floats);
    const goalText = h("p"), goalBar = h("i"), goalBarBox = h("span", { class: "bar" }, goalBar), amount = h("div", { class: "amount", role: "group", "aria-label": "한 번에 살 개수" });
    for (const [n, t] of [[1, "1개"], [10, "10개"], [0, "최대"]] as const)
      amount.append(h("button", { class: "jua", text: t, "aria-pressed": String(n === this.amount), onclick: (e) => { this.amount = n; for (const b of amount.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); this.refresh(true); } }));
    const pick = h("button", { class: "pick jua", hidden: true, onclick: () => this.askCard() }, icon("scroll", 1.6), "비법 고르기");
    const goal = h("div", { class: "goal" }, pick, goalText, goalBarBox, amount), list = h("div", { class: "list" });
    const panel = h("section", { class: "panel" }, fever, goal, list);
    const nav = h("nav", { role: "tablist" }), dots = {} as Record<Tab, HTMLElement>, tabs = {} as Record<Tab, HTMLButtonElement>;
    for (const [id, name, pic] of TABS) {
      dots[id] = h("span", { class: "dot", hidden: true });
      nav.append((tabs[id] = h("button", { role: "tab", "aria-selected": String(id === this.tab), onclick: () => this.go(id) }, icon(pic, 2), name, dots[id])));
    }
    this.d.root.append(scene, panel, nav);
    // 튀김기를 위로 밀면 건지고, 짧게 누르면 불이 세진다. 손가락마다 따로 센다.
    for (const [b, i] of [[tap, -1], ...vats.map((v, k) => [v, k] as const)] as const) {
      b.addEventListener("pointerdown", (e) => { if (e.button === 0) { b.setPointerCapture(e.pointerId); this.down(e.pointerId, e.clientX, e.clientY, i); } });
      b.addEventListener("pointermove", (e) => { const q = this.press.get(e.pointerId); if (q && !q.used && q.vat >= 0 && q.y - e.clientY >= 14) { q.used = true; this.scoopAt(q.vat); } });
      b.addEventListener("pointerup", (e) => this.up(e.pointerId, e.clientX, e.clientY));
      b.addEventListener("pointercancel", (e) => this.press.delete(e.pointerId));
      b.addEventListener("contextmenu", (e) => e.preventDefault());
      noFling(b);
      b.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); if (i < 0) this.pressAt(0, 0, -1, true); else this.scoopAt(i); } });
      b.addEventListener("click", (e) => { if (e.detail === 0 && e.isTrusted && i >= 0) this.scoopAt(i); }); // 화면 읽기 프로그램의 두 번 두드리기
    }
    list.addEventListener("pointerdown", () => { this.held++; }, { capture: true, passive: true });
    for (const n of ["pointerup", "pointercancel"] as const) addEventListener(n, () => { const n = this.held; if (n) setTimeout(() => { if (this.held !== n) return; this.held = 0; if (this.stale) this.refresh(true); }); }, { passive: true });
    for (const box of [panel, nav]) box.addEventListener("pointerdown", () => E.simmer(this.s, Date.now()), { capture: true, passive: true }); // 물건을 고르는 동안에는 약불
    return { canvas, tap, vats, vatBox, rideBtn, rideText, stage, sign, floats, regionPic, regionName, regionBar, region, missionDot, money, rate, eggs, eggBtn, rush, rushText, jack, jackText, combo, chip, chipText, hint, groupBox, fever, feverFill, feverText, scene, pick, goal, goalText, goalBar, goalBarBox, amount, list, dots, tabs };
  }

  /* ---------- 시간 ---------- */
  start() {
    this.applyLook(); this.refresh(true);
    this.resume();
    document.addEventListener("visibilitychange", () => (document.hidden ? this.pause() : this.resume()));
    addEventListener("pagehide", () => this.pause());
    void this.uses.resume().then(() => this.refresh(true));
    if (this.d.api) this.d.api.onLost = () => this.showLost();
    void this.d.wallet.refresh().then(() => { this.refresh(true); return this.claimStories(); });
    void this.syncCheck();
    if (this.s.taps === 0 && this.s.legacy === 0) this.showStory(0, "arrival");
  }
  pause() {
    if (!this.running) return;
    this.riding?.pause();
    this.running = false; cancelAnimationFrame(this.raf); // 다시 켤 때 그리기가 겹치지 않게
    this.press.clear();
    if (this.s.battle) { E.quitBattle(this.s); this.toast("대결을 멈췄어요. 지점에서 다시 도전할 수 있어요.", "swords"); } // 앱을 내린 것은 진 것으로 치지 않는다
    this.save(); this.d.sound.pause(); void this.push(); }
  resume() {
    if (this.running) return;
    const now = Date.now(); E.clampTimers(this.s, now);
    const away = now - this.s.lastSeen, off = E.offline(this.s, now);
    if (off) {
      E.claimOffline(this.s, off, now); // 창을 닫지 않고 앱을 꺼도 받은 돈은 남도록 먼저 넣는다.
      this.save();
      this.dialogs.show({ title: "어서 와요, 사장님", body: [h("p", { class: "center", text: `쉬는 ${fmtTime(off.ms)} 동안 가족이 벌었어요.` }), h("p", { class: "big num", text: fmtWon(off.won) }), h("p", { class: "small center", text: off.capped ? "쉬는 동안 버는 돈은 8시간까지 모여요." : "보유금에 넣어 두었어요." })], actions: [{ text: "좋아요", kind: "main" }] });
      this.sceneArt.cheer(performance.now(), 2500);
    }
    E.holdTimers(this.s, Math.max(0, away)); // 전화를 받느라 잠깐 나갔다 와도 손님과 주문이 그대로 기다린다
    if (!off && away > 0) for (let left = Math.min(away, B.offlineMinMs); left > 0; left -= 1000) this.handle(E.tick(this.s, Math.min(1000, left), now, true).events);
    this.running = true; this.lastFrame = performance.now(); this.lastSave = this.lastFrame;
    this.raf = requestAnimationFrame((t) => this.frame(t));
  }
  private frame(t: number) {
    if (!this.running) return;
    this.raf = requestAnimationFrame((n) => this.frame(n));
    const now = Date.now(), gap = Math.max(0, t - this.lastFrame);
    this.lastFrame = t;
    if (gap >= B.offlineMinMs) { this.running = false; cancelAnimationFrame(this.raf); this.resume(); return; } // 기기가 잠들었다 깬 경우
    const paused = this.dialogs.open || !!this.riding;
    if (paused) { // 창을 읽거나 배달하는 동안에는 새로 아무 일도 생기지 않고, 이미 온 손님과 주문의 시간도 멈춘다
      E.holdTimers(this.s, gap);
    }
    for (let left = Math.max(gap, 0.001); left > 0; left -= 1000) {
      const r = E.tick(this.s, Math.min(1000, left), now, paused);
      if (r.rushTaps) { if (Math.random() < 0.3) this.sceneArt.burst(30 + Math.random() * 70, 128, 3, 70); if (Math.random() < 0.35) this.float(`+${fmtWon(r.rushWon / BigInt(r.rushTaps))}`, 0.5 + Math.random() * 0.3, 0.66); }
      this.handle(r.events);
    }
    if (t - this.lastDraw >= 30 && !this.riding) {
      this.lastDraw = t;
      this.drawScene(t, now);
      setText(this.el.money, fmtWon(this.s.money));
    }
    this.d.sound.mood = this.riding ? "ride" : this.s.battle ? "battle" : now < this.s.feverUntil ? "fever" : "shop"; this.d.sound.tick();
    this.liveUi(now);
    if (t - this.lastUi >= 200) { this.lastUi = t; this.refresh(); }
    if (t - this.lastSave >= 5000) { this.lastSave = t; this.save(); }
    if (t - this.lastPush >= 60_000) { this.lastPush = t; void this.push(); void this.uses.resume(); void this.claimStories(); }
  }
  private drawScene(t: number, now: number) {
    const s = this.s, g = s.group || s.battle ? null : s.guest, rate = (x: { from: number; until: number }) => (now - x.from) / (x.until - x.from);
    this.sceneArt.draw(t, {
      top: this.clearTop,
      region: s.regions - 1, staff: s.staff, outfit: s.equip.outfit, fryerLook: s.fryer >= 25 ? 2 : s.fryer >= 10 ? 1 : 0,
      vats: s.vats.map((v, i) => ({ open: i < E.vatsOpen(s), menu: v.menu, p: v.p, wait: v.wait, stage: E.quality(s, v, now) ?? "raw" })), zone: [FRY.ripe, ...E.crispRange(s), FRY.burn],
      hideGauge: !!s.battle && RIVALS[s.battle.index]!.hide, heat: s.heat, guide: s.taps < 6 && !s.legacy,
      rush: now < s.rushUntil, gold: now < s.spatulaUntil || s.jackpotArmed, fever: now < s.feverUntil,
      guest: g && { id: g.id, want: g.want, done: g.got / g.need, left: g.until ? Math.max(0, (g.until - now) / F.guest.stayMs[GUESTS.find((x) => x.id === g.id)!.tier as "rare" | "star"]) : null },
      spark: s.spark && { at: rate(s.spark), x: s.spark.x, live: E.sparkLive(s, now) }, hen: s.hen && { at: rate(s.hen), hits: s.hen.hits },
      rival: s.battle && { index: s.battle.index, at: E.battleOn(s, now) ? E.rivalProgress(s, now) + 0.001 : 0 },
    });
  }
  /** 매 프레임 바뀌는 막대들 */
  private liveUi(now: number) {
    const s = this.s, on = now < s.feverUntil, el = this.el;
    setWidth(el.feverFill, on ? (s.feverUntil - now) / E.feverMs(s) : s.feverGauge / F.fever.full);
    setClass(el.fever, "on", on); setClass(el.scene, "fever-on", on);
    setText(el.feverText, on ? (s.battle ? `피버! 점수 ${F.battle.feverMult}배` : `피버! 타지 않고 ${E.feverMult(s, now)}배`) : "피버");
    this.battleBox.update(s, now); this.updateCombo();
    const b = s.battle;
    if (b) {
      this.reached = Math.floor((b.points / b.goal) * 100);
      const left = Math.ceil((b.startsAt - now) / 1000), n = now < b.startsAt ? left : 0;
      if (n !== this.counted) { this.counted = n; this.countdown(n ? String(n) : "시작!"); this.d.sound.count(!n); }
    } else this.counted = 99;
  }
  private save() {
    if (this.lost) return; // 지운 저장을 되살리지 않는다
    this.s.lastSeen = Date.now();
    if (!this.d.save(serialize(this.s)) && !this.saveWarned) { this.saveWarned = true; this.toast("이 브라우저는 저장이 막혀 있어요. 창을 닫으면 진행이 사라져요.", "lock"); }
  }

  /* ---------- 건지기와 누르기 ---------- */
  private down(id: number, x: number, y: number, vat: number) {
    this.d.sound.unlock();
    const used = this.hitThing(x, y);
    this.press.set(id, { x, y, vat, used });
  }
  private up(id: number, x: number, y: number) {
    const q = this.press.get(id); this.press.delete(id);
    if (!q || q.used || Math.hypot(x - q.x, y - q.y) > 16) return;
    if (q.vat >= 0 && this.s.tapScoop) this.scoopAt(q.vat); else this.pressAt(q.x, q.y, q.vat);
  }
  /** 황금닭이나 황금 조각을 눌렀으면 그것부터 처리한다. key: 키보드로는 늘 맞힌 것으로 친다. */
  private hitThing(x: number, y: number, key = false): boolean {
    const s = this.s, now = Date.now(), t = performance.now();
    if (s.group || s.battle || (!s.hen && !s.spark)) return false;
    const st = this.el.stage.getBoundingClientRect(), ux = ((x - st.left) / st.width) * W, uy = ((y - st.top) / st.height) * H;
    const near = (p: [number, number], r: number) => key || Math.hypot(ux - p[0], uy - p[1]) <= r, rate = (o: { from: number; until: number }) => (now - o.from) / (o.until - o.from);
    if (s.spark) {
      const p = sparkPos(rate(s.spark), s.spark.x);
      if (near(p, HIT.spark)) {
        const r = E.tap(s, now, true);
        if (r?.spark) { this.floatAt2(`바삭! +${fmtWon(r.won)}`, p, true); this.sceneArt.burst(p[0], p[1], 14, 110); this.d.sound.crisp(); this.shake(); navigator.vibrate?.(25); this.handle(r.events); return true; }
      }
    }
    if (s.hen) {
      const p = henPos(rate(s.hen), s.hen.hits), c: [number, number] = [p[0] + 15, p[1] - 14];
      if (near(c, HIT.hen)) {
        const n = s.hen.hits + 1, r = E.hitHen(s, now);
        if (!r) return true;
        this.floatAt2(`+${fmtWon(r.won)}`, c, r.caught); this.sceneArt.burst(c[0], c[1], r.caught ? 30 : 7, r.caught ? 150 : 80, "coin_s"); this.d.sound.peck(n);
        if (r.caught) { this.d.sound.big(); this.shake(); this.toast("황금닭을 잡았어요! 피버까지 가득!", "hen_0"); navigator.vibrate?.(60); this.sceneArt.cheer(t, 2500); }
        this.handle(r.events); return true;
      }
    }
    return false;
  }
  /** 짧게 누르기: 불을 키운다. */
  private pressAt(x: number, y: number, vat: number, key = false) {
    this.d.sound.unlock();
    const s = this.s, now = Date.now();
    if (key && this.hitThing(x, y, true)) return;
    if (s.group || (s.battle && now < s.battle.startsAt)) return;
    const v = s.vats[vat];
    if (v && E.quality(s, v, now) && this.swipeTips < 8) { this.swipeTips++; this.floatVat("위로 밀어요!", vat, false, true); return; } // 익은 닭을 눌렀다면 건지려던 것이다
    if (!E.tap(s, now)) return;
    if (!this.fired) { this.fired = true; this.refresh(); }
    this.d.sound.heat(s.heat);
  }
  private scoopAt(i: number) {
    this.d.sound.unlock();
    const s = this.s, now = Date.now(), t = performance.now(), r = E.scoop(s, i, now);
    if (!r) return;
    if (!r.ok) { if (r.why === "raw") { this.floatVat("아직 덜 익었어요", i); this.d.sound.swish(); } return; }
    const crisp = r.quality === "crisp";
    this.sceneArt.lift(i, r.menu, crisp, t, r.jackpot ? 2 : crisp ? 1 : 0);
    this.floatVat(crisp ? `${r.wanted ? "주문 딱!" : "바삭!"} +${fmtWon(r.won)}` : r.quality === "late" ? `조금 늦었어요 +${fmtWon(r.won)}` : `조금 일렀어요 +${fmtWon(r.won)}`, i, r.jackpot, crisp);
    if (r.jackpot) { this.d.sound.big(); this.shake(); this.sceneArt.cheer(t, 2000); navigator.vibrate?.(60); } else if (crisp) { this.d.sound.scoop(r.combo); navigator.vibrate?.(14); } else this.d.sound.tap(0);
    if (r.tierUp) { this.sceneArt.cheer(t); this.d.sound.milestone(); }
    this.handle(r.events);
    if (s.taps < 8) this.refresh();
  }
  private floatAt2(text: string, [x, y]: [number, number], big = false, hot = false) {
    const st = this.el.stage.getBoundingClientRect(), b = this.el.floats.getBoundingClientRect();
    this.float(text, (st.left + (x / W) * st.width - b.left) / b.width, (st.top + (y / H) * st.height - b.top) / b.height, big, hot, 0.04);
  }
  private floatVat(text: string, i: number, big = false, hot = false) { this.floatAt2(text, [VAT.x(i) + VAT.w / 2, 116], big, hot); }
  private countdown(text: string) {
    this.el.stage.querySelector(".count")?.remove();
    const e = h("div", { class: "count jua", role: "status", text });
    this.el.stage.append(e); window.setTimeout(() => e.remove(), text.length > 1 ? 700 : 950);
  }
  private shake() {
    if (this.sceneArt.calm) return;
    const st = this.el.stage; st.classList.remove("shake"); void st.offsetWidth; st.classList.add("shake");
    clearTimeout(this.shakeTimer); this.shakeTimer = window.setTimeout(() => st.classList.remove("shake"), 260);
  }
  private float(text: string, x: number, y: number, big = false, hot = false, spread = 0.36) {
    let e = this.el.floats.children[this.floatAt] as HTMLElement | undefined;
    if (!e) this.el.floats.append((e = h("span", { class: "float", "aria-hidden": "true" })));
    this.floatAt = (this.floatAt + 1) % 9;
    e.textContent = text;
    const edge = text.length > 8 ? 0.29 : 0.2; // 긴 글자가 화면 밖으로 잘리지 않게
    e.className = "float" + (big ? " big" : "") + (hot ? " hot" : "");
    e.style.left = `${Math.min(1 - edge, Math.max(edge, x + (Math.random() - 0.5) * spread)) * 100}%`; e.style.top = `${y * 100}%`;
    void e.offsetWidth; // 같은 글자를 다시 띄우려면 움직임을 처음부터 돌린다
    e.classList.add("go");
  }
  private updateCombo() {
    const c = this.s.combo, p = E.comboPermille(this.s, c), next = E.comboTiers(this.s).find(([at]) => at > c);
    setText(this.el.combo, c < 2 ? "" : p > 1000 ? `${c}콤보 ${p / 1000}배` : next ? `${c}콤보` : "");
  }
  private rush() {
    this.d.sound.unlock();
    if (!E.rushOpen(this.s) || this.s.battle) return;
    if (E.startRush(this.s, Date.now())) { this.d.sound.big(); this.toast("주문 폭주! 30초 동안 온 가족이 함께 튀겨요.", "fire"); } else this.toast(`${fmtTime((Date.now() < this.s.rushUntil ? this.s.rushUntil : this.s.rushReadyAt) - Date.now())} ${Date.now() < this.s.rushUntil ? "남았어요." : "뒤에 다시 쓸 수 있어요."}`, "fire");
    this.refresh();
  }
  private jackpot() {
    this.d.sound.unlock();
    if (E.armJackpot(this.s, Date.now())) { this.d.sound.open(); this.toast("다음에 건지는 치킨이 100배예요!", "bolt"); } else this.toast(this.s.jackpotArmed ? "지금 건지면 100배로 팔아요." : `${fmtTime(this.s.jackpotReadyAt - Date.now())} 뒤에 다시 쓸 수 있어요.`, "bolt");
    this.refresh();
  }

  /* ---------- 일어난 일 ---------- */
  private handle(events: E.GameEvent[]) {
    if (this.riding) { this.later.push(...events.filter((e) => ["story_done", "research_done", "staff_story", "card_offer", "guest_left"].includes(e.type))); return; }
    const t = performance.now(), snd = this.d.sound;
    for (const e of events) switch (e.type) {
      case "menu_open": { snd.open(); this.sceneArt.cheer(t, 1800); const m = MENUS.find((x) => x.id === e.id)!; this.toast(`${m.name}을(를) 메뉴판에 올렸어요!`.replace("을(를)", josa(m.name)), `m_${e.id}`);
        if (e.id === "yang" && !this.s.sauces.length) setTimeout(() => this.toast("양념 재료가 왔어요. '연구'에서 섞어 봐요!", "n_garlic"), 2600);
        if (e.id === "soy_hot") setTimeout(() => this.toast("'주문 폭주'와 '연구'가 열렸어요.", "fire"), 2600); break; }
      case "staff_join": snd.open(); this.sceneArt.staffHop(e.id, t); this.say(e.id); if (e.id === "neighbor") { this.refresh(true); this.toast("배달 전화가 오기 시작했어요!", "scooter"); } break;
      case "staff_story": { snd.milestone(); const p = STAFF.find((x) => x.id === e.id)!; this.dialogs.show({ title: `${p.name}의 이야기`, body: [h("div", { class: "pics" }, icon(`s_${e.id}`, 3)), h("p", { text: p.story }), h("p", { class: "small", text: `${STAFF_PERK_LEVEL}레벨이 되면 특기가 열려요: ${p.perk}` })], actions: [{ text: "읽었어요", kind: "main" }] }); break; }
      case "staff_perk": { snd.big(); const p = STAFF.find((x) => x.id === e.id)!; this.toast(`${p.name} 특기: ${p.perk}`, "star"); break; }
      case "milestone": snd.milestone(); this.sceneArt.cheer(t); break;
      case "research_done": { snd.open(); const r = RESEARCH.find((x) => x.id === e.id)!; this.toast(`${r.name} 연구를 마쳤어요. ${r.desc} ${r.unit}`, "flask"); this.refresh(true); break; }
      case "group_start": snd.group(); this.el.stage.querySelector(".say")?.remove(); navigator.vibrate?.([40, 60, 40]); this.refresh(true); break;
      case "group_end":
        if (e.cleared) { snd.big(); this.sceneArt.cheer(t, 2200); this.float(`+${fmtWon(e.reward)}`, 0.5, 0.6, true); this.toast(e.perfect ? "완벽해요! 마무리 보상 2배" : "단체 주문을 다 팔았어요!", "star"); }
        else this.toast("단체 손님이 돌아갔어요. 곧 또 와요.", "family");
        this.refresh(true); break;
      case "story_done": snd.big(); this.showStory(e.region, "growth"); break;
      case "drop": this.sceneArt.drop(e.vat, t); break;
      case "burnt": this.sceneArt.ash(e.vat, t); snd.wrong(); navigator.vibrate?.(70); this.floatVat(e.lost >= 5 ? "앗, 탔어요! 콤보 끊김" : "앗, 탔어요!", e.vat); break;
      case "rescued": { const all = STAFF.filter((x) => this.s.staff[x.id] > 0), who = all[Math.floor(Math.random() * all.length)]!; this.sceneArt.lift(e.vat, e.menu, false, t); this.sceneArt.staffHop(who.id, t); snd.tip(); this.floatVat(`${who.name}${hasBatchim(who.name) ? "이" : "가"} 건졌어요!`, e.vat); break; }
      case "helped": this.sceneArt.lift(e.vat, e.menu, false, t); if (!e.vat) this.floatVat("가족이 대신 팔아요", 1); break;
      case "guest_come": this.guestCome(e.id); break;
      case "guest_left": this.sceneArt.guestBye(e.id, t, false); this.toast(`${nameOf(e.id)}${hasBatchim(nameOf(e.id)) ? "이" : "가"} 기다리다 돌아갔어요.`, `g_${e.id}`); break;
      case "guest_done": this.guestDone(e, t); break;
      case "fever_start": snd.fever(); this.shake(); this.sceneArt.cheer(t, 1500); this.float("피버!", 0.5, 0.6, true); break;
      case "hen_come": snd.hen(); this.toast("황금닭! 다섯 번 눌러요.", "hen_0"); break;
      case "hen_gone": this.toast("황금닭이 달아났어요. 또 올 거예요.", "hen_0"); break;
      case "card_offer": snd.open(); break; // 아래의 노란 "비법 고르기" 단추가 알려 준다
      case "battle_end": {
        if (e.won) { snd.big(); this.sceneArt.cheer(t, 4000); this.shake(); this.save(); } else snd.lose();
        showBattleEnd(this.dialogs, this.s, e.index, e.won, e.reward, Math.min(99, this.reached), () => this.battle(), () => this.go("region"));
        this.refresh(true); break;
      }
    }
  }
  private guestCome(id: GuestId) {
    const g = GUESTS.find((x) => x.id === id)!, first = !this.s.guests[id];
    if (g.tier !== "common") this.d.sound.guest(); // 노란 말풍선과 줄어드는 빨간 줄이 급하다는 것을 알려 준다
    if (this.s.taps > 2 && (first || g.tier !== "common" || (this.clearTop <= 72 && Math.random() < 0.2))) this.bubble(g.lines[Math.floor(Math.random() * g.lines.length)]!, Scene.guestSpot, "g");
  }
  private guestDone(e: Extract<E.FunEvent, { type: "guest_done" }>, t: number) {
    this.sceneArt.guestBye(e.id, t, e.byHand);
    this.el.stage.querySelector(".say")?.remove();
    if (!e.byHand) return;
    this.floatAt2(`팁 +${fmtWon(e.won)}`, [30, 96]);
    if (e.gift) this.floatAt2(`${ingName(e.gift.id)} +${e.gift.n}`, [34, 112], false, true);
    if (e.first) {
      this.d.sound.guest(); this.toast(`새 손님! ${nameOf(e.id)}\n도감에 올랐어요. 버는 돈 +${F.dexPermille / 10}%`, `g_${e.id}`, true); void this.claimStories(); this.refresh(true);
    } else if (e.star) { this.d.sound.guest(); this.toast(`${nameOf(e.id)}의 별을 얻었어요! 버는 돈 +${F.dexPermille / 10}%`, "star"); } else this.d.sound.tip();
  }
  private askCard() {
    if (!this.s.offer.length) return;
    this.d.sound.open();
    showCards(this.dialogs, this.s, (id) => { if (E.pickCard(this.s, id)) { this.d.sound.big(); this.sceneArt.cheer(performance.now(), 2000); this.save(); this.refresh(true); } });
  }
  private askRival() { this.d.sound.unlock(); if (E.rivalReady(this.s)) showRival(this.dialogs, this.s, () => this.battle()); }
  private battle() {
    this.d.sound.unlock();
    if (!E.startBattle(this.s, Date.now())) { this.toast("단체 주문을 마치고 도전해요.", "swords"); return; }
    this.reached = 0; this.counted = 99; this.el.stage.querySelector(".say")?.remove(); this.d.root.querySelector(".toast")?.remove(); this.refresh(true);
  }
  private say(id: StaffId, line?: string) {
    const p = STAFF.find((x) => x.id === id)!, spot = Scene.spot(id);
    this.bubble(line ?? p.lines[Math.floor(Math.random() * p.lines.length)]!, spot, spot[0] > 0.7 ? "r" : spot[0] < 0.3 ? "l" : "");
    this.sceneArt.staffHop(id, performance.now());
  }
  private bubble(text: string, [x, y]: [number, number], side: "l" | "r" | "g" | "") {
    this.el.stage.querySelector(".say")?.remove();
    const e = h("div", { class: `say ${side}`, text });
    if (side === "g") y = Math.max(y, (this.clearTop + 2) / H);
    e.style.left = `${x * 100}%`; e.style.top = side === "g" ? `${y * 100}%` : `calc(${y * 100}% - 8px)`;
    this.el.stage.append(e);
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => e.remove(), 2600);
  }
  private toast(text: string, pic: Sprite, low = false) {
    this.d.root.querySelector(".toast")?.remove();
    const e = h("div", { class: `toast ${low || this.s.group || this.s.battle ? "low" : ""}`, role: "status" }, icon(pic, pic.startsWith("m_") ? 2 : pic.startsWith("g_") ? 1.3 : 1.5), h("span", { text }));
    if (e.classList.contains("low")) { const f = this.el.fever.getBoundingClientRect(), b = this.d.root.getBoundingClientRect(); e.style.top = `${f.bottom - b.top + 7}px`; } // 튀김 막대를 가리지 않게 목록 맨 위에 띄운다
    this.d.root.append(e);
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => e.remove(), 2800);
  }

  /* ---------- 새로 그리기 ---------- */
  private go(tab: Tab) { this.tab = tab; this.held = 0; for (const [id] of TABS) this.el.tabs[id].setAttribute("aria-selected", String(id === tab)); this.el.list.scrollTop = 0; this.refresh(true); }
  private refresh(force = false) {
    const s = this.s, now = Date.now(), r = REGIONS[s.regions - 1]!, el = this.el;
    if (el.region.dataset["r"] !== r.id) { el.region.dataset["r"] = r.id; el.regionPic.replaceChildren(icon(`r_${r.id}`, 1.4)); el.scene.dataset["region"] = String(s.regions - 1); }
    setText(el.regionName, r.name + (s.legacy ? ` ${s.legacy + 1}회차` : ""));
    setWidth(el.regionBar, s.stories >= s.regions ? 1 : ratio(s.regionEarned, r.goal));
    el.region.setAttribute("aria-label", `${r.name}, 지점 보기`);
    const auto = E.autoPerSec(s);
    setText(el.rate, auto > 0n ? `초당 ${fmtWon(auto)}` : "");
    const eggs = fmtWon(BigInt(totalEggs(this.d.wallet.view)), "");
    setText(el.eggs, eggs); el.eggBtn.setAttribute("aria-label", `황금알 ${eggs}개, 상점 열기`);
    el.missionDot.hidden = !this.claimable().length;
    this.updateCombo();
    const skill = (b: HTMLButtonElement, t: HTMLElement, name: string, open: boolean, on: number, ready: number) => {
      b.hidden = !open || !!s.group || !!s.battle;
      setClass(b, "on", on > now); setClass(b, "wait", on <= now && ready > now);
      setText(t, on > now ? (on === Infinity ? "누르기!" : fmtTime(on - now)) : ready > now ? shortTime(ready - now) : name);
      b.setAttribute("aria-label", name);
    };
    skill(el.rush, el.rushText, "주문폭주", E.rushOpen(s), s.rushUntil, s.rushReadyAt);
    skill(el.jack, el.jackText, "대박주문", E.jackpotOpen(s), s.jackpotArmed ? Infinity : 0, s.jackpotReadyAt);
    const left = E.ridesLeft(s, now);
    el.rideBtn.hidden = !E.rideOpen(s) || !!s.group || !!s.battle; setClass(el.rideBtn, "wait", !left); setText(el.rideText, left ? `배달 ${left}번` : "연습");
    el.rideBtn.setAttribute("aria-label", left ? `배달 나가기, 오늘 ${left}번 남음` : "배달 연습하기");
    el.vatBox.hidden = !!s.group;
    el.vats.forEach((b, i) => { b.hidden = i >= E.vatsOpen(s); const v = s.vats[i]!, q = E.quality(s, v, now); b.setAttribute("aria-label", `${i + 1}번 튀김기, ${v.wait > 0 ? "비어 있음" : `${MENUS.find((m) => m.id === v.menu)!.name} ${q === "crisp" ? "바삭해요, 지금 건져요" : q === "early" ? "거의 익음" : q === "late" ? "타기 직전" : "익는 중"}`}`); });
    el.chip.hidden = s.spatulaUntil <= now || !!s.group || !!s.battle;
    if (!el.chip.hidden) setText(el.chipText, `3배 ${fmtTime(s.spatulaUntil - now)}`);
    const fire = s.taps >= 6 && s.taps < 14 && !this.fired && !s.legacy; // 불 키우기는 건지기를 익힌 다음에 알려 준다
    setText(el.hint, fire ? "닭 사장님을 누르면 불이 세져요!" : s.tapScoop ? "노릇해지면 눌러요!" : "노릇해지면 위로 밀어요!");
    el.hint.hidden = (!fire && (s.taps - this.hintTaps >= 2 || s.taps > 12)) || !!s.group || !!s.battle; setClass(el.hint, "fire", fire);
    const hud = el.eggBtn.getBoundingClientRect(), st = el.stage.getBoundingClientRect(); if (st.height) this.clearTop = Math.max(0, Math.ceil(((hud.bottom + 4 - st.top) / st.height) * H));
    this.updateGroup(now);
    this.updateGoal();
    const key = this.keyOf();
    if (force || key !== this.listKey) { if (this.held && !s.group) this.stale = true; else { this.listKey = key; this.stale = false; this.buildList(); } } // 누르는 도중에 줄이 새로 만들어지면 그 누르기가 사라진다
    for (const row of this.rows) row.update(now);
    const buyable = (ts: E.BuyTarget[]) => ts.filter((t) => { if (!E.unlocked(s, t)) return false; const q = E.quote(s, t, 1); return q.count > 0 && q.cost <= s.money; }).length;
    const dot = (t: Tab, n: number) => { el.dots[t].hidden = !n; setText(el.dots[t], String(n)); };
    dot("menu", buyable([{ kind: "fryer" }, ...MENUS.map((m) => ({ kind: "menu", id: m.id }) as const)]));
    dot("family", buyable(STAFF.map((m) => ({ kind: "staff", id: m.id }) as const)));
    dot("research", E.researchOpen(s) && !s.researching && RESEARCH.some((x) => s.research[x.id] < RESEARCH_MAX) ? 1 : this.canMix() ? 1 : 0);
    dot("region", E.rivalReady(s) || E.regionReady(s) || E.canInherit(s) ? 1 : 0);
  }
  /** 새로 섞어 볼 만한지: 아직 못 찾은 양념의 재료가 모두 있을 때 */
  private canMix() { const s = this.s; return E.mixOpen(s) && SAUCES.some((x) => !s.sauces.includes(x.id) && x.mix.every((m) => s.pantry[m] > 0)); }
  /** 목록의 구성이 바뀌었는지 알아보는 열쇠. 숫자만 바뀌면 줄을 다시 만들지 않는다. */
  private keyOf() {
    const s = this.s;
    if (s.group) return "group" + s.group.wants.join() + E.groupChoices(s).join();
    if (this.tab === "menu") return "menu" + s.regions + MENUS.map((m) => +!!s.menus[m.id]).join("");
    if (this.tab === "family") return "family" + s.regions + +!!s.menus.yang + STAFF.map((m) => +!!s.staff[m.id]).join("");
    if (this.tab === "research") return "research" + +E.researchOpen(s) + +E.mixOpen(s) + (s.researching?.id ?? "") + s.sauces.length + s.sauce;
    if (this.tab === "region") return "region" + [s.regions, s.stories, s.rivals, s.cards.length, E.dexTotal(s), +!!s.battle].join("/");
    return "shop" + JSON.stringify(this.d.wallet.view.inventory) + s.equip.outfit + s.equip.sign;
  }
  private updateGoal() {
    const s = this.s, el = this.el;
    if (s.group || s.battle) {
      el.pick.hidden = true; el.goalText.hidden = false; el.amount.hidden = true; el.goalBarBox.hidden = true;
      setText(el.goalText, s.battle ? RIVALS[s.battle.index]!.trick : s.group!.kind === "memory" ? "순서를 외워 두었다가 차례대로 눌러요. 보상 2배!" : s.group!.kind === "speed" ? "빨리빨리! 시간이 짧아요. 보상 1.5배!" : "주문과 같은 메뉴를 차례대로 눌러요."); return;
    }
    el.amount.hidden = !(this.tab === "menu" || this.tab === "family");
    const pick = s.offer.length > 0;
    el.pick.hidden = !pick; el.goalText.hidden = el.goalBarBox.hidden = pick;
    if (pick) return;
    let text: string, p: number;
    const nextMenu = MENUS.find((m) => !s.menus[m.id] && m.region < s.regions), nextStaff = STAFF.find((m) => !s.staff[m.id] && m.region < s.regions && s.menus.yang > 0), next = E.nextRegion(s);
    const options = [nextMenu && { cost: E.menuCost(nextMenu.id, 0), text: `${nextMenu.name} 열기` }, nextStaff && { cost: E.staffCost(nextStaff.id, 0), text: `${nextStaff.name} 부르기` }].filter((x) => !!x).sort((a, b) => (a.cost < b.cost ? -1 : 1));
    const story = REGIONS[s.stories];
    if (options[0] && !(story && s.stories < s.regions && s.regionEarned * 2n > story.goal)) { text = `다음 목표\n${options[0].text}`; p = ratio(s.money, options[0].cost); }
    else if (s.stories < s.regions && story) { text = `${story.name} 이야기까지\n${fmtWon(story.goal > s.regionEarned ? story.goal - s.regionEarned : 0n)} 더 벌기`; p = ratio(s.regionEarned, story.goal); }
    else if (s.rivals < s.regions) { text = `${RIVALS[s.rivals]!.name}${hasBatchim(RIVALS[s.rivals]!.name) ? "이" : "가"} 기다려요\n지점에서 대결하기`; p = 1; }
    else if (next) { text = `다음 목표\n${next.name} 열기`; p = ratio(s.money, next.cost); }
    else { text = "모든 이야기를 마쳤어요.\n지점에서 가게를 물려줄 수 있어요."; p = 1; }
    setText(el.goalText, text); setWidth(el.goalBar, p);
  }
  private updateGroup(now: number) {
    const g = this.s.group, box = this.el.groupBox;
    box.hidden = !g;
    if (!g) { this.groupKey = ""; return; }
    const seen = g.wants.map((_, i) => E.orderVisible(this.s, i, now)), key = `${g.step}|${g.wants.join()}|${seen.map(Number).join("")}`, spec = B.group.kinds[g.kind];
    if (key !== this.groupKey) {
      if (!this.groupKey) this.d.root.querySelector(".toast")?.remove();
      this.groupKey = key;
      box.replaceChildren(h("header", {}, h("h3", { text: g.kind === "memory" ? (seen.every(Boolean) && g.missed < 2 ? "순서를 외워요!" : "무엇이었죠?") : g.kind === "speed" ? "빨리빨리 주문!" : "단체 주문!" }), h("div", { class: "crowd" }, icon("c_0", 1.4), icon("c_1", 1.4), icon("c_2", 1.4), icon("c_3", 1.4))),
        h("div", { class: `wants n${g.wants.length}` }, ...g.wants.map((w, i) => { const e = h("div", { class: `want ${i < g.step ? "done" : i === g.step ? "now" : ""}`, role: "img", label: `${seen[i] ? MENUS.find((m) => m.id === w)!.name : "가려진 주문"}${i < g.step ? " 완료" : i === g.step ? " 지금 차례" : ""}` }, i < g.step ? icon("check", 2) : seen[i] ? icon(`m_${w}`, g.wants.length > 5 ? 1.4 : 2) : h("b", { class: "jua", text: "?" })); return e; })),
        h("span", { class: "bar" }, h("i")));
    }
    setWidth(box.querySelector(".bar>i")!, Math.min(1, (g.endsAt - now) / spec.timeMs));
  }

  /* ---------- 목록 ---------- */
  private buildList() {
    const list = this.el.list;
    this.rows = [];
    list.classList.toggle("serves-on", !!this.s.group);
    if (this.s.group) {
      const box = h("div", { class: "serves" });
      for (const id of E.groupChoices(this.s)) {
        const b = h("button", { class: "serve" }, icon(`m_${id}`, E.groupChoices(this.s).length > 3 ? 3 : 4), MENUS.find((m) => m.id === id)!.name);
        b.addEventListener("pointerdown", (e) => { if (e.button === 0) this.serve(id, b); });
        b.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); this.serve(id, b); } });
        box.append(b);
      }
      const keyboard = document.activeElement === this.el.tap || !!document.activeElement?.closest(".list");
      list.replaceChildren(box);
      if (keyboard) (box.firstElementChild as HTMLElement).focus({ preventScroll: true });
      return;
    }
    const kids = this.tab === "menu" ? this.menuRows() : this.tab === "family" ? this.familyRows() : this.tab === "research" ? this.researchRows() : this.tab === "region" ? this.regionRows() : this.shopRows();
    const top = list.scrollTop;
    list.replaceChildren(...kids);
    list.scrollTop = top;
  }
  private serve(id: MenuId, b: HTMLElement) {
    this.d.sound.unlock();
    const r = E.serveGroup(this.s, id, Date.now());
    if (!r) return;
    if (r.correct) { this.d.sound.right(); this.sceneArt.burst(65, 130, 5); this.float(`+${fmtWon(r.won)}`, 0.5, 0.84); }
    else { this.d.sound.wrong(); navigator.vibrate?.(80); this.float("시간 -1.5초", 0.5, 0.8, true); b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 220); }
    if (r.events.length) this.handle(r.events); else this.updateGroup(Date.now());
  }
  /** 사기 버튼이 달린 줄. 누르고 있으면 이어서 산다. */
  private buyRow(t: E.BuyTarget, pic: HTMLElement, name: string, info: (lv: number) => string): HTMLElement {
    const lvText = h("small"), desc = h("p"), bar = h("i"), barBox = h("span", { class: "bar" }, bar), small = h("small"), cost = h("span"), btn = h("button", { class: "buy" }, small, cost);
    const el = h("article", { class: "row" }, h("div", { class: "pic" }, pic), h("div", { class: "txt" }, h("h3", {}, name, " ", lvText), desc, barBox), btn);
    const buy = () => {
      this.d.sound.unlock();
      const ev = E.buy(this.s, t, this.amount);
      if (!ev) { const q = E.quote(this.s, t, this.amount); if (q.count) this.toast(`${fmtWon(q.cost - this.s.money)} 더 필요해요.`, "coin"); return false; }
      if (!ev.length) this.d.sound.buy();
      this.handle(ev); this.refresh();
      return true;
    };
    let timer = 0;
    const stop = () => { clearTimeout(timer); timer = 0; };
    btn.addEventListener("pointerdown", (e) => { if (e.button) return; const again = (ms: number) => { timer = window.setTimeout(() => { held = true; if (btn.isConnected && buy()) again(90); else stop(); }, ms); }; again(420); });
    let held = false;
    for (const n of ["pointerup", "pointercancel", "pointerleave"] as const) btn.addEventListener(n, stop);
    btn.addEventListener("click", () => { if (held) { held = false; return; } buy(); });
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
    this.rows.push({ el, update: () => {
      const lv = E.levelOf(this.s, t), q = E.quote(this.s, t, this.amount), max = lv >= B.maxLevel, can = !max && q.cost <= this.s.money;
      setText(lvText, lv ? `Lv.${lv}` : ""); setText(desc, info(lv));
      const next = E.nextMilestone(lv), prev = [...B.milestones].reverse().find((m) => m <= lv) ?? 0;
      barBox.hidden = t.kind === "fryer" || !lv || next === null;
      if (next) setWidth(bar, (lv - prev) / (next - prev));
      setText(small, max ? "" : lv ? `+${q.count}레벨` : t.kind === "staff" ? "부르기" : "열기"); setText(cost, max ? "최고" : fmtWon(q.cost));
      setClass(btn, "done", max); setDisabled(btn, !can);
      btn.setAttribute("aria-label", max ? `${name} 최고 레벨` : `${name} ${small.textContent} ${fmtWon(q.cost)}`);
    } });
    return el;
  }
  private lockedRow(pic: Sprite, name: string, why: string) {
    return h("article", { class: "row locked" }, h("div", { class: "pic" }, icon(pic, pic.startsWith("s_") ? 1.6 : 2)), h("div", { class: "txt" }, h("h3", { text: name }), h("p", { text: why })), icon("lock", 2));
  }
  private menuRows() {
    const s = this.s, out: HTMLElement[] = [this.buyRow({ kind: "fryer" }, icon("pot", 2.4), "튀김기", (lv) => `한 번에 ${lv * FRY.pieces}조각\n바삭하면 ${fmtWon((E.batchValue(this.s, "fried", Date.now()) * BigInt(FRY.pay.crisp)) / 1000n)}`)];
    let lock = false;
    for (const m of MENUS) {
      const t = { kind: "menu", id: m.id } as const;
      if (E.unlocked(s, t)) out.push(this.buyRow(t, icon(`m_${m.id}`, 2.4), m.name, (lv) => {
        if (!lv) return `새 메뉴\n한 조각 ${fmtWon(m.piece)}`;
        const next = E.nextMilestone(lv); return `한 조각 ${fmtWon(E.menuPiece(m.id, lv))}\n${COOK[m.id] / 1000}초${next ? ` · Lv.${next}에 2배` : ""}`;
      }));
      else if (!lock) { lock = true; out.push(this.lockedRow(`m_${m.id}`, m.name, m.region >= s.regions ? `${REGIONS[m.region]!.name}을(를) 열면 나와요`.replace("을(를)", josa(REGIONS[m.region]!.name)) : "앞 메뉴를 먼저 열어요")); }
    }
    return out;
  }
  private familyRows() {
    const s = this.s, out: HTMLElement[] = [];
    let lock = false;
    for (const p of STAFF) {
      const t = { kind: "staff", id: p.id } as const;
      if (E.unlocked(s, t)) {
        const pic = h("button", { label: `${p.name}에게 말 걸기`, onclick: () => { if (this.s.staff[p.id]) this.say(p.id); } }, icon(`s_${p.id}`, p.id === "ato" ? 2 : 1.7));
        out.push(this.buyRow(t, pic, p.name, (lv) => {
          if (!lv) return `${p.role}\n손을 떼도 돈이 벌려요`;
          const all = STAFF.reduce((a, x) => a + E.staffRate(x.id, this.s.staff[x.id]), 0n), mine: Won = (E.autoPerSec(this.s) * E.staffRate(p.id, lv)) / all;
          const next = lv < STAFF_STORY_LEVEL ? `Lv.${STAFF_STORY_LEVEL}에 이야기` : lv < STAFF_PERK_LEVEL ? `Lv.${STAFF_PERK_LEVEL} ${p.perk}` : lv < STAFF_TRIPLE_LEVEL ? `Lv.${STAFF_TRIPLE_LEVEL}에 3배` : E.nextMilestone(lv) ? `Lv.${E.nextMilestone(lv)}에 2배` : "";
          return `초당 ${fmtWon(mine)}${next ? `\n${next}` : ""}`;
        }));
      } else if (!lock) { lock = true; out.push(this.lockedRow(`s_${p.id}`, p.name, !s.menus.yang ? "양념치킨을 열면 부를 수 있어요" : p.region >= s.regions ? `${REGIONS[p.region]!.name}을(를) 열면 와요`.replace("을(를)", josa(REGIONS[p.region]!.name)) : "앞 가족을 먼저 불러요")); }
    }
    return out;
  }
  private researchRows() {
    const s = this.s, top = this.sauceRows();
    if (!E.researchOpen(s)) return [...top, this.lockedRow("flask", "연구실", "간장매운맛을 열면 연구를 시작할 수 있어요")];
    return [...top, ...RESEARCH.map((r) => {
      const lvText = h("small"), desc = h("p"), bar = h("i"), barBox = h("span", { class: "bar" }, bar), a = h("small"), b = h("span"), btn = h("button", { class: "buy green" }, a, b);
      btn.addEventListener("click", () => {
        this.d.sound.unlock();
        if (this.s.researching?.id === r.id) return this.askNote();
        if (E.startResearch(this.s, r.id, Date.now())) { this.d.sound.buy(); this.refresh(true); }
        else if (this.s.researching) this.toast("한 번에 하나씩 연구해요.", "flask");
      });
      const el = h("article", { class: "row" }, h("div", { class: "pic" }, icon("flask", 2.4)), h("div", { class: "txt" }, h("h3", {}, r.name, " ", lvText), desc, barBox), btn);
      this.rows.push({ el, update: (now) => {
        const lv = this.s.research[r.id], q = this.s.researching, mine = q?.id === r.id, total = E.researchTime(this.s, r.id), max = lv >= RESEARCH_MAX;
        setText(lvText, `Lv.${lv}`); setText(desc, `${r.desc} +${pct(lv * r.per)}${max ? "" : `\n다음 단계 ${r.unit}`}`);
        barBox.hidden = !mine; if (mine) setWidth(bar, 1 - (q.endsAt - now) / total);
        setText(a, max ? "" : mine ? "남은 시간" : "연구 시작"); setText(b, max ? "최고" : mine ? shortTime(q.endsAt - now) : shortTime(total));
        setClass(btn, "done", max); setClass(btn, "green", !max && !q); setDisabled(btn, max || (!!q && !mine));
      } });
      return el;
    })];
  }
  private mixHooks(): MixHooks {
    return { sound: this.d.sound, changed: () => { this.save(); this.refresh(true); }, found: () => { this.sceneArt.cheer(performance.now(), 2500); } };
  }
  private sauceRows() {
    const s = this.s;
    if (!E.mixOpen(s)) return [this.lockedRow("n_garlic", "양념 만들기", "양념치킨을 열면 재료를 섞을 수 있어요")];
    const row = (pic: HTMLElement, name: string, text: string, btn: string, cls: string, run: () => void) => h("article", { class: "row" }, h("div", { class: "pic" }, pic), h("div", { class: "txt" }, h("h3", { text: name }), h("p", { text })), h("button", { class: `buy ${cls}`, text: btn, onclick: () => { this.d.sound.unlock(); run(); } }));
    const now = s.sauce && E.sauceOf(s.sauce);
    return [row(icon("n_chili", 2.4), "양념 만들기", "재료를 섞어 숨은 양념을 찾아요", "섞기", "", () => showMix(this.dialogs, s, this.mixHooks())),
      row(icon(now ? `u_${now.id}` : "book", now ? 2.2 : 2), `양념책 ${s.sauces.length}/${SAUCES.length}`, now ? `${now.name} 바르는 중\n${sauceText(now)}` : s.sauces.length ? "찾은 양념을 하나 골라 발라요" : "단서를 읽고 맞혀 봐요", "보기", "green", () => showSauceBook(this.dialogs, s, this.mixHooks()))];
  }

  /* ---------- 배달 ---------- */
  private askRide() {
    this.d.sound.unlock();
    const s = this.s, left = E.ridesLeft(s, Date.now()), i = s.regions - 1, road = ROADS[i]!, best = s.rideBest[i]!;
    this.dialogs.show({ title: road.name, class: "ride-d", body: [h("div", { class: "pics" }, icon("rider_0", 2.4), ...road.things.map((k) => icon(`o_${k}`, 1.7))),
      h("p", { class: "center", text: `${road.to}까지 30초!\n좌우로 밀어 피하고 동전과 재료를 모아요.` }), h("p", { class: "center tip", text: road.tip }),
      h("p", { class: "small center", text: (left ? `오늘 ${left}번 남았어요. 부딪히면 치킨이 식어 별이 줄어요.` : "오늘 배달은 다 했어요. 연습은 얼마든지 할 수 있지만 보상은 없어요.") + (best ? `\n최고 기록: 동전 ${best}개` : "") })],
      actions: [{ text: "나중에" }, { text: left ? "출발" : "연습하기", kind: "main", run: () => this.rideOut() }] });
  }
  private rideOut() {
    if (this.riding) return;
    const s = this.s, go = E.startRide(s, Date.now());
    if (!go) { this.toast("단체 주문을 마치고 나가요.", "scooter"); return; }
    this.save(); // 도중에 꺼도 나간 횟수는 되돌아오지 않는다
    const region = s.regions - 1;
    this.riding = openRide(this.d.root, this.sceneArt.atlas, region, { sound: this.d.sound, paid: go.paid, first: !s.rides, seed: Math.floor(Math.random() * 4294967295), hold: () => this.dialogs.open || !this.running, done: (r) => {
      this.riding = null;
      const { won, best } = E.finishRide(this.s, { region, ...r }, go.paid, Date.now()), left = E.ridesLeft(this.s, Date.now());
      this.save(); this.refresh(true); if (won) this.sceneArt.cheer(performance.now(), 2500);
      const got = [...new Set(r.got)].map((id) => h("span", { class: "gain" }, icon(`n_${id}`, 2), `${ingName(id)} ${r.got.filter((x) => x === id).length}`));
      this.dialogs.show({ title: r.quit ? "중간에 돌아왔어요" : go.paid ? "배달 완료!" : "연습 끝!", class: "ride-d", body: [h("div", { class: "pics stars3" }, ...(r.quit ? [icon("rider_0", 2.4)] : [1, 2, 3].map((n) => icon("star", 2.6, n <= r.stars ? "" : "off")))), ...(go.paid ? [h("p", { class: "big num", text: `+${fmtWon(won)}` })] : []),
        h("p", { class: "center", text: `동전 ${r.coins}개${best && r.coins ? " · 새 기록!" : ""}${go.paid ? "" : "\n연습이라 보상은 없어요."}` }), ...(go.paid && got.length ? [h("div", { class: "gains" }, ...got)] : [])],
        actions: [{ text: "가게로" }, { text: left ? `한 번 더 (${left}번)` : "연습하기", kind: "main", run: () => this.rideOut() }] });
      const late = this.later; this.later = []; this.handle(late); // 이야기 창은 배달 결과 다음 차례를 기다린다
    } });
  }
  private regionRows() {
    const s = this.s, out: HTMLElement[] = [], met = GUESTS.filter((g) => s.guests[g.id] > 0).length;
    const row = (pic: HTMLElement, name: string, text: string, btn: string, cls: string, run: () => void) => h("article", { class: "row" }, h("div", { class: "pic" }, pic), h("div", { class: "txt" }, h("h3", { text: name }), h("p", { text })), h("button", { class: `buy ${cls}`, text: btn, onclick: run }));
    if (E.rivalReady(s)) { const v = RIVALS[s.rivals]!; out.push(row(icon(`v_${v.id}`, 1.3), `${v.name}의 도전장`, `이겨야 다음으로 갈 수 있어요\n“${v.hello}”`, "대결", "red", () => this.askRival())); }
    if (E.canInherit(s)) out.push(h("article", { class: "row" }, h("div", { class: "pic" }, icon("s_grandson", 1.7)), h("div", { class: "txt" }, h("h3", { text: "손주에게 가게 물려주기" }), h("p", { text: "창녕부터 다시, 버는 돈은 3배로 키워요." })), h("button", { class: "buy green", onclick: () => this.showEnding() }, "물려주기")));
    out.push(row(icon("g_farmer", 1.5), "손님 도감", `${GUESTS.length}명 중 ${met}명\n버는 돈 +${(E.dexTotal(s) * F.dexPermille) / 10}%`, "보기", "green", () => showDex(this.dialogs, this.s, (ref) => this.claimed(ref))));
    if (s.cards.length) out.push(row(icon("scroll", 2.4), "내 비법", `${s.cards.length}개를 골랐어요`, "보기", "green", () => showMyCards(this.dialogs, this.s)));
    if (s.trophies) out.push(h("article", { class: "row slim" }, h("div", { class: "pic" }, icon("trophy", 2)), h("div", { class: "txt" }, h("p", { text: `트로피 ${s.trophies}개 · 버는 돈 +${(s.trophies * F.trophyPermille) / 10}%` }))));
    REGIONS.forEach((r, i) => {
      const open = i < s.regions, done = i < s.stories, desc = h("p"), bar = h("i"), barBox = h("span", { class: "bar" }, bar);
      const el = h("article", { class: `row ${open || i === s.regions ? "" : "locked"}` }, h("div", { class: "pic" }, icon(`r_${r.id}`, 1.9)), h("div", { class: "txt" }, h("h3", { text: r.name }), desc, barBox));
      if (open) {
        barBox.hidden = done;
        if (done) { setText(desc, `“${r.title}”`); el.append(h("button", { class: "buy done", text: "이야기", onclick: () => this.showStory(i, "growth", true) })); }
        else this.rows.push({ el, update: () => { setText(desc, `이야기까지 ${fmtWon(this.s.regionEarned)} / ${fmtWon(r.goal)}`); setWidth(bar, ratio(this.s.regionEarned, r.goal)); } });
      } else if (i === s.regions) {
        barBox.hidden = true;
        const cost = h("span", { text: fmtWon(r.cost) }), btn = h("button", { class: "buy" }, h("small", { text: "지점 열기" }), cost);
        btn.addEventListener("click", () => {
          this.d.sound.unlock();
          if (E.openRegion(this.s)) { this.d.sound.big(); this.save(); this.refresh(true); this.showStory(this.s.regions - 1, "arrival"); }
          else this.toast(this.s.stories < this.s.regions ? `${REGIONS[this.s.stories]!.name} 이야기를 먼저 마쳐요.` : this.s.rivals < this.s.regions ? `${RIVALS[this.s.rivals]!.name}${hasBatchim(RIVALS[this.s.rivals]!.name) ? "을" : "를"} 먼저 이겨야 해요.` : `${fmtWon(r.cost - this.s.money)} 더 필요해요.`, "map");
        });
        el.append(btn);
        this.rows.push({ el, update: () => { setDisabled(btn, !E.regionReady(this.s)); setText(desc, this.s.stories < this.s.regions ? `${REGIONS[this.s.stories]!.name} 이야기를 마치면 열 수 있어요` : this.s.rivals < this.s.regions ? `${RIVALS[this.s.rivals]!.name}에게 이기면 열 수 있어요` : `열면 버는 돈 전부 ${r.permille / 1000}배`); } });
      } else { barBox.hidden = true; setText(desc, "앞 지점을 먼저 열어요"); el.append(icon("lock", 2)); }
      out.push(el);
    });
    return out;
  }

  /* ---------- 상점 ---------- */
  private shopRows() {
    const inv = this.d.wallet.view.inventory, out: HTMLElement[] = [];
    const pic = (it: ShopItem) => (it.kind === "outfit" ? cropRooster(it.id) : icon(`i_${it.id}` as Sprite, it.kind === "sign" ? 1.9 : 2.3));
    const row = (it: ShopItem & { id: ItemId }) => {
      const qty = inv[it.id] ?? 0, slot = it.kind === "outfit" ? "outfit" : "sign", worn = it.kind !== "consumable" && this.s.equip[slot] === it.id;
      let btn: HTMLElement;
      if (it.kind === "consumable" && qty) btn = h("button", { class: "buy green", onclick: () => void this.useItem(it) }, h("small", { text: `${qty}개 있음` }), "쓰기");
      else if (it.kind !== "consumable" && qty) btn = h("button", { class: `buy ${worn ? "done" : "green"}`, "aria-pressed": String(worn), onclick: () => { this.s.equip[slot] = worn ? "" : it.id; this.d.sound.buy(); this.applyLook(); this.save(); this.refresh(true); } }, worn ? (slot === "outfit" ? "벗기" : "내리기") : slot === "outfit" ? "입기" : "달기");
      else if (it.eggs === null) btn = h("div", { class: "buy done" }, h("small", { text: it.how!.includes("행사") ? "매장 행사" : "매장 한정" }));
      else btn = h("button", { class: "buy", label: `${it.name} 황금알 ${it.eggs}개로 사기`, onclick: () => this.askBuy(it) }, h("span", { class: "eggcost" }, icon("egg", 1), ` ${it.eggs}`));
      return h("article", { class: "row" }, h("div", { class: "pic" }, pic(it)), h("div", { class: "txt" }, h("h3", { text: it.name }), h("p", { text: it.eggs === null && !qty ? it.how! : it.desc })), btn);
    };
    const all = ITEMS as readonly (ShopItem & { id: ItemId })[];
    out.push(h("h3", { class: "head", text: "아이템" }), ...all.filter((i) => i.kind === "consumable").map(row));
    out.push(h("h3", { class: "head", text: "닭 사장님 옷" }), ...all.filter((i) => i.kind === "outfit").map(row));
    out.push(h("h3", { class: "head", text: "간판" }), ...all.filter((i) => i.kind === "sign").map(row));
    if (this.d.demo) {
      out.push(h("h3", { class: "head", text: "매장 선물 미리 보기" }), h("article", { class: "row" }, h("div", { class: "pic" }, icon("gift", 2.4)), h("div", { class: "txt" }, h("h3", { text: "단골 선물 상자" }), h("p", { text: "매장 손님이 코드를 넣으면 이렇게 도착해요." })), h("button", { class: "buy green", text: "열어 보기", onclick: () => this.demoGift() })));
      out.push(h("h3", { class: "head", text: "출시 앱에서 팔 상품 (가안)" }), ...(PRODUCTS as readonly Product[]).filter((p) => !p.hidden).map((p) => h("article", { class: "row" }, h("div", { class: "pic" }, icon("egg", 2.6)), h("div", { class: "txt" }, h("h3", { text: p.name }), h("p", { text: p.id === "starter_pack" ? "황금알 100개와 황금 뒤집개 2개, 한 번만" : `황금알 ${p.grant.eggs!.toLocaleString("ko-KR")}개` })), h("div", { class: "buy done" }, `${p.krw.toLocaleString("ko-KR")}원`))));
      out.push(h("p", { class: "note", text: "체험판이라 결제는 되지 않아요." }));
    }
    out.push(h("p", { class: "note", text: "황금알과 아이템은 게임 안에서만 써요. 음식, 할인, 현금으로 바꿀 수 없어요." }));
    return out;
  }
  private askBuy(it: ShopItem) {
    this.d.sound.unlock();
    const have = totalEggs(this.d.wallet.view), short = it.eggs! - have;
    if (short > 0) { this.toast(`황금알 ${short}개가 더 필요해요.`, "egg"); return; }
    const key = crypto.randomUUID(); // 연결이 끊겨 다시 눌러도 같은 번호라 두 번 빠지지 않는다
    this.dialogs.show({ title: it.name, body: [h("p", { class: "center", text: it.desc }), h("p", { class: "center", text: `황금알 ${it.eggs}개를 써요. 사고 나면 ${have - it.eggs!}개가 남아요.` })], actions: [{ text: "그만두기" }, { text: "사기", kind: "main", run: async () => {
      const r = await this.d.wallet.buy(it.id, key);
      if (!r.ok) { this.toast(ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "egg"); return r.error !== "offline"; }
      this.d.sound.open();
      if (it.kind !== "consumable") { this.s.equip[it.kind] = it.id; this.applyLook(); this.save(); this.sceneArt.cheer(performance.now(), 2000); }
      this.toast(it.kind === "consumable" ? `${it.name}${josa(it.name)} 샀어요. '쓰기'를 누르면 바로 써요.` : `${it.name}${josa(it.name)} 샀어요!`, "egg");
      this.refresh(true); return true;
    } }] });
  }
  private async useItem(it: ShopItem) {
    this.d.sound.unlock();
    const why = E.canUseItem(this.s, it.id);
    if (why !== "ok") { this.toast({ no_auto: "가족을 먼저 불러야 쓸 수 있어요.", no_research: "연구를 시작한 뒤에 쓸 수 있어요.", group_busy: this.s.group ? "지금 단체 주문 중이에요." : "메뉴가 2개는 있어야 해요.", unknown: "아직 쓸 수 없어요." }[why], "lock"); return; }
    const r = await this.uses.use(it.id);
    if (!r.ok) this.toast(ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "egg");
    else if (it.id === "golden_spatula") { this.d.sound.big(); this.toast("30분 동안 직접 튀긴 돈이 3배예요.", "i_golden_spatula"); }
    else if (it.id === "time_fridge") this.d.sound.big();
    this.refresh(true);
  }
  private askNote() {
    const note = ITEMS.find((i) => i.id === "secret_note")!, qty = this.d.wallet.view.inventory.secret_note ?? 0;
    if (!qty) { this.askBuyNote(note); return; }
    this.dialogs.show({ title: "비법 노트", body: [h("p", { text: `지금 연구를 바로 끝낼까요? 노트가 ${qty}개 있어요.` })], actions: [{ text: "기다리기" }, { text: "바로 끝내기", kind: "main", run: () => this.useItem(note) }] });
  }
  private askBuyNote(note: ShopItem) { this.toast(`비법 노트(황금알 ${note.eggs}개)가 있으면 바로 끝낼 수 있어요.`, "i_secret_note"); }
  private applyLook() { this.el.sign.dataset["sign"] = this.s.equip.sign; }
  private demoGift() {
    const w = this.d.wallet; if (!(w instanceof LocalWallet)) return;
    this.d.sound.unlock();
    const first = !w.view.inventory.outfit_gyeseong;
    w.demoGrant({ eggs: 50, items: { golden_spatula: 1, ...(first ? { outfit_gyeseong: 1 } : {}) } }, "demo-gift:" + crypto.randomUUID());
    this.d.sound.big(); this.sceneArt.cheer(performance.now(), 3000);
    if (first) { this.s.equip.outfit = "outfit_gyeseong"; this.save(); }
    this.dialogs.show({ title: "단골 선물 상자가 왔어요", body: [h("div", { class: "pics" }, icon("rooster_gyeseong_happy", 2.4), icon("gift", 3)), h("p", { class: "center", text: `황금알 50개와 황금 뒤집개 1개${first ? ", 그리고 매장에서만 받는 계성면 본점 앞치마" : ""}` }), h("p", { class: "center", text: "나이스치킨을 찾아 주셔서 고마워요!" })], actions: [{ text: "고마워요", kind: "main" }] });
    this.refresh(true);
  }

  /* ---------- 할 일 ---------- */
  private claimed(ref: string) { return (this.d.storage.get("claimed") ?? "").split(",").includes(ref); }
  private markClaimed(ref: string) { const day = kstDay(Date.now()); this.d.storage.set("claimed", [...(this.d.storage.get("claimed") ?? "").split(",").filter((r) => r.startsWith("once:") || r.includes(day)), ref].filter(Boolean).join(",")); }
  private dailyRef = (id: DailyId) => `daily:${kstDay(Date.now())}:${id}` as const;
  private claimable() { return (Object.keys(DAILY_REWARDS) as DailyId[]).filter((id) => this.s.daily[id] >= B.daily[id] && !this.claimed(this.dailyRef(id))); }
  private showMissions() {
    this.d.sound.unlock();
    const day = kstDay(Date.now());
    const lines = (Object.keys(DAILY_REWARDS) as DailyId[]).map((id) => {
      const [name, pic] = DAILY_TEXT[id], now = E.dailyProgress(this.s, id), need = B.daily[id], done = now >= need;
      const btn = h("button", { class: `btn ${done && !this.claimed(this.dailyRef(id)) ? "main" : ""}`, text: this.claimed(this.dailyRef(id)) ? "받음" : `알 ${DAILY_REWARDS[id]}개` });
      setDisabled(btn, !done || this.claimed(this.dailyRef(id)));
      btn.addEventListener("click", async () => {
        const ref = this.dailyRef(id);
        if (kstDay(Date.now()) !== day) { this.dialogs.close(); this.toast("밤 12시가 지나 새 할 일이 시작됐어요.", "cal"); return; }
        if (!done || this.claimed(ref) || btn.dataset["busy"]) return;
        btn.dataset["busy"] = "1";
        const r = await this.d.wallet.claim(ref);
        delete btn.dataset["busy"];
        if (r.ok || r.error === "already_claimed") { this.markClaimed(ref); setText(btn, "받음"); setDisabled(btn, true); btn.classList.remove("main"); if (r.ok) this.d.sound.open(); this.refresh(true); }
        else this.toast(ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "egg");
      });
      const bar = h("i"); setWidth(bar, now / need);
      return h("div", { class: "line" }, h("span", {}, icon(pic, 2)), h("div", {}, h("h3", { text: name }), h("p", { class: "small", text: `${now.toLocaleString("ko-KR")} / ${need.toLocaleString("ko-KR")}` }), h("span", { class: "bar" }, bar)), btn);
    });
    this.dialogs.show({ title: "오늘의 할 일", body: [...lines, h("p", { class: "small", text: "매일 밤 12시(한국 시간)에 새로 시작해요." })], actions: [{ text: "닫기" }] });
  }

  /* ---------- 이야기 ---------- */
  /** 한 번만 받는 보상. 실제로 받은 개수를 돌려준다. */
  private async claimOnce(ref: string): Promise<number> {
    const r = await this.d.wallet.claim(ref);
    if (r.ok || r.error === "already_claimed") this.markClaimed(ref);
    if (r.ok) this.refresh(true);
    return r.ok ? r.eggs ?? 0 : 0;
  }
  /** 연결이 없을 때 마친 이야기의 황금알을 나중에 받는다. */
  private async claimStories() {
    const refs = REGIONS.slice(0, this.s.legacy ? REGIONS.length : this.s.stories).map((_, i) => `once:${storyReward(i)}`);
    if (this.s.legacy) refs.push("once:ending");
    REGIONS.forEach((_, i) => { if (E.dexComplete(this.s, i)) refs.push(`once:${dexReward(i)}`); });
    let eggs = 0; const from = new Set<string>();
    for (const ref of refs) if (!this.claimed(ref) && !this.dialogs.open) { const got = await this.claimOnce(ref); eggs += got; if (got) from.add(ref.includes("dex_") ? "도감" : "이야기"); }
    if (eggs) window.setTimeout(() => this.toast(`${[...from].join("·")} 보상으로 황금알 ${eggs}개를 받았어요.`, "egg"), from.has("도감") ? 2000 : 0); // 새 손님 소식을 먼저 읽게 한다
  }
  private showStory(i: number, part: "arrival" | "growth", again = false) {
    const r = REGIONS[i]!, ref = `once:${storyReward(i)}`, give = part === "growth" && !again;
    const egg = h("p", { class: "center" });
    if (give && !this.claimed(ref)) void this.claimOnce(ref).then((eggs) => { if (eggs) egg.append(icon("egg", 2), ` 황금알 ${eggs}개를 받았어요.`); else if (!this.claimed(ref)) egg.append("인터넷에 연결되면 황금알을 받아요."); });
    const next = REGIONS[i + 1];
    this.dialogs.show({ title: part === "growth" ? r.title : i ? `${r.name}에 문을 열었어요` : "나이스치킨 타이쿤", firm: !again,
      body: [h("div", { class: "pics" }, icon("granny", 2.6), icon(`r_${r.id}`, 3), icon("rooster_happy", 1.8)), h("p", { text: part === "growth" && again ? `${r.arrival}\n\n${r.growth}` : r[part] }), egg,
        ...(give ? [h("p", { class: "small", text: next ? `그런데 ${RIVALS[i]!.name}의 도전장이 왔어요. 이기면 ${next.name}에 지점을 낼 수 있어요.` : `마지막 상대 ${RIVALS[i]!.name}의 도전장이 왔어요.` })] : [])],
      actions: [{ text: part === "arrival" && !i ? "장사 시작" : "좋아요", kind: "main", run: () => { if (give) this.go("region"); } }] });
  }
  private showEnding(step = 0) {
    const e = ENDING[step]!, last = step === ENDING.length - 1;
    const pics = h("div", { class: "pics" }, icon("granny", 3), step >= 2 ? icon("grown", 3) : icon("s_grandson", 3), ...(last ? [icon("heart", 3)] : []));
    if (last) pics.replaceChildren(icon("granny", 3), icon("heart", 3), icon("grown", 3));
    this.dialogs.show({ title: e.who || "나이스치킨", firm: true, class: "ending-d", body: [pics, h("p", { class: "center", text: e.text }), ...(last ? [h("p", { class: "small center", text: "돈·메뉴·가족·지점·비법은 처음으로 돌아가고 버는 돈이 3배가 돼요. 황금알, 꾸미기, 연구, 도감, 양념, 트로피는 그대로 남아요." })] : [])],
      actions: last ? [{ text: "나중에" }, { text: "물려주기", kind: "main", run: () => {
        const n = E.handDown(this.s, Date.now()); if (!n) return;
        this.s = n; this.hintTaps = n.taps; this.save(); this.applyLook(); this.go("menu"); this.d.sound.big();
        void this.claimOnce("once:ending").then((eggs) => { if (eggs) this.toast(`황금알 ${eggs}개를 받았어요.`, "egg"); });
      } }] : [{ text: "그만 보기" }, { text: "다음", kind: "main", run: () => this.showEnding(step + 1) }] });
  }

  /* ---------- 설정 ---------- */
  private showSettings() {
    this.d.sound.unlock();
    const s = this.s, sound = h("button", { class: "btn", text: s.sound ? "켜짐" : "꺼짐", "aria-pressed": String(s.sound), onclick: () => { s.sound = !s.sound; this.d.sound.enabled = s.sound; this.d.sound.unlock(); this.d.sound.buy(); setText(sound, s.sound ? "켜짐" : "꺼짐"); sound.setAttribute("aria-pressed", String(s.sound)); this.save(); } });
    const music = h("button", { class: "btn", text: s.music ? "켜짐" : "꺼짐", "aria-pressed": String(s.music), onclick: () => { s.music = !s.music; this.d.sound.music = s.music; setText(music, s.music ? "켜짐" : "꺼짐"); music.setAttribute("aria-pressed", String(s.music)); this.save(); } });
    const easy = h("button", { class: "btn", text: s.tapScoop ? "켜짐" : "꺼짐", "aria-pressed": String(s.tapScoop), onclick: () => { s.tapScoop = !s.tapScoop; setText(easy, s.tapScoop ? "켜짐" : "꺼짐"); easy.setAttribute("aria-pressed", String(s.tapScoop)); this.save(); } });
    const body: HTMLElement[] = [h("div", { class: "line" }, h("div", {}, h("h3", { text: "효과음" })), sound), h("div", { class: "line" }, h("div", {}, h("h3", { text: "음악" })), music),
      h("div", { class: "line" }, h("div", {}, h("h3", { text: "눌러서 건지기" }), h("p", { class: "small", text: "위로 미는 것이 불편하면 켜 주세요." })), easy),
      h("p", { class: "small", text: `건진 횟수 ${s.taps.toLocaleString("ko-KR")}번 · 바삭 ${s.crisps.toLocaleString("ko-KR")}번 · 최고 콤보 ${s.bestCombo.toLocaleString("ko-KR")}\n만난 손님 ${s.served.toLocaleString("ko-KR")}명 · 잡은 황금닭 ${s.hensCaught.toLocaleString("ko-KR")}마리\n단체 주문 ${s.groupsDone.toLocaleString("ko-KR")}번 · 배달 ${s.rides.toLocaleString("ko-KR")}번 · 지금까지 번 돈 ${fmtWon(s.earnedAll)}` })];
    if (this.d.api) body.push(
      h("div", { class: "line" }, h("div", {}, h("h3", { text: "폰 바꾸기" }), h("p", { class: "small", text: "새 폰에 넣을 번호를 만들어요." })), h("button", { class: "btn", text: "번호 만들기", onclick: () => void this.makeCode() })),
      h("div", { class: "line" }, h("div", {}, h("h3", { text: "옛 폰에서 가져오기" })), h("button", { class: "btn", text: "번호 넣기", onclick: () => { this.dialogs.close(); this.enterCode(); } })),
      h("div", { class: "line" }, h("div", {}, h("h3", { text: "계정 지우기" })), h("button", { class: "btn danger", text: "지우기", onclick: () => { this.dialogs.close(); this.askDelete(); } })));
    if (this.d.demo) body.push(h("h3", { text: "체험판 도구" }), h("p", { class: "small", text: "뒤쪽 화면을 빨리 보기 위한 버튼이에요. 출시 앱에는 없어요." }),
      h("div", { class: "line" }, h("button", { class: "btn", text: "다음 지점으로", onclick: () => this.demoSkip() }), h("button", { class: "btn", text: "황금알 +300", onclick: () => { (this.d.wallet as LocalWallet).demoGrant({ eggs: 300 }, "demo:" + crypto.randomUUID()); this.d.sound.open(); this.refresh(true); } })),
      h("div", { class: "line" }, h("button", { class: "btn", text: "단체 주문 부르기", onclick: () => { this.dialogs.close(); this.demoGroup(); } }), h("button", { class: "btn", text: "황금닭 부르기", onclick: () => { this.dialogs.close(); this.s.actAt = Date.now(); this.s.henAt = this.s.playMs; } })),
      h("div", { class: "line" }, h("button", { class: "btn", text: "피버 채우기", onclick: () => { this.dialogs.close(); this.s.feverGauge = F.fever.full - 1; } }), h("button", { class: "btn", text: "라이벌 부르기", onclick: () => { this.dialogs.close(); if (this.s.rivals < REGIONS.length) { this.s.stories = Math.max(this.s.stories, this.s.regions); this.s.rivals = Math.min(this.s.rivals, this.s.regions - 1); this.askRival(); } } })),
      h("div", { class: "line" }, h("button", { class: "btn", text: "배달 다시 채우기", onclick: () => { this.dialogs.close(); this.s.staff.neighbor ||= 1; this.s.menus.yang ||= 1; this.s.ride = { day: "", used: 0 }; this.refresh(true); this.askRide(); } }), h("button", { class: "btn", text: "재료 받기", onclick: () => { this.dialogs.close(); this.s.menus.yang ||= 1; for (const x of INGREDIENTS) if (x.region < this.s.regions) E.addIngredient(this.s, x.id, 5); this.go("research"); showMix(this.dialogs, this.s, this.mixHooks()); } })));
    body.push(h("div", { class: "line" }, h("button", { class: "btn danger", text: "처음부터 다시 하기", onclick: () => { this.dialogs.close(); this.askReset(); } })));
    this.dialogs.show({ title: "설정", body, actions: [{ text: "닫기" }] });
  }
  /** 누를 때마다 세 가지 단체 주문을 차례로 보여 준다. */
  private demoGroup() {
    const s = this.s; s.menus.yang ||= 1; s.guest = null; s.feverUntil = 0;
    if (E.startGroup(s, Date.now(), (["normal", "memory", "speed"] as const)[this.demoKind++ % 3])) this.handle([{ type: "group_start" }]);
  }
  private demoSkip() {
    const s = this.s; this.dialogs.close();
    for (const m of MENUS) if (m.region < s.regions) s.menus[m.id] = Math.max(s.menus[m.id], 10);
    for (const m of STAFF) if (m.region < s.regions) s.staff[m.id] = Math.max(s.staff[m.id], 10);
    s.stories = s.regions; s.trophies += s.regions - s.rivals; s.rivals = s.regions;
    const n = E.nextRegion(s);
    if (n) { if (s.money < n.cost * 3n) s.money = n.cost * 3n; E.openRegion(s); this.d.sound.big(); }
    this.save(); this.refresh(true);
    if (n) this.showStory(s.regions - 1, "arrival"); else this.go("region");
  }
  private askReset() {
    this.dialogs.show({ title: "처음부터 할까요?", body: [h("p", { text: "돈, 메뉴, 가족, 지점, 연구, 도감, 양념, 트로피가 모두 사라지고 되돌릴 수 없어요." + (this.s.legacy ? ` 물려받아 ${3 ** Math.min(this.s.legacy, 30)}배가 된 수익도 1배로 돌아가요.` : "") + (this.s.spatulaUntil > Date.now() ? " 쓰고 있는 황금 뒤집개도 사라져요." : "") }), h("p", { class: "small", text: "황금알과 산 물건은 그대로 남아요." })], actions: [{ text: "그만두기", kind: "main" }, { text: "모두 지우기", kind: "danger", run: () => {
      const now = Date.now(), old = this.s; this.s = { ...newState(now, (now % 4294967295) >>> 0), sound: old.sound, music: old.music, tapScoop: old.tapScoop, ride: old.ride, equip: old.equip, applied: old.applied, credits: old.credits, daily: old.daily }; this.hintTaps = 0;
      this.save(); this.applyLook(); this.go("menu"); this.showStory(0, "arrival");
    } }] });
  }

  /* ---------- 서버 ---------- */
  private async push() { if (this.d.cloud && (await this.d.cloud.push(serialize(this.s))) === "conflict") this.askConflict(); }
  private async syncCheck() { if (this.d.cloud && (await this.d.cloud.check())) this.askConflict(); }
  private asking = false;
  private askConflict() {
    const c = this.d.cloud, other = c?.conflict; if (!c || !other || this.asking) return;
    this.asking = true;
    const load = this.d.parse(other.data);
    const show = (s: GameState) => `${REGIONS[s.regions - 1]!.name} · 지금까지 번 돈 ${fmtWon(s.earnedAll)}`;
    this.dialogs.show({ title: "어느 가게로 이어 갈까요?", firm: true, onClose: () => { this.asking = false; },
      body: [h("p", { text: "다른 폰에서 저장한 가게가 있어요. 고르지 않은 쪽은 이 게임에서 이어 할 수 없어요." }), h("p", { text: `이 폰: ${show(this.s)}` }), h("p", { text: load ? `다른 폰: ${show(load)}` : "다른 폰: 이 앱보다 새 버전의 저장이에요. 앱을 업데이트해 주세요." })],
      actions: [{ text: "이 폰으로", ...(load ? {} : { kind: "main" as const }), run: () => { c.resolve(); void this.push(); } }, ...(load ? [{ text: "다른 폰으로", kind: "main" as const, run: () => { c.resolve(); this.s = load; this.save(); this.applyLook(); this.refresh(true); } }] : [])] });
  }
  /** 다른 폰으로 옮긴 뒤의 옛 폰. 저장되지 않는 채로 계속 놀게 두지 않는다. */
  private lost = false;
  private showLost() {
    if (this.lost) return;
    this.lost = true; this.running = false; this.dialogs.clear();
    this.dialogs.show({ title: "이 폰의 가게는 옮겨졌어요", firm: true, onClose: () => { this.lost = false; }, body: [h("p", { text: "다른 폰에서 이 가게를 이어 하고 있어요. 다시 가져오려면 그 폰에서 번호를 만들어 넣어 주세요." })],
      actions: [{ text: "새로 시작", run: () => this.wipe() }, { text: "번호 넣기", kind: "main", run: () => this.enterCode(true) }] });
  }
  private wipe() {
    this.running = false; this.lost = true;
    for (const k of ["token", "account", "claimer", "cloud.rev", "cloud.tried", "wallet.cache", "claimed", "use.pending", "save.a", "save.b"]) this.d.storage.remove(k);
    location.reload();
  }
  private async makeCode() {
    await this.push();
    const r = await this.d.api!.call<{ code: string }>("POST", "/v1/me/transfer");
    this.dialogs.close();
    if (!r.ok) { this.toast(ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "lock"); return; }
    this.dialogs.show({ title: "새 폰에 넣을 번호", body: [h("p", { class: "big num", text: r.body.code }), h("p", { class: "small", text: "10분 안에 새 폰의 설정에서 넣어 주세요. 옮기고 나면 이 폰의 가게는 멈춰요. 번호를 남에게 알려 주지 마세요." })], actions: [{ text: "닫기" }] });
  }
  private enterCode(lost = false) {
    const input = h("input", { class: "field", maxlength: "12", autocomplete: "off", autocapitalize: "characters", label: "옮기기 번호", placeholder: "ABCDE-23456" });
    this.dialogs.show({ title: "옛 폰에서 가져오기", firm: lost, body: [h("p", { text: "옛 폰에서 만든 번호를 넣어요." }), input, h("p", { class: "small", text: "지금 이 폰의 가게와 황금알 대신 옛 폰의 것으로 바뀌어요." })], actions: [{ text: "그만두기", run: () => { if (lost) this.showLost(); } }, { text: "가져오기", kind: "main", run: async () => {
      const r = await this.d.api!.claimTransfer(input.value);
      if (!r.ok) { this.toast(r.error === "code_invalid" ? "번호가 틀렸거나 10분이 지났어요." : ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "lock"); return false; }
      this.d.storage.set("cloud.rev", "0"); this.d.storage.remove("cloud.tried"); this.d.storage.remove("claimed"); this.d.storage.remove("use.pending");
      await this.d.wallet.refresh(); await this.syncCheck(); this.refresh(true); this.resume(); return true;
    } }] });
  }
  private askDelete() {
    this.dialogs.show({ title: "계정을 지울까요?", body: [h("p", { text: "서버에 있는 저장, 황금알, 산 물건이 모두 사라지고 되돌릴 수 없어요." })], actions: [{ text: "그만두기", kind: "main" }, { text: "계정 지우기", kind: "danger", run: async () => {
      const r = await this.d.api!.call("DELETE", "/v1/me/account");
      if (!r.ok) { this.toast(ERRORS[r.error] ?? "잠시 뒤 다시 해 주세요.", "lock"); return false; }
      this.wipe(); return true;
    } }] });
  }
}

const ingName = (id: IngId) => INGREDIENTS.find((x) => x.id === id)!.name;
const nameOf = (id: GuestId) => GUESTS.find((g) => g.id === id)!.name;
const shortTime = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** 받침에 맞는 을/를 */
export function josa(word: string): "을" | "를" { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? "을" : "를"; }
function cropRooster(id: string) { const box = h("span", { class: "crop" }, icon(`rooster_${id.replace("outfit_", "")}_idle` as Sprite, 1.2)); return box; }
