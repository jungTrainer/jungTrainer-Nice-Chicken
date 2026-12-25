// 가상 손님으로 진행 속도를 잰다. 실제 손님의 플레이 시간이 아니라 밸런스 비교용 추정치다.
// CARD=카드id를 주면 그 비법 하나만(none이면 없이) 가진 채로 잰다.
// node tools/simulate.ts [초당 누르기=4] [최대 실제 시간=60일]
import { MENUS, REGIONS, STAFF } from "../apps/client/src/core/content.ts";
import * as E from "../apps/client/src/core/engine.ts";
import { RIVALS, type CardId } from "../apps/client/src/core/content-fun.ts";
import { fmtWon } from "../apps/client/src/core/money.ts";
import { newState } from "../apps/client/src/core/state.ts";

const tps = Number(process.argv[2] ?? 4), hours = Number(process.argv[3] ?? 60);
let now = Date.UTC(2026, 0, 1), s = newState(now, 7);
const t0 = now, log: string[] = [], seen = new Set<string>();
const mark = (k: string) => { if (seen.has(k)) return; seen.add(k); const m = s.playMs / 60000, w = (now - t0) / 3600000;
  log.push(`${k.padEnd(18)} 플레이 ${m < 60 ? m.toFixed(1) + "분" : (m / 60).toFixed(1) + "시간"} · 실제 ${w.toFixed(1)}시간 · 한번 ${fmtWon(E.tapValue(s, now))} · 초당 ${fmtWon(E.autoPerSec(s))} · 보유 ${fmtWon(s.money)}`); };
// 하루 3번(20분씩) 접속, 나머지는 쉬는 수익. 첫 접속은 40분.
const PREFER: CardId[] = ["quick_family", "strong_arm", "big_tip", "bargain", "sharp_eye", "hot_fever", "party_host", "night_shift", "famous", "scholar", "hen_friend", "long_combo"];
const only = process.env["CARD"];
const seenBy = { hen: 0, group: 0, battleTry: 0, battleLost: 0, fever: 0, star: 0 };
let skill = 11; const chance = (p: number) => { skill = (skill * 48271) % 2147483647; return skill / 2147483647 < p; }; // 황금 조각 6할, 황금닭 7할을 잡는다
let dodge = false, quiet = 0, longest = 0;
const step = 250; let session = 40 * 60_000, used = 0, tapAcc = 0;
while ((now - t0) / 3600000 < hours * 24 && !E.canInherit(s)) {
  now += step; used += step;
  for (const e of E.tick(s, step, now).events) {
    if (["group_start", "hen_come", "card_offer", "story_done", "battle_end", "guest_come"].includes(e.type)) { if (e.type !== "guest_come") quiet = 0; }
    if (e.type === "group_start") { mark("첫 단체 주문"); seenBy.group++; }
    if (e.type === "hen_come") { mark("첫 황금닭"); dodge = !chance(0.7); }
    if (e.type === "fever_start") { mark("첫 피버"); seenBy.fever++; }
    if (e.type === "battle_end" && !e.won) seenBy.battleLost++;
    if (e.type === "story_done") mark(`${REGIONS[e.region]!.name} 이야기`);
  }
  // 5초에 1번은 쉬어 콤보가 끊기지 않을 정도로 누른다
  tapAcc += (tps * step) / 1000; while (tapAcc >= 1) {
    tapAcc--;
    if (s.hen && !dodge) { if (E.hitHen(s, now)?.caught) seenBy.hen++; continue; }
    const hit = !!s.spark && !s.spark.burnt && now - s.spark.from > 500 && now - s.spark.from < 500 + step * 1.5 && chance(0.6);
    for (const e of E.tap(s, now, hit)?.events ?? []) {
      if (e.type === "fever_start") { mark("첫 피버"); seenBy.fever++; }
      if (e.type === "guest_done" && e.first && e.id) mark("손님 " + Object.values(s.guests).filter((n) => n > 0).length + "종");
      if (e.type === "battle_end") { quiet = 0; if (e.won) mark(`${RIVALS[e.index]!.name} 이김`); else seenBy.battleLost++; }
    }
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
    const nr = E.nextRegion(s), income = E.tapValue(s, now) * BigInt(Math.round(tps * 1.5)) + E.autoPerSec(s);
    if (!(nr && s.stories >= s.regions && nr.cost < s.money + income * 60n)) for (let k = 0; k < 30; k++) {
      const all: E.BuyTarget[] = [{ kind: "fryer" }, ...MENUS.map((m) => ({ kind: "menu", id: m.id }) as const), ...STAFF.map((m) => ({ kind: "staff", id: m.id }) as const)];
      let best: E.BuyTarget | null = null, score = -1; const base = E.tapValue(s, now) * BigInt(Math.round(tps * 1.5)) + E.autoPerSec(s);
      for (const t of all) { if (!E.unlocked(s, t)) continue; const { cost } = E.quote(s, t, 1); const c = structuredClone(s); c.money = cost; if (!E.buy(c, t, 1)) continue;
        const gain = E.tapValue(c, now) * BigInt(Math.round(tps * 1.5)) + E.autoPerSec(c) - base; const sc = Number(gain * 1_000_000n / cost); if (sc > score) { score = sc; best = t; } }
      if (!best || E.quote(s, best, 1).cost > s.money) break;
      for (const e of E.buy(s, best, 1)!) { if (e.type === "menu_open") mark(MENUS.find((m) => m.id === e.id)!.name); if (e.type === "staff_join") mark("가족 " + STAFF.find((m) => m.id === e.id)!.name); }
    }
  }
  if (used >= session && !s.battle) { used = 0; session = 20 * 60_000; now += 5 * 3_600_000; const o = E.offline(s, now); if (o) E.claimOffline(s, o, now); }
}
console.log(log.join("\n")); console.log(`끝: 플레이 ${(s.playMs / 3600000).toFixed(1)}시간, 실제 ${((now - t0) / 86400000).toFixed(1)}일, 도감 ${E.dexTotal(s)}/${72}별, 황금닭 ${seenBy.hen}, 단체 ${seenBy.group}, 피버 ${seenBy.fever}, 대결 ${seenBy.battleTry}번 중 ${seenBy.battleLost}번 짐, 큰 사건 없는 가장 긴 시간 ${(longest / 60000).toFixed(1)}분, 물려주기 가능 ${E.canInherit(s)}, 튀김기 ${s.fryer}, 메뉴 ${Object.values(s.menus)}, 가족 ${Object.values(s.staff)}`);
