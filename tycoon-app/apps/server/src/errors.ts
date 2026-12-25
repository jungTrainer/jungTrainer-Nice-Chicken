import type { ApiErrorCode } from "@nice/shared";
const STATUS: Record<ApiErrorCode, 400 | 401 | 404 | 409 | 413 | 429 | 500 | 501 | 503> = {
  bad_request: 400, unknown_item: 400, unknown_reward: 400, unknown_product: 400, not_for_sale: 400, purchase_invalid: 400, code_invalid: 400,
  unauthorized: 401, not_found: 404,
  conflict: 409, already_owned: 409, not_enough_eggs: 409, not_in_inventory: 409, already_claimed: 409, purchase_used: 409, purchase_pending: 409,
  too_large: 413, rate_limited: 429, internal: 500, not_supported: 501, store_unavailable: 503,
};
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly extra: Record<string, unknown>;
  constructor(code: ApiErrorCode, extra: Record<string, unknown> = {}) {
    super(code);
    this.code = code;
    this.extra = extra;
  }
  get status() { return STATUS[this.code]; }
}
