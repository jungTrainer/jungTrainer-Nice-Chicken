import type { ApiErrorCode } from "@nice/shared";
import type { StoragePort } from "./storage.ts";

export type ApiResult<T> = { ok: true; body: T } | { ok: false; error: ApiErrorCode | "offline"; body: T | null };
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** 서버 호출. 익명 계정 열쇠를 기기에 보관하고, 처음 쓸 때 계정을 만든다. */
export class Api {
  private readonly base: string;
  private readonly st: StoragePort;
  private readonly fetchFn: Fetch;
  private joining: Promise<boolean> | null = null;
  /** 다른 폰으로 옮겨 이 폰의 연결이 끊겼을 때 */
  onLost: (() => void) | null = null;
  constructor(base: string, st: StoragePort, fetchFn: Fetch = (u, i) => fetch(u, i)) { this.base = base.replace(/\/$/, ""); this.st = st; this.fetchFn = fetchFn; }
  private async raw<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    const token = this.st.get("token"), headers: Record<string, string> = {};
    if (token) headers["authorization"] = `Bearer ${token}`;
    const init: RequestInit = { method, headers, signal: AbortSignal.timeout(12_000) };
    if (body !== undefined) { headers["content-type"] = "application/json"; init.body = JSON.stringify(body); }
    try {
      const res = await this.fetchFn(this.base + path, init), json = (await res.json()) as T & { error?: ApiErrorCode };
      if (res.status === 401 && token && this.st.get("token") === token) this.onLost?.();
      return res.ok ? { ok: true, body: json } : { ok: false, error: json.error ?? "internal", body: json };
    } catch { return { ok: false, error: "offline", body: null }; }
  }
  private ensure(): Promise<boolean> {
    if (this.st.get("token")) return Promise.resolve(true);
    // 동시에 여러 번 불려도 계정은 하나만 만든다.
    return (this.joining ??= this.raw<{ token: string; accountId: string }>("POST", "/v1/accounts").then((r) => {
      this.joining = null;
      if (!r.ok) return false;
      this.st.set("account", r.body.accountId);
      return this.st.set("token", r.body.token);
    }));
  }
  async call<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
    if (!(await this.ensure())) return { ok: false, error: "offline", body: null };
    return this.raw<T>(method, path, body);
  }
  async claimTransfer(code: string): Promise<ApiResult<{ token: string; accountId: string }>> {
    // 답을 잃어버려도 같은 번호를 다시 넣으면 이어지도록 이 폰의 표시를 먼저 적어 둔다.
    let claimer = this.st.get("claimer");
    if (!claimer) this.st.set("claimer", (claimer = crypto.randomUUID()));
    const r = await this.raw<{ token: string; accountId: string }>("POST", "/v1/transfer/claim", { code, claimer });
    if (r.ok) { this.st.set("account", r.body.accountId); this.st.set("token", r.body.token); }
    return r;
  }
}
