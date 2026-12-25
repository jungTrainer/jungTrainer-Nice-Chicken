// 황금알 지갑 규칙. 화면이나 데이터베이스를 모르는 순수 함수라서 앱(체험판)과 서버가 함께 쓴다.
import { DAILY_REWARDS, ITEM_MAP, ONCE_REWARDS, isItemId, type DailyId, type Grant, type ItemId, type OnceId } from "./catalog.ts";

export interface Balance {
  /** 결제로 산 황금알. 유효기간이 없고 환불 계산의 기준이 된다. */
  paid: number;
  /** 미션·선물로 받은 황금알. 쓸 때 먼저 빠진다. */
  free: number;
}
export type Inventory = Partial<Record<ItemId, number>>;

export type RewardRef = `daily:${string}:${DailyId}` | `once:${OnceId}`;

/** 보상 참조를 황금알 개수로 바꾼다. 모르는 참조나 오늘이 아닌 날짜는 null. */
export function rewardEggs(ref: string, today: string): number | null {
  const [kind, a, b] = ref.split(":");
  if (kind === "daily" && a === today && b && Object.hasOwn(DAILY_REWARDS, b) && ref === `daily:${a}:${b}`) return DAILY_REWARDS[b as DailyId];
  if (kind === "once" && a && Object.hasOwn(ONCE_REWARDS, a) && ref === `once:${a}`) return ONCE_REWARDS[a as OnceId];
  return null;
}

/** 무료 황금알부터 쓴다. 부족하면 null. */
export function spendSplit(balance: Balance, cost: number): Balance | null {
  if (!Number.isSafeInteger(cost) || cost < 0 || balance.free + balance.paid < cost) return null;
  const free = Math.min(balance.free, cost);
  return { free, paid: cost - free };
}

export type BuyCheck = { ok: true; eggs: number } | { ok: false; reason: "unknown_item" | "not_for_sale" | "already_owned" };

export function checkBuy(itemId: string, inventory: Inventory): BuyCheck {
  if (!isItemId(itemId)) return { ok: false, reason: "unknown_item" };
  const item = ITEM_MAP[itemId];
  if (item.eggs === null) return { ok: false, reason: "not_for_sale" };
  if (item.kind !== "consumable" && (inventory[itemId] ?? 0) > 0) return { ok: false, reason: "already_owned" };
  return { ok: true, eggs: item.eggs };
}

export function addItems(inventory: Inventory, grant: Grant): Inventory {
  const next = { ...inventory };
  for (const [id, qty] of Object.entries(grant.items ?? {}) as [ItemId, number][])
    next[id] = ITEM_MAP[id].kind === "consumable" ? (next[id] ?? 0) + qty : 1;
  return next;
}
