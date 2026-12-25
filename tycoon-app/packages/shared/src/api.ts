// 앱과 서버가 주고받는 형태.
import type { Balance, Inventory } from "./ledger.ts";

export interface WalletView {
  balance: Balance;
  inventory: Inventory;
  /** 이미 산 '한 번만' 상품. 상점은 이 상품을 다시 팔지 않는다. */
  bought?: string[];
}
export interface SaveView {
  revision: number;
  data: string;
  updatedAt: number;
}
export type ApiErrorCode =
  | "unauthorized" | "bad_request" | "not_found" | "conflict" | "rate_limited" | "too_large"
  | "unknown_item" | "not_for_sale" | "already_owned" | "not_enough_eggs" | "not_in_inventory"
  | "unknown_reward" | "already_claimed" | "unknown_product" | "purchase_invalid" | "purchase_used"
  | "purchase_pending" | "store_unavailable" | "not_supported" | "code_invalid" | "internal";
export interface ApiErrorBody {
  error: ApiErrorCode;
  requestId?: string;
}
