import { describe, expect, it } from "vitest";
import { BALANCE as B, MENUS, REGIONS, STAFF } from "../src/core/content.ts";
import { CARDS, FUN as F, GUESTS, RIVALS } from "../src/core/content-fun.ts";
import * as E from "../src/core/engine.ts";
import { fmtWon, geometric, ratio } from "../src/core/money.ts";
import { deserialize, newState, serialize, type GameState } from "../src/core/state.ts";

const T0 = Date.UTC(2026, 0, 1);
const fresh = () => newState(T0, 1);
const rich = (f: (s: GameState) => void = () => {}) => { const s = fresh(); s.money = 10n ** 30n; f(s); return s; };

describe("돈", () => {
  it("큰 단위로 줄여 쓰되 올림하지 않는다", () => {
    expect(fmtWon(1_500n)).toBe("1,500원");
    expect(fmtWon(9_999n)).toBe("9,999원");
    expect(fmtWon(300_000n)).toBe("30만원");
    expect(fmtWon(129_999_999n)).toBe("1.29억원");
    expect(fmtWon(99_999_999n)).toBe("9,999만원");
    expect(fmtWon(10n ** 48n)).toBe("1극원");
    expect(fmtWon(0n)).toBe("0원");
    expect(fmtWon(10n ** 60n)).toMatch(/극원$/);
  });
  it("비율과 거듭제곱은 아주 큰 수에서도 안전하다", () => {
    expect(ratio(5n * 10n ** 40n, 10n ** 41n)).toBe(0.5);
    expect(ratio(1n, 0n)).toBe(1);
    expect(geometric(1000n, 1230, 2)).toBe(1512n);
  });
});

describe("누르기", () => {
  it("처음 한 번은 후라이드 한 조각 값이다", () => {
    const s = fresh();
    expect(E.tap(s, T0)?.won).toBe(1_500n);
    expect(s.money).toBe(1_500n);
  });
  it("콤보가 이어지면 배율이 오르고 멈추면 끊긴다", () => {
    const s = fresh();
    let last = 0n;
    for (let i = 0; i < 20; i++) { s.tapBudget = 5; last = E.tap(s, T0 + i * 200)!.won; }
    expect(last).toBe(1_800n);
    s.tapBudget = 5;
    expect(E.tap(s, T0 + 20 * 200 + B.comboWindowMs + 1)!.combo).toBe(1);
  });
  it("1초에 20번보다 빠른 자동 클릭은 받지 않는다", () => {
    const s = fresh();
    let ok = 0;
    for (let ms = 0; ms < 5000; ms += 10) { E.tick(s, 10, T0 + ms); if (E.tap(s, T0 + ms)) ok++; }
    expect(ok).toBeLessThanOrEqual(20 * 5 + 20);
    expect(ok).toBeGreaterThan(95);
  });
  it("대박 주문은 다음 한 번만 100배다", () => {
    const s = rich((x) => { x.regions = 2; });
    const base = E.tapValue(s, T0);
    expect(E.armJackpot(s, T0)).toBe(true);
    expect(E.tap(s, T0)!.won).toBe(base * 100n);
    expect(E.tap(s, T0 + 10)!.won).toBe(base);
    expect(E.armJackpot(s, T0 + 1000)).toBe(false);
    expect(E.armJackpot(s, T0 + B.jackpot.cooldownMs)).toBe(true);
  });
  it("주문 폭주는 화면 주사율과 상관없이 300번을 튀긴다", () => {
    for (const dt of [16, 33, 100, 250]) {
      const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
      E.startRush(s, T0);
      let n = 0;
      for (let ms = dt; ms <= 32_000; ms += dt) n += E.tick(s, dt, T0 + ms).rushTaps;
      expect(n, `dt ${dt}`).toBe(300);
    }
  });
});

describe("사기", () => {
  it("돈이 모자라면 아무것도 바뀌지 않는다", () => {
    const s = fresh();
    s.money = 299_999n;
    const before = serialize(s);
    expect(E.buy(s, { kind: "menu", id: "yang" })).toBeNull();
    expect(serialize(s)).toBe(before);
    s.money = 300_000n;
    expect(E.buy(s, { kind: "menu", id: "yang" })).toEqual([{ type: "menu_open", id: "yang" }]);
    expect(s.money).toBe(0n);
  });
  it("두 번째 메뉴는 정해 둔 30만원이다", () => expect(E.menuCost("yang", 0)).toBe(300_000n));
  it("앞 메뉴와 지점을 열어야 다음이 열린다", () => {
    const s = rich();
    expect(E.buy(s, { kind: "menu", id: "soy_hot" })).toBeNull();
    E.buy(s, { kind: "menu", id: "yang" }); E.buy(s, { kind: "menu", id: "soy_hot" });
    expect(E.buy(s, { kind: "menu", id: "boneless_feet" })).toBeNull();
    s.regions = 2;
    expect(E.buy(s, { kind: "menu", id: "boneless_feet" })).not.toBeNull();
  });
  it("여러 개 사기는 하나씩 산 것과 값이 같고, 최대 사기는 가진 돈을 넘지 않는다", () => {
    const a = rich(), b = rich();
    E.buy(a, { kind: "menu", id: "fried" }, 10);
    for (let i = 0; i < 10; i++) E.buy(b, { kind: "menu", id: "fried" }, 1);
    expect(a.money).toBe(b.money);
    const c = fresh(); c.money = 1_000_000n;
    const q = E.quote(c, { kind: "menu", id: "fried" }, 0);
    expect(q.cost <= c.money).toBe(true);
    expect(q.cost + E.menuCost("fried", 1 + q.count) > c.money).toBe(true);
  });
  it("최고 레벨에서는 더 살 수 없다", () => {
    const s = rich((x) => { x.menus.fried = B.maxLevel; });
    expect(E.quote(s, { kind: "menu", id: "fried" }, 0)).toEqual({ count: 0, cost: 0n });
    expect(E.buy(s, { kind: "menu", id: "fried" }, 10)).toBeNull();
  });
  it("모든 메뉴와 가족은 레벨이 오르면 수익이 반드시 늘어난다", () => {
    for (const m of MENUS) for (let l = 1; l < B.maxLevel; l++) expect(E.menuPiece(m.id, l + 1) > E.menuPiece(m.id, l)).toBe(true);
    for (const m of STAFF) for (let l = 0; l < B.maxLevel; l++) expect(E.staffRate(m.id, l + 1) > E.staffRate(m.id, l)).toBe(true);
  });
  it("가족은 10레벨에 이야기, 20레벨에 특기를 연다", () => {
    const s = rich((x) => { x.menus.yang = 1; });
    expect(E.buy(s, { kind: "staff", id: "neighbor" }, 1)).toContainEqual({ type: "staff_join", id: "neighbor" });
    expect(E.buy(s, { kind: "staff", id: "neighbor" }, 9)).toContainEqual({ type: "staff_story", id: "neighbor" });
    const before = E.tapValue(s, T0);
    const ev = E.buy(s, { kind: "staff", id: "neighbor" }, 10);
    expect(ev).toContainEqual({ type: "staff_perk", id: "neighbor" });
    expect(E.tapValue(s, T0) > (before * 13n) / 10n - 1n).toBe(true);
  });
});

describe("시간", () => {
  const staffed = () => rich((x) => { x.menus.yang = 1; x.staff.neighbor = 3; });
  it("자동 수익은 프레임을 어떻게 나눠도 같다", () => {
    const run = (dt: number) => { const s = staffed(); const m = s.money; for (let t = dt; t <= 60_000; t += dt) E.tick(s, dt, T0 + t); return s.money - m; };
    expect(run(10)).toBe(run(1000));
    expect(run(10)).toBe(E.autoPerSec(staffed()) * 60n);
  });
  it("오래 멈춘 화면을 한 번에 몰아 계산하지 않는다", () => {
    const s = staffed(), m = s.money;
    E.tick(s, 3_600_000, T0 + 3_600_000);
    expect(s.money - m).toBe(E.autoPerSec(staffed()));
  });
  it("쉬는 수익은 절반이고 8시간에서 멈춘다", () => {
    const s = staffed(), rate = E.autoPerSec(s);
    expect(E.offline(s, T0 + 30_000)).toBeNull();
    expect(E.offline(s, T0 + 3_600_000)!.won).toBe((rate * 3600n) / 2n);
    const long = E.offline(s, T0 + 100 * 3_600_000)!;
    expect(long.won).toBe((rate * 3600n * 8n) / 2n);
    expect(long.capped).toBe(true);
    const before = s.money;
    E.claimOffline(s, long, T0 + 100 * 3_600_000);
    expect(s.money).toBe(before + long.won);
    expect(E.offline(s, T0 + 100 * 3_600_000)).toBeNull();
  });
  it("시계를 되돌려도 쉬는 수익이 생기지 않는다", () => {
    const s = staffed();
    expect(E.offline(s, T0 - 86_400_000)).toBeNull();
    s.lastSeen = T0 + 999_999_999;
    expect(deserialize(serialize(s), T0)!.lastSeen).toBe(T0);
  });
  it("연구는 정해진 시간이 지나야 끝난다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    expect(E.startResearch(s, "crispy", T0)).toBe(true);
    expect(E.startResearch(s, "training", T0)).toBe(false);
    E.tick(s, 100, T0 + 119_999);
    expect(s.research.crispy).toBe(0);
    expect(E.tick(s, 100, T0 + 120_000).events).toContainEqual({ type: "research_done", id: "crispy" });
    expect(s.research.crispy).toBe(1);
  });
  it("한국 시간 0시에 하루 기록이 새로 시작된다", () => {
    const s = fresh();
    E.tick(s, 16, Date.UTC(2026, 0, 1, 14, 59)); E.tap(s, T0);
    expect(s.daily).toMatchObject({ day: "2026-01-01", taps: 1 });
    E.tick(s, 16, Date.UTC(2026, 0, 1, 15, 0));
    expect(s.daily).toMatchObject({ day: "2026-01-02", taps: 0 });
  });
});

describe("단체 주문", () => {
  const ready = () => rich((x) => { x.menus.yang = 1; });
  it("모두 맞히면 두 배 마무리 보상을 준다", () => {
    const s = ready();
    E.startGroup(s, T0, "normal");
    const unit = E.groupUnit(s, T0), before = s.money;
    let end: E.GameEvent[] = [];
    for (const w of [...s.group!.wants]) end = E.serveGroup(s, w, T0 + 100)!.events;
    expect(end[0]).toMatchObject({ type: "group_end", perfect: true, cleared: true });
    expect(s.money - before).toBe(unit * BigInt(5 * B.group.eachMult + 2 * B.group.clearMult));
    expect(s.daily.group).toBe(1);
    expect(s.groupAt).toBeGreaterThanOrEqual(s.playMs + B.group.minMs);
  });
  it("틀리면 시간이 줄고, 시간이 끝나면 마무리 보상이 없다", () => {
    const s = ready();
    E.startGroup(s, T0, "normal");
    const wrong = s.group!.wants[0] === "fried" ? "yang" : "fried";
    expect(E.serveGroup(s, wrong, T0 + 10)!.correct).toBe(false);
    expect(s.group!.endsAt).toBe(T0 + B.group.kinds.normal.timeMs - 1500);
    expect(E.tick(s, 16, T0 + B.group.kinds.normal.timeMs).events).toContainEqual({ type: "group_end", reward: 0n, perfect: false, cleared: false });
    expect(s.groupsDone).toBe(0);
  });
  it("메뉴가 하나뿐이면 오지 않고, 한 메뉴만 다섯 번 시키지 않는다", () => {
    expect(E.startGroup(fresh(), T0)).toBe(false);
    for (let seed = 1; seed < 400; seed++) { const s = newState(T0, seed); s.menus.yang = 1; E.startGroup(s, T0); expect(new Set(s.group!.wants).size).toBeGreaterThan(1); }
  });
});

describe("지점과 물려주기", () => {
  it("이야기를 마치고 라이벌을 이기고 돈이 있어야 다음 지점을 연다", () => {
    const s = rich();
    expect(E.openRegion(s)).toBe(false);
    s.regionEarned = REGIONS[0].goal;
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "story_done", region: 0 });
    expect(E.openRegion(s)).toBe(false); // 라이벌을 아직 못 이겼다
    s.rivals = 1;
    const before = E.pieceValue(s);
    expect(E.openRegion(s)).toBe(true);
    expect(E.pieceValue(s)).toBe(before * 4n);
    expect(s.regionEarned).toBe(0n);
    expect(E.openRegion(s)).toBe(false);
  });
  it("화성 이야기까지 마치면 물려주고, 2회차는 3배로 번다", () => {
    const s = rich((x) => { x.regions = 6; x.stories = 5; x.research.crispy = 4; x.equip.outfit = "outfit_hanbok"; });
    expect(E.handDown(s, T0)).toBeNull();
    s.stories = 6;
    expect(E.handDown(s, T0)).toBeNull();
    s.rivals = 6;
    const n = E.handDown(s, T0 + 5)!;
    expect(n).toMatchObject({ money: 0n, regions: 1, stories: 0, legacy: 1 });
    expect(n.research.crispy).toBe(4);
    expect(n.equip.outfit).toBe("outfit_hanbok");
    expect(E.pieceValue(n)).toBe(4_500n);
  });
});

describe("황금알 아이템", () => {
  it("같은 사용 번호는 한 번만 적용된다", () => {
    const s = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 5; });
    const first = E.applyItem(s, "time_fridge", "k1", T0);
    expect(first.won).toBe(E.autoPerSec(s) * 7200n);
    expect(E.applyItem(s, "time_fridge", "k1", T0).won).toBe(0n);
    expect(E.applyItem(deserialize(serialize(s), T0)!, "time_fridge", "k1", T0).won).toBe(0n);
  });
  it("황금 뒤집개는 겹쳐 쓰면 시간이 늘어난다", () => {
    const s = fresh();
    E.applyItem(s, "golden_spatula", "a", T0); E.applyItem(s, "golden_spatula", "b", T0);
    expect(s.spatulaUntil).toBe(T0 + 3_600_000);
    expect(E.tapValue(s, T0)).toBe(4_500n);
    expect(E.tapValue(s, T0 + 3_600_000)).toBe(1_500n);
  });
  it("서버 답을 기다리는 사이 쓸 곳이 없어져도 효과를 잃지 않는다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    E.applyItem(s, "secret_note", "n1", T0); // 연구가 먼저 끝나 버린 경우
    expect(s.credits.secret_note).toBe(1);
    E.startResearch(s, "crispy", T0 + 10);
    expect(E.tick(s, 16, T0 + 20).events).toContainEqual({ type: "research_done", id: "crispy" });
    expect(s.credits.secret_note).toBe(0);
    E.startGroup(s, T0 + 30);
    E.applyItem(s, "group_flyer", "g1", T0 + 40); // 단체 주문이 먼저 와 버린 경우
    const back = deserialize(serialize(s), T0 + 50)!;
    expect(back.credits.group_flyer).toBe(1);
    for (const w of [...s.group!.wants]) E.serveGroup(s, w, T0 + 60);
    expect(E.tick(s, 16, T0 + 100).events).toContainEqual({ type: "group_start" });
    expect(s.credits.group_flyer).toBe(0);
  });
  it("시계를 1년 앞으로 돌렸다 되돌려도 대기 시간이 정상으로 돌아온다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; x.regions = 2; }), far = T0 + 365 * 86_400_000;
    E.startRush(s, far); E.startResearch(s, "crispy", far); E.armJackpot(s, far); E.tap(s, far); s.lastSeen = far;
    E.clampTimers(s, T0);
    expect(s.rushReadyAt - T0).toBeLessThanOrEqual(B.rush.ms + B.rush.cooldownMs);
    expect(s.jackpotReadyAt - T0).toBeLessThanOrEqual(B.jackpot.cooldownMs);
    expect(s.researching!.endsAt - T0).toBe(120_000);
    expect(s.lastSeen).toBe(T0);
  });
  it("쓸 수 없는 때를 알려 준다", () => {
    const s = fresh();
    expect(E.canUseItem(s, "time_fridge")).toBe("no_auto");
    expect(E.canUseItem(s, "secret_note")).toBe("no_research");
    expect(E.canUseItem(s, "group_flyer")).toBe("group_busy");
    expect(E.canUseItem(s, "nope")).toBe("unknown");
  });
});

describe("저장", () => {
  it("저장하고 읽으면 같은 상태다", () => {
    const s = rich((x) => { x.menus.yang = 12; x.staff.ato = 3; x.researching = { id: "crispy", endsAt: T0 + 5000 }; });
    for (let i = 1; i < 200; i++) { E.tick(s, 50, T0 + i * 50); E.tap(s, T0 + i * 50); }
    s.combo = 0; s.group = null; s.guest = null; s.spark = null;
    expect(deserialize(serialize(s), T0 + 10_000_000)).toEqual(s);
  });
  it("깨졌거나 모르는 저장은 거절하고, 이상한 값은 되돌린다", () => {
    expect(deserialize("{", T0)).toBeNull();
    expect(deserialize("null", T0)).toBeNull();
    expect(deserialize('{"v":99}', T0)).toBeNull();
    const s = deserialize(JSON.stringify({ v: 1, money: "-5n", menus: { fried: -3, yang: 1e9 }, staff: null, regions: 99, taps: "x", researching: { id: "hack", endsAt: 1 }, equip: 3 }), T0)!;
    expect(s.money).toBe(0n);
    expect(s.menus).toMatchObject({ fried: 1, yang: B.maxLevel });
    expect(s.regions).toBe(REGIONS.length);
    expect(s.researching).toBeNull();
    expect(() => E.tick(s, 16, T0)).not.toThrow();
  });
});

/** 사람처럼 초당 tps번 누르며 ms 동안 지낸다. 황금 조각은 spark가 참일 때만 맞힌다. */
function play(s: GameState, from: number, ms: number, tps: number, o: { spark?: boolean; until?: () => boolean } = {}) {
  const seen: E.GameEvent[] = []; let now = from, wait = 0;
  for (; now < from + ms && !o.until?.(); ) {
    now += 20; seen.push(...E.tick(s, 20, now).events); wait += 20;
    if (tps && wait >= 1000 / tps) { wait = 0; const r = E.tap(s, now, !!o.spark && !!s.spark && now > s.spark.from + 350); if (r) seen.push(...r.events); }
  }
  return { seen, now };
}
const quiet = (s: GameState) => { s.sparkAt = s.henAt = s.groupAt = s.guestAt = Infinity; };

describe("손님과 도감", () => {
  it("첫 손님은 열 번 튀기면 팁을 주고 도감에 오르며, 버는 돈이 1% 늘어난다", () => {
    const s = fresh(), { seen } = play(s, T0, 6000, 5, { until: () => s.served > 0 });
    expect(seen).toContainEqual({ type: "guest_done", id: "farmer", won: 15_000n, byHand: true, first: true, star: false });
    expect(s.guests.farmer).toBe(1);
    expect(E.pieceValue(s)).toBe(1_515n);
  });
  it("손을 떼고 있으면 가족이 대신 팔지만 팁과 도감은 늘지 않는다", () => {
    const s = fresh(); s.menus.yang = 1; s.staff.neighbor = 1; s.groupAt = Infinity;
    play(s, T0, 60_000, 0);
    expect(s.served).toBeGreaterThan(2);
    expect(E.dexTotal(s)).toBe(0);
    const only = fresh(); play(only, T0, 60_000, 0); expect(only.served).toBe(0);
  });
  it("특별한 손님은 누르고 있을 때만 오고, 늦으면 돌아간다", () => {
    const idle = rich((x) => { x.menus.yang = 1; x.staff.neighbor = 1; x.regions = 6; x.groupAt = Infinity; });
    const a = play(idle, T0, 900_000, 0).seen.filter((e) => e.type === "guest_come") as { id: string }[];
    expect(a.length).toBeGreaterThan(30);
    expect(a.every((e) => GUESTS.find((g) => g.id === e.id)!.tier === "common")).toBe(true);
    const s = fresh(); quiet(s);
    s.guest = { id: "ibis", want: "fried", need: 22, got: 0, hand: 0, until: T0 + 20_000 };
    expect(E.tick(s, 16, T0 + 20_000).events).toContainEqual({ type: "guest_left", id: "ibis" });
    expect(s.guests.ibis).toBe(0);
  });
  it("별은 1·20·100번에 하나씩이고, 한 지점을 다 모은 것을 안다", () => {
    expect([0, 1, 19, 20, 99, 100, 5000].map(E.dexStars)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    const s = fresh();
    for (const g of GUESTS.filter((x) => x.region === 0)) { expect(E.dexComplete(s, 0)).toBe(false); s.guests[g.id] = 1; }
    expect(E.dexComplete(s, 0)).toBe(true); expect(E.dexComplete(s, 1)).toBe(false);
  });
  it("지점마다 손님이 넷이고 평범 둘·특별 하나·귀한 하나다", () => {
    REGIONS.forEach((_, i) => expect(GUESTS.filter((g) => g.region === i).map((g) => g.tier)).toEqual(["common", "common", "rare", "star"]));
  });
});

describe("황금 조각과 피버", () => {
  it("황금 조각은 제때 눌러야 20배이고, 놓쳐도 손해는 없다", () => {
    const s = fresh(); quiet(s); s.guests.farmer = 0;
    const base = E.tap(s, T0)!.won;
    expect(E.tap(s, T0 + 10, true)!.won).toBe(base); // 조각이 없으면 보통 누르기
    s.spark = { from: T0 + 20, until: T0 + 20 + F.spark.lifeMs, x: 0.5 };
    const r = E.tap(s, T0 + 500, true)!;
    expect(r).toMatchObject({ spark: true, won: base * 20n });
    expect(s.spark).toBeNull(); expect(s.sparks).toBe(1);
    s.spark = { from: T0 + 600, until: T0 + 700, x: 0.5 };
    expect(E.tap(s, T0 + 700, true)!.spark).toBe(false);
    s.spark = { from: T0 + 800, until: T0 + 2500, x: 0.5 }; // 막 튀어오른 순간에는 우연히 맞지 않는다
    expect(E.tap(s, T0 + 800 + F.spark.blindMs - 1, true)!.spark).toBe(false); expect(E.tap(s, T0 + 800 + F.spark.blindMs, true)!.spark).toBe(true);
  });
  it("150번 누르면 피버가 켜져 10초 동안 5배가 되고 꺼진다", () => {
    const s = fresh(); quiet(s);
    let now = T0, ev: E.GameEvent[] = [];
    for (let i = 0; i < 150; i++) { now += 100; E.tick(s, 100, now); ev = E.tap(s, now)!.events; }
    expect(ev).toContainEqual({ type: "fever_start" });
    s.combo = 0;
    expect(E.tap(s, now)!.won).toBe(7_500n);
    expect(E.tick(s, 16, now + F.fever.ms).events).toContainEqual({ type: "fever_end" });
    s.combo = 0;
    expect(E.tap(s, now + F.fever.ms)!.won).toBe(1_500n);
  });
});

describe("황금닭", () => {
  it("다섯 번 맞히면 큰 보상과 피버를 주고, 놓치면 다시 온다", () => {
    const s = fresh(); quiet(s); s.comboAt = T0; s.henAt = 0;
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "hen_come" });
    for (let i = 1; i < 5; i++) expect(E.hitHen(s, T0 + 100 * i)!.caught).toBe(false);
    const last = E.hitHen(s, T0 + 600)!;
    expect(last.caught).toBe(true); expect(last.events).toContainEqual({ type: "fever_start" });
    expect(last.won).toBeGreaterThan(60_000n); expect(s.hen).toBeNull(); expect(s.hensCaught).toBe(1);
    s.henAt = 0; s.comboAt = T0 + 1000; E.tick(s, 16, T0 + 1000);
    expect(E.tick(s, 16, T0 + 1000 + F.hen.lifeMs).events).toContainEqual({ type: "hen_gone" });
    expect(s.henAt).toBeGreaterThan(s.playMs);
  });
  it("자리를 비우면 오지 않고, 1초 20번 제한도 지킨다", () => {
    const s = fresh(); quiet(s); s.henAt = 0;
    expect(play(s, T0, 60_000, 0).seen.some((e) => e.type === "hen_come")).toBe(false);
    s.hen = { from: T0, until: T0 + 8000, hits: -1000 }; s.tapBudget = 3;
    expect([1, 2, 3, 4].map(() => !!E.hitHen(s, T0 + 1))).toEqual([true, true, true, false]);
  });
});

describe("비법 카드", () => {
  it("세 번째 메뉴를 열면 서로 다른 세 장이 나오고, 하나만 고를 수 있다", () => {
    const s = rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "card_offer" });
    const [a, b, c] = s.offer; expect(new Set([a, b, c]).size).toBe(3);
    const other = CARDS.find((x) => !s.offer.includes(x.id))!.id;
    expect(E.pickCard(s, other)).toBe(false);
    const back = deserialize(serialize(s), T0)!; expect(back.offer).toEqual(s.offer); // 껐다 켜도 같은 세 장
    expect(E.pickCard(s, a!)).toBe(true); expect(E.pickCard(s, b!)).toBe(false);
    expect(E.tick(s, 16, T0 + 32).events.some((e) => e.type === "card_offer")).toBe(false);
    s.regions = 2; E.tick(s, 16, T0 + 48); expect(s.offer).toHaveLength(3); expect(s.offer).not.toContain(a);
  });
  it("카드는 적힌 대로 힘을 낸다", () => {
    const mk = (...cards: GameState["cards"]) => rich((x) => { x.menus.yang = x.menus.soy_hot = 1; x.staff.neighbor = 3; x.cards = cards; quiet(x); });
    const K = F.card, big = (n: number) => BigInt(n), desc = (id: string) => CARDS.find((c) => c.id === id)!.desc;
    expect(E.tapValue(mk("strong_arm"), T0)).toBe(E.tapValue(mk(), T0) * big(K.tap));
    expect(E.autoPerSec(mk("quick_family")) * 10n).toBe(E.autoPerSec(mk()) * big(K.family * 10));
    expect(E.quote(mk("bargain"), { kind: "menu", id: "yang" }, 1).cost).toBe((E.quote(mk(), { kind: "menu", id: "yang" }, 1).cost * big(100 - K.menuOff)) / 100n);
    expect(E.offline(mk("night_shift"), T0 + 3_600_000)!.won * 10n).toBe(E.offline(mk(), T0 + 3_600_000)!.won * big(K.night * 10));
    const st = mk("scholar"); E.startResearch(st, "crispy", T0); expect(st.researching!.endsAt).toBe(T0 + 120_000 / K.research);
    expect(E.sparkMult(mk("sharp_eye"))).toBe(E.sparkMult(mk()) * big(K.spark));
    const fever = (s: GameState) => { E.addFever(s, F.fever.full, T0, []); return [s.feverUntil - T0, Number(E.feverMult(s, T0))]; };
    expect(fever(mk("hot_fever"))).toEqual([F.fever.ms * K.feverX, F.fever.mult * K.feverMult]); expect(fever(mk())).toEqual([F.fever.ms, F.fever.mult]);
    expect(E.comboPermille(mk("long_combo"), 150)).toBe(4000);
    const tip = (...c: GameState["cards"]) => { const s = mk(...c); s.guest = { id: "ibis", want: "fried", need: 22, got: 21, hand: 21, until: T0 + 9000 }; return (E.tap(s, T0)!.events.find((e) => e.type === "guest_done") as { won: bigint }).won; };
    expect(tip("big_tip")).toBe(tip() * big(K.tip)); expect(tip("famous")).toBe(tip() * big(K.specialTip));
    // 화면에 적힌 숫자와 실제 힘이 같다
    for (const [id, n] of [["strong_arm", `${K.tap}배`], ["quick_family", `${K.family}배`], ["night_shift", `${K.night}배`], ["scholar", `${K.research}배`], ["sharp_eye", `${K.spark}배`], ["party_host", `${K.group}배`], ["famous", `팁도 ${K.specialTip}배`], ["famous", `${K.special}배 자주`], ["big_tip", `${K.tip}배`], ["hen_friend", `보상 ${K.hen}배`], ["hen_friend", `${1 / K.henGap}배 자주`], ["hot_fever", `${K.feverX}배 길고 ${K.feverMult}배`], ["long_combo", `${K.comboTier[0]}콤보부터 ${K.comboTier[1] / 1000}배`], ["bargain", "절반"]] as const) expect(desc(id)).toContain(n);
  });
  it("연구를 다 마치면 연구 카드는 나오지 않는다", () => {
    for (let seed = 1; seed < 60; seed++) { const s = newState(T0, seed); s.menus.soy_hot = 1; for (const k of Object.keys(s.research)) s.research[k as "crispy"] = 10; E.tick(s, 16, T0); expect(s.offer).toHaveLength(3); expect(s.offer).not.toContain("scholar"); }
  });
});

describe("라이벌 대결", () => {
  const ready = (i = 0) => rich((x) => { x.stories = x.regions = i + 1; x.rivals = i; x.cards = CARDS.slice(0, i).map((c) => c.id); x.groupAt = Infinity; });
  it("이야기를 마쳐야 도전장이 온다", () => { const s = rich(); expect(E.rivalReady(s)).toBe(false); expect(E.startBattle(s, T0)).toBe(false); });
  it("초읽기 동안 누른 것은 세지 않고, 먼저 채우면 이긴다", () => {
    const s = ready(); E.startBattle(s, T0);
    E.tap(s, T0 + 1000); expect(s.battle!.points).toBe(0);
    const { seen } = play(s, T0, 40_000, 5, { spark: true, until: () => !s.battle });
    expect(seen.find((e) => e.type === "battle_end")).toMatchObject({ index: 0, won: true });
    expect(s).toMatchObject({ rivals: 1, trophies: 1, battle: null }); expect(E.rivalReady(s)).toBe(false);
  });
  it("가만히 있으면 지고, 질수록 쉬워지지만 끝없이 쉬워지지는 않는다", () => {
    const s = ready(), goals: number[] = [];
    for (let i = 0; i < 12; i++) { const t = T0 + i * 100_000; E.startBattle(s, t); goals.push(s.battle!.goal); expect(play(s, t, 40_000, 0, { until: () => !s.battle }).seen).toContainEqual({ type: "battle_end", index: 0, won: false, reward: 0n }); }
    expect(goals[1]!).toBeLessThan(goals[0]!); expect(goals.at(-1)).toBe(Math.round(RIVALS[0]!.goal * 1000 * F.battle.minEase)); expect(s.rivals).toBe(0);
  });
  it("여섯 상대 모두 1초에 네 번 누르고 황금 조각을 노리면 이길 수 있다", () => {
    RIVALS.forEach((_, i) => { const s = ready(i); let tries = 0; while (s.rivals === i && tries < 6) { tries++; const t = T0 + tries * 100_000; E.startBattle(s, t); play(s, t, 40_000, 4, { spark: true, until: () => !s.battle }); } expect(s.rivals, `상대 ${i}`).toBe(i + 1); expect(tries).toBeLessThanOrEqual(4); });
  });
  it("마구 두드리기만 해서는 뒤쪽 상대를 이길 수 없고, 탄 조각은 점수를 깎는다", () => {
    for (const i of [2, 3, 4, 5]) { const s = ready(i); E.startBattle(s, T0); play(s, T0, 40_000, 15, { until: () => !s.battle }); expect(s.rivals, `상대 ${i}`).toBe(i); }
    const s = ready(3); E.startBattle(s, T0); const t = T0 + 4000; s.battle!.points = 50_000;
    s.spark = { from: t, until: t + 1700, x: 0.5, burnt: true };
    const r = E.tap(s, t + 500, true)!; expect(r).toMatchObject({ burnt: true, spark: false }); expect(s.battle!.points).toBe(50_000 - F.battle.burntPoints * 1000); expect(s.spark).toBeNull();
  });
  it("대결 중에는 손님·단체 주문·황금닭이 끼어들지 않는다", () => {
    const s = ready(); s.menus.yang = 1; s.groupAt = s.henAt = 0; E.startBattle(s, T0);
    const { seen } = play(s, T0, 20_000, 2);
    expect(seen.some((e) => ["group_start", "guest_come", "hen_come"].includes(e.type))).toBe(false);
  });
  it("창을 여는 동안 시간이 멈추고, 앱을 끄면 진 것으로 치지 않는다", () => {
    const s = ready(); E.startBattle(s, T0); const end = s.battle!.endsAt;
    E.holdTimers(s, 5000); expect(s.battle!.endsAt).toBe(end + 5000);
    const back = deserialize(serialize(s), T0 + 9000)!; expect(back.battle).toBeNull(); expect(back.battleLosses).toBe(0); expect(E.rivalReady(back)).toBe(true);
  });
});

describe("세 가지 단체 주문", () => {
  const ready = () => rich((x) => { x.menus.yang = x.menus.soy_hot = 1; });
  it("순서 외우기는 3.5초 뒤 가려지고 보상이 두 배다", () => {
    const s = ready(); E.startGroup(s, T0, "memory");
    expect(E.orderVisible(s, 0, T0 + 3000)).toBe(true); expect(E.orderVisible(s, 0, T0 + 3600)).toBe(false);
    const n = ready(); E.startGroup(n, T0, "normal"); const unit = E.groupUnit(s, T0), m = s.money;
    for (const w of [...s.group!.wants]) E.serveGroup(s, w, T0 + 4000);
    expect(s.money - m).toBeGreaterThanOrEqual(unit * BigInt(2 * (5 * B.group.eachMult + 2 * B.group.clearMult)) - 10n);
  });
  it("피버나 귀한 손님이 있으면 끝난 뒤에 오고, 주문 중에는 콤보와 피버 시간이 멈춘다", () => {
    const s = ready(); s.cards = ["famous"]; s.offer = []; s.sparkAt = s.henAt = s.guestAt = Infinity; s.groupAt = 0; s.feverUntil = T0 + 1000;
    E.tick(s, 16, T0 + 500); expect(s.group).toBeNull(); E.tick(s, 16, T0 + 1000); expect(s.group).not.toBeNull();
    s.combo = 120; s.comboAt = T0 + 1000; for (let t = 1100; t <= 6000; t += 100) E.tick(s, 100, T0 + t);
    expect(s.combo).toBe(120);
    const g = ready(); g.groupAt = 0; g.sparkAt = g.henAt = Infinity; g.guest = { id: "ibis", want: "fried", need: 22, got: 0, hand: 0, until: T0 + 9000 };
    E.tick(g, 16, T0 + 16); expect(g.group).toBeNull();
  });
  it("빨리빨리는 아홉 개이고 15초다", () => { const s = ready(); E.startGroup(s, T0, "speed"); expect(s.group!.wants).toHaveLength(9); expect(s.group!.endsAt).toBe(T0 + 15_000); });
});

describe("옛 저장", () => {
  it("재미 요소가 없던 저장도 그대로 이어진다", () => {
    const old = JSON.parse(serialize(rich((x) => { x.regions = 3; x.stories = 2; x.menus.yang = 9; }))) as Record<string, unknown>;
    for (const k of ["feverGauge", "feverUntil", "guest", "guestAt", "guests", "spark", "sparkAt", "sparks", "hen", "henAt", "hensCaught", "cards", "offer", "rivals", "trophies", "battle", "battleLosses", "music", "served", "helpMs"]) delete old[k];
    const s = deserialize(JSON.stringify(old), T0)!;
    expect(s).toMatchObject({ regions: 3, rivals: 2, trophies: 2, cards: [], battle: null, music: true });
    expect(() => play(s, T0, 30_000, 5)).not.toThrow();
  });
  it("이상한 값이 들어와도 되돌린다", () => {
    const s = deserialize(JSON.stringify({ v: 1, guests: { farmer: -3, nope: 9 }, cards: ["strong_arm", "strong_arm", "hack"], offer: ["hack"], rivals: 99, trophies: -1, feverUntil: 1e18, feverGauge: 1e9 }), T0)!;
    expect(s.guests.farmer).toBe(0); expect(s.cards).toEqual(["strong_arm"]); expect(s.offer).toEqual([]); expect(s.rivals).toBeLessThanOrEqual(s.regions); expect(s.trophies).toBe(0);
    E.clampTimers(s, T0);
    expect(s.feverUntil).toBeLessThanOrEqual(T0 + 60_000); expect(s.feverGauge).toBeLessThanOrEqual(F.fever.full);
  });
});
