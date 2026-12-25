// 스토어 영수증 확인. 앱이 보낸 값은 믿지 않고 스토어 서버에 직접 묻는다.
import { createSign } from "node:crypto";
import { ApiError } from "./errors.ts";

export interface VerifiedPurchase { platform: string; orderId: string; productId: string; promo: boolean }
export interface PurchaseVerifier { verify(productId: string, token: string, accountId: string): Promise<VerifiedPurchase> }

export interface GoogleConfig { packageName: string; clientEmail: string; privateKey: string }
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * 구글플레이 일회성 상품 확인 (Android Publisher API purchases.products.get).
 * purchaseState 0 = 결제 완료, 2 = 대기. purchaseType 1 = 프로모션 코드(매장 선물 카드).
 */
export function googleVerifier(cfg: GoogleConfig, fetchFn: Fetch = fetch, clock: () => number = Date.now): PurchaseVerifier {
  let access: { token: string; until: number } | null = null;
  async function accessToken(): Promise<string> {
    if (access && clock() < access.until) return access.token;
    const iat = Math.floor(clock() / 1000), enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const body = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: cfg.clientEmail, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat, exp: iat + 3600 })}`;
    const sig = createSign("RSA-SHA256").update(body).sign(cfg.privateKey, "base64url");
    const res = await fetchFn("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${body}.${sig}` }),
    });
    if (!res.ok) throw new ApiError("store_unavailable");
    const j = (await res.json()) as { access_token: string; expires_in: number };
    access = { token: j.access_token, until: clock() + (j.expires_in - 60) * 1000 };
    return access.token;
  }
  return {
    async verify(productId, token, accountId) {
      const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(cfg.packageName)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}`;
      let res: Response;
      try {
        res = await fetchFn(url, { headers: { authorization: `Bearer ${await accessToken()}` }, signal: AbortSignal.timeout(10_000) });
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new ApiError("store_unavailable");
      }
      if (res.status === 400 || res.status === 404 || res.status === 410) throw new ApiError("purchase_invalid");
      if (!res.ok) throw new ApiError("store_unavailable");
      const p = (await res.json()) as { purchaseState?: number; purchaseType?: number; orderId?: string; obfuscatedExternalAccountId?: string };
      if (p.purchaseState === 2) throw new ApiError("purchase_pending");
      if (p.purchaseState !== 0) throw new ApiError("purchase_invalid");
      // 앱이 결제창을 열 때 계정 번호를 함께 넣는다. 다른 계정의 영수증이면 거절한다.
      if (p.obfuscatedExternalAccountId && p.obfuscatedExternalAccountId !== accountId) throw new ApiError("purchase_used");
      // 프로모션 코드는 주문 번호가 없을 수 있어 구매 토큰을 번호로 쓴다.
      return { platform: "google", orderId: p.orderId || `token:${token}`, productId, promo: p.purchaseType === 1 };
    },
  };
}

/** 개발용. "ok:<주문번호>" 또는 "promo:<주문번호>"만 통과한다. 운영에서는 켤 수 없다(config.ts). */
export const mockVerifier: PurchaseVerifier = {
  async verify(productId, token) {
    const m = /^(ok|promo):([\w-]{1,64})$/.exec(token);
    if (!m) throw new ApiError("purchase_invalid");
    return { platform: "mock", orderId: m[2]!, productId, promo: m[1] === "promo" };
  },
};
