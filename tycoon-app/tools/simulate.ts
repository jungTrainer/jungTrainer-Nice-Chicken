// 가상 손님으로 진행 속도를 잰다. 실제 손님의 플레이 시간이 아니라 밸런스 비교용 추정치다.
// node tools/simulate.ts [초당 누르기=4]
import { MENUS, REGIONS, STAFF } from "../apps/client/src/core/content.ts";
import * as E from "../apps/client/src/core/engine.ts";
import { fmtWon } from "../apps/client/src/core/money.ts";
import { newState } from "../apps/client/src/core/state.ts";

const tps = Number(process.argv[2] ?? 4), hours = Number(process.argv[3] ?? 60);
let now = Date.UTC(2026, 0, 1), s = newState(now, 7);
const t0 = now, log: string[] = [], seen = new Set<string>();
const mark = (k: string) => { if (seen.has(k)) return; seen.add(k); const m = s.playMs / 60000, w = (now - t0) / 3600000;
  log.push(`${k.padEnd(18)} 플레이 ${m < 60 ? m.toFixed(1) + "분" : (m / 60).toFixed(1) + "시간"} · 실제 ${w.toFixed(1)}시간 · 한번 ${fmtWon(E.tapValue(s, now))} · 초당 ${fmtWon(E.autoPerSec(s))} · 보유 ${fmtWon(s.money)}`); };
// 하루 3번(20분씩) 접속, 나머지는 쉬는 수익. 첫 접속은 40분.
const step = 250; let session = 40 * 60_000, used = 0, tapAcc = 0;
while ((now - t0) / 3600000 < hours * 24 / 1 && !E.canInherit(s)) {
  now += step; used += step;
  for (const e of E.tick(s, step, now).events) {
    if (e.type === "group_start") mark("첫 단체 주문");
    if (e.type === "story_done") mark(`${REGIONS[e.region]!.name} 이야기`);
  }
  // 5초에 1번은 쉬어 콤보가 끊기지 않을 정도로 누른다
  tapAcc += (tps * step) / 1000; while (tapAcc >= 1) { tapAcc--; E.tap(s, now); }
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
  if (used >= session) { used = 0; session = 20 * 60_000; now += 5 * 3_600_000; const o = E.offline(s, now); if (o) E.claimOffline(s, o, now); }
}
console.log(log.join("\n")); console.log(`끝: 플레이 ${(s.playMs / 3600000).toFixed(1)}시간, 실제 ${((now - t0) / 86400000).toFixed(1)}일, 물려주기 가능 ${E.canInherit(s)}, 튀김기 ${s.fryer}, 메뉴 ${Object.values(s.menus)}, 가족 ${Object.values(s.staff)}`);
