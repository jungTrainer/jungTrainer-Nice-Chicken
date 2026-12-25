import { describe, expect, it } from "vitest";
import { BALANCE as B, MENUS, REGIONS, STAFF } from "../src/core/content.ts";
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
    E.startGroup(s, T0);
    const unit = E.groupUnit(s, T0), before = s.money;
    let end: E.GameEvent | null = null;
    for (const w of [...s.group!.wants]) end = E.serveGroup(s, w, T0 + 100)!.end;
    expect(end).toMatchObject({ type: "group_end", perfect: true, cleared: true });
    expect(s.money - before).toBe(unit * BigInt(5 * B.group.eachMult + 2 * B.group.clearMult));
    expect(s.daily.group).toBe(1);
    expect(s.groupAt).toBeGreaterThanOrEqual(s.playMs + B.group.minMs);
  });
  it("틀리면 시간이 줄고, 시간이 끝나면 마무리 보상이 없다", () => {
    const s = ready();
    E.startGroup(s, T0);
    const wrong = s.group!.wants[0] === "fried" ? "yang" : "fried";
    expect(E.serveGroup(s, wrong, T0 + 10)!.correct).toBe(false);
    expect(s.group!.endsAt).toBe(T0 + B.group.timeMs - 1500);
    expect(E.tick(s, 16, T0 + B.group.timeMs).events).toContainEqual({ type: "group_end", reward: 0n, perfect: false, cleared: false });
    expect(s.groupsDone).toBe(0);
  });
  it("메뉴가 하나뿐이면 오지 않고, 한 메뉴만 다섯 번 시키지 않는다", () => {
    expect(E.startGroup(fresh(), T0)).toBe(false);
    for (let seed = 1; seed < 400; seed++) { const s = newState(T0, seed); s.menus.yang = 1; E.startGroup(s, T0); expect(new Set(s.group!.wants).size).toBeGreaterThan(1); }
  });
});

describe("지점과 물려주기", () => {
  it("이야기를 마치고 돈이 있어야 다음 지점을 연다", () => {
    const s = rich();
    expect(E.openRegion(s)).toBe(false);
    s.regionEarned = REGIONS[0].goal;
    expect(E.tick(s, 16, T0 + 16).events).toContainEqual({ type: "story_done", region: 0 });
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
    s.combo = 0; s.group = null;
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
