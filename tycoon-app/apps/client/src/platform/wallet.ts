// 황금알 지갑 창구. 체험판은 기기 안 지갑, 출시판은 서버 지갑을 쓰며 화면은 둘을 구분하지 않는다.
import { addItems, checkBuy, kstDay, rewardEggs, spendSplit, type ApiErrorCode, type Grant, type WalletView } from "@nice/shared";
import type { Api } from "./api.ts";
import type { StoragePort } from "./storage.ts";

export type WalletResult = { ok: true; eggs?: number } | { ok: false; error: ApiErrorCode | "offline" };
export interface WalletPort {
  readonly view: WalletView;
  refresh(): Promise<boolean>;
  claim(reward: string): Promise<WalletResult>;
  buy(itemId: string, key: string): Promise<WalletResult>;
  use(itemId: string, key: string): Promise<WalletResult>;
}
const empty = (): WalletView => ({ balance: { paid: 0, free: 0 }, inventory: {} });
export const totalEggs = (v: WalletView) => v.balance.paid + v.balance.free;

/** 체험판 지갑. 서버와 같은 규칙(@nice/shared)을 기기 안에서 돌린다. */
export class LocalWallet implements WalletPort {
  view: WalletView;
  private refs: string[];
  private readonly st: StoragePort;
  private readonly clock: () => number;
  constructor(st: StoragePort, clock: () => number = Date.now) {
    this.st = st; this.clock = clock;
    let raw: { view?: WalletView; refs?: string[] } = {};
    try { raw = JSON.parse(st.get("wallet") ?? "{}") ?? {}; } catch { /* 새로 시작 */ }
    this.view = raw.view?.balance && raw.view.inventory ? raw.view : empty();
    this.refs = Array.isArray(raw.refs) ? raw.refs : [];
  }
  private commit(ref: string) {
    this.refs.push(ref);
    if (this.refs.length > 1000) this.refs = this.refs.filter((r) => r.startsWith("once:")).concat(this.refs.filter((r) => !r.startsWith("once:")).slice(-500));
    this.st.set("wallet", JSON.stringify({ view: this.view, refs: this.refs }));
  }
  async refresh() { return true; }
  async claim(reward: string): Promise<WalletResult> {
    const eggs = rewardEggs(reward, kstDay(this.clock()));
    if (eggs === null) return { ok: false, error: "unknown_reward" };
    if (this.refs.includes(reward)) return { ok: false, error: "already_claimed" };
    this.view = { ...this.view, balance: { ...this.view.balance, free: this.view.balance.free + eggs } };
    this.commit(reward);
    return { ok: true, eggs };
  }
  async buy(itemId: string, key: string): Promise<WalletResult> {
    if (this.refs.includes("buy:" + key)) return { ok: true };
    const c = checkBuy(itemId, this.view.inventory);
    if (!c.ok) return { ok: false, error: c.reason };
    const s = spendSplit(this.view.balance, c.eggs);
    if (!s) return { ok: false, error: "not_enough_eggs" };
    const b = this.view.balance;
    this.view = { balance: { paid: b.paid - s.paid, free: b.free - s.free }, inventory: addItems(this.view.inventory, { items: { [itemId]: 1 } }) };
    this.commit("buy:" + key);
    return { ok: true };
  }
  async use(itemId: string, key: string): Promise<WalletResult> {
    if (this.refs.includes("use:" + key)) return { ok: true };
    const qty = this.view.inventory[itemId as never] ?? 0;
    if (qty < 1) return { ok: false, error: "not_in_inventory" };
    this.view = { ...this.view, inventory: { ...this.view.inventory, [itemId]: qty - 1 } };
    this.commit("use:" + key);
    return { ok: true };
  }
  /** 체험판 전용: 매장 선물 상자처럼 받는 장면을 보여 줄 때 쓴다. */
  demoGrant(grant: Grant, ref: string) {
    this.view = { balance: { ...this.view.balance, free: this.view.balance.free + (grant.eggs ?? 0) }, inventory: addItems(this.view.inventory, grant) };
    this.commit(ref);
  }
}

/** 출시판 지갑. 잔액은 서버가 정하고 앱은 마지막으로 받은 값을 보여 준다. */
export class RemoteWallet implements WalletPort {
  view: WalletView;
  private readonly api: Api;
  private readonly st: StoragePort;
  constructor(api: Api, st: StoragePort) {
    this.api = api; this.st = st;
    try { this.view = JSON.parse(st.get("wallet.cache") ?? "null") ?? empty(); } catch { this.view = empty(); }
  }
  private line: Promise<unknown> = Promise.resolve();
  /** 지갑 요청은 한 줄로 보낸다. 먼저 보낸 요청의 늦은 답이 새 잔액을 덮지 않게 한다. */
  private call(method: string, path: string, body?: unknown): Promise<WalletResult> {
    const run = this.line.then(() => this.send(method, path, body));
    this.line = run.catch(() => {});
    return run;
  }
  private async send(method: string, path: string, body?: unknown): Promise<WalletResult> {
    const r = await this.api.call<{ wallet?: WalletView; eggs?: number }>(method, path, body);
    const wallet = r.body?.wallet;
    if (wallet) { this.view = wallet; this.st.set("wallet.cache", JSON.stringify(wallet)); }
    if (!r.ok) return { ok: false, error: r.error };
    return r.body?.eggs === undefined ? { ok: true } : { ok: true, eggs: r.body.eggs };
  }
  async refresh() { return (await this.call("GET", "/v1/me/wallet")).ok; }
  claim(reward: string) { return this.call("POST", "/v1/me/rewards/claim", { reward }); }
  buy(itemId: string, key: string) { return this.call("POST", "/v1/me/shop/buy", { itemId, key }); }
  use(itemId: string, key: string) { return this.call("POST", "/v1/me/inventory/use", { itemId, key }); }
  /** 스토어 결제나 매장 선물 코드가 끝난 뒤 영수증을 서버에 보낸다. 지급이 확인되면 앱이 스토어에 소비 처리를 한다. */
  purchase(platform: string, productId: string, token: string) { return this.call("POST", "/v1/me/purchases", { platform, productId, token }); }
}

/**
 * 아이템 쓰기를 끝까지 한 번만 처리한다.
 * 보내기 전에 번호를 적어 두므로, 응답을 못 받거나 앱이 꺼져도 다음에 같은 번호로 이어서 마친다.
 */
export class UseQueue {
  private readonly st: StoragePort;
  private readonly wallet: WalletPort;
  private readonly apply: (itemId: string, key: string) => void;
  constructor(st: StoragePort, wallet: WalletPort, apply: (itemId: string, key: string) => void) { this.st = st; this.wallet = wallet; this.apply = apply; }
  get pending(): { itemId: string; key: string } | null { try { return JSON.parse(this.st.get("use.pending") ?? "null"); } catch { return null; } }
  private busy: Promise<WalletResult> | null = null;
  /** 끝나지 않은 쓰기가 있으면 새로 쓰지 않고 그것부터 마친다. 답을 기다리는 동안 또 눌러도 한 번이다. */
  use(itemId: string): Promise<WalletResult> {
    return this.once(async () => {
      const left = this.pending;
      if (left) { const r = await this.finish(left); if (left.itemId === itemId || this.pending) return r; }
      const next = { itemId, key: crypto.randomUUID() };
      this.st.set("use.pending", JSON.stringify(next));
      return this.finish(next);
    });
  }
  resume(): Promise<WalletResult> { return this.once(async () => { const p = this.pending; return p ? this.finish(p) : { ok: true }; }); }
  private once(run: () => Promise<WalletResult>) { return (this.busy ??= run().finally(() => { this.busy = null; })); }
  private async finish(p: { itemId: string; key: string }): Promise<WalletResult> {
    const r = await this.wallet.use(p.itemId, p.key);
    if (r.ok) this.apply(p.itemId, p.key);
    // 서버가 분명히 거절한 때만 지운다. 답이 불확실하면 남겨 두고 다음에 같은 번호로 다시 묻는다.
    if (r.ok || r.error === "not_in_inventory" || r.error === "unknown_item" || r.error === "bad_request") this.st.remove("use.pending");
    return r;
  }
}
