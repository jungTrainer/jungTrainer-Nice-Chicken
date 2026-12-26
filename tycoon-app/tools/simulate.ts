// 가상 손님으로 진행 속도를 잰다. 실제 손님의 플레이 시간이 아니라 밸런스 비교용 추정치다.
// CARD=카드id를 주면 그 비법 하나만(none이면 없이) 가진 채로 잰다.
// node tools/simulate.ts [느긋|능숙] [최대 실제 일수=60]
import { MENUS, REGIONS, STAFF } from "../apps/client/src/core/content.ts";
import * as E from "../apps/client/src/core/engine.ts";
import { RIVALS, type CardId } from "../apps/client/src/core/content-fun.ts";
import { COOK, SAUCES, type Fx } from "../apps/client/src/core/content-play.ts";
import { fmtWon } from "../apps/client/src/core/money.ts";
import { newState } from "../apps/client/src/core/state.ts";

// gap: 한 번 건지고 다음 것을 볼 때까지, off: 노린 순간에서 빗나가는 정도(표준편차), miss: 한눈파는 비율, heat: 1초에 불을 키우는 누르기
const WHO = { 느긋: { gap: 1000, off: 380, miss: 0.12, heat: 0, spark: 0.4 }, 능숙: { gap: 450, off: 170, miss: 0.02, heat: 1.5, spark: 0.7 } };
const who = WHO[(process.argv[2] ?? "능숙") as keyof typeof WHO], hours = Number(process.argv[3] ?? 60);
let now = Date.UTC(2026, 0, 1), s = newState(now, 7);
const t0 = now, log: string[] = [], seen = new Set<string>();
const mark = (k: string) => { if (seen.has(k)) return; seen.add(k); const m = s.playMs / 60000, w = (now - t0) / 3600000;
  log.push(`${k.padEnd(18)} 플레이 ${m < 60 ? m.toFixed(1) + "분" : (m / 60).toFixed(1) + "시간"} · 실제 ${w.toFixed(1)}시간 · 한 번 ${fmtWon(E.batchValue(s, "fried", now))} · 초당 ${fmtWon(E.autoPerSec(s))} · 보유 ${fmtWon(s.money)}`); };
// 하루 3번(20분씩) 접속, 나머지는 쉬는 수익. 첫 접속은 40분.
const PREFER: CardId[] = ["quick_family", "strong_arm", "big_tip", "bargain", "sharp_eye", "hot_fever", "party_host", "night_shift", "famous", "scholar", "hen_friend", "long_combo"];
const only = process.env["CARD"];
const LIKE: Fx[] = ["auto", "hand", "window", "cook"];
const got = { crisp: 0, early: 0, late: 0 }; let busyUntil = 0, aim: number[] = [], heatAcc = 0;
const norm = () => { let n = 0; for (let k = 0; k < 6; k++) { skill = (skill * 48271) % 2147483647; n += skill / 2147483647; } return (n - 3) / 0.707; };
const income = () => E.batchValue(s, "fried", now) + E.autoPerSec(s);
const seenBy = { ride: 0, burnt: 0, hen: 0, group: 0, battleTry: 0, battleLost: 0, fever: 0, star: 0 };
let skill = 11; const chance = (p: number) => { skill = (skill * 48271) % 2147483647; return skill / 2147483647 < p; }; // 황금 조각 6할, 황금닭 7할을 잡는다
let dodge = false, quiet = 0, longest = 0;
const step = 50; let session = 40 * 60_000, used = 0, sparkSeen = 0;
while ((now - t0) / 3600000 < hours * 24 && !E.canInherit(s)) {
  now += step; used += step;
  for (const e of E.tick(s, step, now).events) {
    if (["group_start", "hen_come", "card_offer", "story_done", "battle_end", "guest_come"].includes(e.type)) { if (e.type !== "guest_come") quiet = 0; }
    if (e.type === "drop") aim[e.vat] = 1.02 + (norm() * who.off) / COOK[s.vats[e.vat]!.menu] + (chance(who.miss) ? 0.7 : 0);
    if (e.type === "burnt") seenBy.burnt++;
    if (e.type === "group_start") { mark("첫 단체 주문"); seenBy.group++; }
    if (e.type === "hen_come") { mark("첫 황금닭"); dodge = !chance(0.7); }
    if (e.type === "fever_start") { mark("첫 피버"); seenBy.fever++; }
    if (e.type === "battle_end" && !e.won) seenBy.battleLost++;
    if (e.type === "story_done") mark(`${REGIONS[e.region]!.name} 이야기`);
  }
  const note = (list: readonly E.GameEvent[]) => { for (const e of list) {
    if (e.type === "fever_start") { mark("첫 피버"); seenBy.fever++; }
    if (e.type === "guest_done" && e.first && e.id) mark("손님 " + Object.values(s.guests).filter((n) => n > 0).length + "종");
    if (e.type === "battle_end") { quiet = 0; if (e.won) mark(`${RIVALS[e.index]!.name} 이김`); else seenBy.battleLost++; }
  } };
  heatAcc += (who.heat * step) / 1000;
  if (now >= busyUntil && !s.group) {
    if (s.hen && !dodge) { const h = E.hitHen(s, now); if (h) { busyUntil = now + 260; note(h.events); if (h.caught) seenBy.hen++; } }
    else if (s.spark && s.spark.from !== sparkSeen && now - s.spark.from >= 550) { sparkSeen = s.spark.from; if (chance(who.spark)) { note(E.tap(s, now, true)?.events ?? []); busyUntil = now + 300; } }
    else {
      const i = s.vats.map((v, k) => ({ v, k })).filter(({ v, k }) => k < E.vatsOpen(s) && !v.wait && v.p >= Math.min(aim[k] ?? 1, E.resting(s, now) ? 1 : 9)).sort((a, b) => b.v.p - a.v.p)[0]?.k;
      if (i !== undefined) { const r = E.scoop(s, i, now); if (r?.ok) { got[r.quality]++; note(r.events); mark("첫 건지기"); } busyUntil = now + who.gap * (0.7 + 0.6 * ((skill % 1000) / 1000)); }
      else if (heatAcc >= 1) { heatAcc = 0; E.tap(s, now); }
    }
  }
  if (s.playMs % 5000 < step) {
    if (E.mixOpen(s)) { const x = SAUCES.find((q) => !s.sauces.includes(q.id) && q.mix.every((m) => s.pantry[m] > 0)); if (x) { if (chance(0.5)) { E.mix(s, x.mix); mark("첫 양념"); mark(`양념 ${s.sauces.length}가지`); E.wearSauce(s, [...s.sauces].map((id) => E.sauceOf(id)).sort((a, b) => (LIKE.indexOf(a.fx) + 99) % 99 - (LIKE.indexOf(b.fx) + 99) % 99 || b.plus - a.plus)[0]!.id); } else for (const m of x.mix) s.pantry[m]--; } }
    if (E.rideOpen(s) && E.ridesLeft(s, now) && !s.group && !s.battle) { const d = E.startRide(s, now); if (d?.paid) { const extra = [0, 1, 2, 3, 4, 5].map(() => (["garlic", "chili", "honey", "soy"] as const)[skill % 4]!); E.finishRide(s, { region: s.regions - 1, coins: who.gap > 800 ? 40 : 36, stars: who.gap > 800 ? 1 : 3, got: extra }, true, now); seenBy.ride++; mark("첫 배달"); s.playMs += 34_000; now += 34_000; quiet = 0; } }
  }
  quiet += step; longest = Math.max(longest, quiet);
  if (only) { s.cards = only === "none" ? [] : [only as CardId]; s.offer = []; }
  else if (s.offer.length) { mark("첫 비법"); E.pickCard(s, PREFER.find((c) => s.offer.includes(c))!); }
  if (E.rivalReady(s) && !s.battle) { E.startBattle(s, now); seenBy.battleTry++; }
  if (s.group && s.playMs % 1000 < step) E.serveGroup(s, s.group.wants[s.group.step]!, now);
  E.startRush(s, now); E.armJackpot(s, now);
  if (!s.researching) for (const id of ["secret_sauce", "training", "crispy", "fresh_oil", "menu_board"] as const) if (E.startResearch(s, id, now)) break;
  if (s.playMs % 1000 < step) {
    if (E.openRegion(s)) mark(REGIONS[s.regions - 1]!.name + " 열림");
    // 한 단계 더 사서 늘어나는 수익 / 값이 가장 큰 것을 산다. 다음 지점 값이 곧 모이면 기다린다.
    const nr = E.nextRegion(s), per = income();
    if (!(nr && s.stories >= s.regions && nr.cost < s.money + per * 60n)) for (let k = 0; k < 30; k++) {
      const all: E.BuyTarget[] = [{ kind: "fryer" }, ...MENUS.map((m) => ({ kind: "menu", id: m.id }) as const), ...STAFF.map((m) => ({ kind: "staff", id: m.id }) as const)];
      let best: E.BuyTarget | null = null, score = -1; const base = income();
      for (const t of all) { if (!E.unlocked(s, t)) continue; const { cost } = E.quote(s, t, 1); const c = structuredClone(s); c.money = cost; if (!E.buy(c, t, 1)) continue;
        const gain = E.batchValue(c, "fried", now) + E.autoPerSec(c) - base; const sc = Number(gain * 1_000_000n / cost); if (sc > score) { score = sc; best = t; } }
      if (!best || E.quote(s, best, 1).cost > s.money) break;
      for (const e of E.buy(s, best, 1)!) { if (e.type === "menu_open") mark(MENUS.find((m) => m.id === e.id)!.name); if (e.type === "staff_join") mark("가족 " + STAFF.find((m) => m.id === e.id)!.name); }
    }
  }
  if (used >= session && !s.battle) { used = 0; session = 20 * 60_000; now += 5 * 3_600_000; const o = E.offline(s, now); if (o) E.claimOffline(s, o, now); }
}
console.log(log.join("\n")); console.log(`끝: 플레이 ${(s.playMs / 3600000).toFixed(1)}시간, 실제 ${((now - t0) / 86400000).toFixed(1)}일, 도감 ${E.dexTotal(s)}/${72}별, 황금닭 ${seenBy.hen}, 황금 조각 ${s.sparks}, 단체 ${seenBy.group}, 피버 ${seenBy.fever}, 대결 ${seenBy.battleTry}번 중 ${seenBy.battleLost}번 짐, 큰 사건 없는 가장 긴 시간 ${(longest / 60000).toFixed(1)}분, 물려주기 가능 ${E.canInherit(s)}, 배달 ${seenBy.ride}, 양념 ${s.sauces.length}/24, 바삭 ${got.crisp} 그냥 ${got.early} 늦음 ${got.late} 탐 ${seenBy.burnt}, 최고 콤보 ${s.bestCombo}, 튀김기 ${s.fryer}, 메뉴 ${Object.values(s.menus)}, 가족 ${Object.values(s.staff)}`);
