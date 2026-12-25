import { ITEM_MAP, PRODUCT_MAP, addItems, checkBuy, isItemId, isProductId, kstDay, rewardEggs, spendSplit, type Grant, type Inventory, type ItemId, type WalletView } from "@nice/shared";
import type { Db, Sql } from "./db.ts";
import { ApiError } from "./errors.ts";
import type { VerifiedPurchase } from "./purchases.ts";

const ONCE = Object.values(PRODUCT_MAP).filter((p) => p.once).map((p) => p.id);
interface Wallet { paid: number; free: number; debt: number }

/** 지갑 줄을 잠근다. 같은 계정의 지갑 요청은 서버가 몇 대든 차례대로 처리된다. */
async function lock(sql: Sql, accountId: string): Promise<Wallet> {
  const w = (await sql.query<Wallet & Record<string, unknown>>("SELECT paid, free, debt FROM wallets WHERE account_id = $1 FOR UPDATE", [accountId]))[0];
  if (!w) throw new ApiError("unauthorized");
  return { paid: w.paid, free: w.free, debt: w.debt };
}
async function inventory(sql: Sql, accountId: string): Promise<Inventory> {
  const rows = await sql.query<{ item_id: string; qty: number }>("SELECT item_id, qty FROM inventory WHERE account_id = $1 AND qty > 0", [accountId]);
  return Object.fromEntries(rows.filter((r) => isItemId(r.item_id)).map((r) => [r.item_id, r.qty]));
}
export async function readWallet(sql: Sql, accountId: string): Promise<WalletView> {
  const w = (await sql.query<{ paid: number; free: number }>("SELECT paid, free FROM wallets WHERE account_id = $1", [accountId]))[0];
  if (!w) throw new ApiError("unauthorized");
  const bought = await sql.query<{ product_id: string }>("SELECT DISTINCT product_id FROM purchases WHERE account_id = $1 AND refunded_at IS NULL AND product_id = ANY($2)", [accountId, ONCE]);
  return { balance: { paid: w.paid, free: w.free }, inventory: await inventory(sql, accountId), bought: bought.map((r) => r.product_id) };
}
const findRef = async (sql: Sql, accountId: string, ref: string) =>
  (await sql.query<{ detail: Record<string, unknown> }>("SELECT detail FROM ledger WHERE account_id = $1 AND ref = $2", [accountId, ref]))[0] ?? null;

/** 장부에 한 줄 쓰고 잔액을 함께 바꾼다. 둘은 언제나 같은 거래 안에서 움직인다. */
async function post(sql: Sql, accountId: string, w: Wallet, ref: string, d: { paid: number; free: number }, detail: Record<string, unknown>): Promise<void> {
  let { paid, free } = d, debt = 0;
  if (paid + free > 0 && w.debt > 0) { // 환불로 생긴 빚부터 갚는다
    const fromFree = Math.min(free, w.debt), fromPaid = Math.min(paid, w.debt - fromFree);
    free -= fromFree; paid -= fromPaid; debt = -(fromFree + fromPaid);
  }
  await sql.query("UPDATE wallets SET paid = paid + $2, free = free + $3, debt = debt + $4 WHERE account_id = $1", [accountId, paid, free, debt]);
  await sql.query("INSERT INTO ledger(account_id, ref, paid_delta, free_delta, debt_delta, detail) VALUES ($1, $2, $3, $4, $5, $6)", [accountId, ref, paid, free, debt, JSON.stringify(detail)]);
}
async function giveItems(sql: Sql, accountId: string, grant: Grant): Promise<void> {
  const next = addItems(await inventory(sql, accountId), grant);
  for (const id of Object.keys(grant.items ?? {}) as ItemId[])
    await sql.query("INSERT INTO inventory(account_id, item_id, qty) VALUES ($1, $2, $3) ON CONFLICT (account_id, item_id) DO UPDATE SET qty = $3", [accountId, id, next[id]]);
}

/** 미션·이야기 보상. 금액은 서버의 목록에서만 정해지고 같은 보상은 한 번뿐이다. */
export const claimReward = (db: Db, accountId: string, reward: string, now: number) => db.tx(async (sql) => {
  const eggs = rewardEggs(reward, kstDay(now));
  if (eggs === null) throw new ApiError("unknown_reward");
  const w = await lock(sql, accountId);
  if (await findRef(sql, accountId, reward)) throw new ApiError("already_claimed", { wallet: await readWallet(sql, accountId) });
  await post(sql, accountId, w, reward, { paid: 0, free: eggs }, { kind: "reward" });
  return { eggs, wallet: await readWallet(sql, accountId) };
});

/** 황금알로 아이템 사기. key가 같으면 다시 보내도 한 번만 산다. */
export const buyItem = (db: Db, accountId: string, itemId: string, key: string) => db.tx(async (sql) => {
  const ref = `buy:${key}`, w = await lock(sql, accountId);
  const prior = await findRef(sql, accountId, ref);
  if (prior) {
    if (prior.detail["item"] !== itemId) throw new ApiError("bad_request");
    return { wallet: await readWallet(sql, accountId) };
  }
  const check = checkBuy(itemId, await inventory(sql, accountId));
  if (!check.ok) throw new ApiError(check.reason);
  const split = spendSplit(w, check.eggs);
  if (!split) throw new ApiError("not_enough_eggs");
  await post(sql, accountId, w, ref, { paid: -split.paid, free: -split.free }, { kind: "buy", item: itemId });
  await giveItems(sql, accountId, { items: { [itemId]: 1 } });
  return { wallet: await readWallet(sql, accountId) };
});

/** 소모품 쓰기. 효과는 앱이 같은 key로 한 번만 적용한다. */
export const useItem = (db: Db, accountId: string, itemId: string, key: string) => db.tx(async (sql) => {
  if (!isItemId(itemId) || ITEM_MAP[itemId].kind !== "consumable") throw new ApiError("unknown_item");
  const ref = `use:${key}`, w = await lock(sql, accountId);
  const prior = await findRef(sql, accountId, ref);
  if (prior) {
    if (prior.detail["item"] !== itemId) throw new ApiError("bad_request");
    return { wallet: await readWallet(sql, accountId) };
  }
  const rows = await sql.query("UPDATE inventory SET qty = qty - 1 WHERE account_id = $1 AND item_id = $2 AND qty > 0 RETURNING qty", [accountId, itemId]);
  if (!rows.length) throw new ApiError("not_in_inventory");
  await post(sql, accountId, w, ref, { paid: 0, free: 0 }, { kind: "use", item: itemId });
  return { wallet: await readWallet(sql, accountId) };
});

/** 스토어가 확인해 준 구매를 지급한다. 매장 선물 코드로 받은 황금알은 무료로 적는다. */
export const fulfil = (db: Db, accountId: string, p: VerifiedPurchase) => db.tx(async (sql) => {
  if (!isProductId(p.productId)) throw new ApiError("unknown_product");
  const product = PRODUCT_MAP[p.productId], w = await lock(sql, accountId);
  const taken = await sql.query("INSERT INTO purchases(platform, order_id, account_id, product_id, promo) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING RETURNING order_id",
    [p.platform, p.orderId, accountId, p.productId, p.promo]);
  if (!taken.length) {
    const prior = (await sql.query<{ account_id: string | null }>("SELECT account_id FROM purchases WHERE platform = $1 AND order_id = $2", [p.platform, p.orderId]))[0];
    if (prior?.account_id !== accountId) throw new ApiError("purchase_used");
    return { granted: false, productId: p.productId, wallet: await readWallet(sql, accountId) };
  }
  // once 상품을 두 번 결제했더라도 돈을 받은 이상 지급한다. 상점은 지갑의 bought 목록을 보고 다시 팔지 않아야 한다.
  const eggs = product.grant.eggs ?? 0;
  await post(sql, accountId, w, `purchase:${p.platform}:${p.orderId}`, p.promo ? { paid: 0, free: eggs } : { paid: eggs, free: 0 }, { kind: "purchase", product: p.productId, promo: p.promo });
  await giveItems(sql, accountId, product.grant);
  return { granted: true, productId: p.productId, wallet: await readWallet(sql, accountId) };
});

/** 스토어 환불 알림. 남은 황금알에서 빼고, 이미 쓴 만큼은 빚으로 남긴다. 아이템은 남은 수량까지만 거둔다. */
export const refund = (db: Db, platform: string, orderId: string) => db.tx(async (sql) => {
  // 지급(fulfil)과 같은 순서(지갑 → 구매)로 잠가 교착을 피한다.
  const owner = (await sql.query<{ account_id: string | null }>("SELECT account_id FROM purchases WHERE platform = $1 AND order_id = $2", [platform, orderId]))[0]?.account_id;
  if (!owner) return false;
  const w = await lock(sql, owner);
  const p = (await sql.query<{ account_id: string | null; product_id: string; promo: boolean }>(
    "UPDATE purchases SET refunded_at = now() WHERE platform = $1 AND order_id = $2 AND refunded_at IS NULL RETURNING account_id, product_id, promo", [platform, orderId]))[0];
  if (!p?.account_id || !isProductId(p.product_id)) return false;
  const { grant } = PRODUCT_MAP[p.product_id], eggs = grant.eggs ?? 0;
  const paid = Math.min(p.promo ? 0 : w.paid, eggs), free = Math.min(w.free, eggs - paid), debt = eggs - paid - free;
  await sql.query("UPDATE wallets SET paid = paid - $2, free = free - $3, debt = debt + $4 WHERE account_id = $1", [p.account_id, paid, free, debt]);
  await sql.query("INSERT INTO ledger(account_id, ref, paid_delta, free_delta, debt_delta, detail) VALUES ($1, $2, $3, $4, $5, $6)",
    [p.account_id, `refund:${platform}:${orderId}`, -paid, -free, debt, JSON.stringify({ kind: "refund", product: p.product_id })]);
  for (const [id, qty] of Object.entries(grant.items ?? {}))
    await sql.query("UPDATE inventory SET qty = GREATEST(0, qty - $3) WHERE account_id = $1 AND item_id = $2", [p.account_id, id, qty]);
  return true;
});
