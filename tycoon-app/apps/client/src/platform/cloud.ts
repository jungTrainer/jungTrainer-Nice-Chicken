// 서버 저장 맞추기. 두 폰에서 놀아 저장이 갈라지면 멋대로 고르지 않고 사용자에게 묻는다.
import type { SaveView } from "@nice/shared";
import type { Api } from "./api.ts";
import { checksum, type StoragePort } from "./storage.ts";

export type SyncState = "saved" | "offline" | "conflict";
export class CloudSave {
  private readonly api: Api;
  private readonly st: StoragePort;
  private busy = false;
  conflict: SaveView | null = null;
  constructor(api: Api, st: StoragePort) { this.api = api; this.st = st; }
  get revision() { return Number(this.st.get("cloud.rev") ?? 0); }
  private setRevision(n: number) { this.st.set("cloud.rev", String(n)); }
  /** 앱을 켤 때. 이 폰이 아직 모르는 새 저장이 있으면 돌려준다. */
  async check(): Promise<SaveView | null> {
    const r = await this.api.call<{ save: SaveView | null }>("GET", "/v1/me/save");
    if (!r.ok || !r.body.save || r.body.save.revision === this.revision) return null;
    if (this.mine(r.body.save)) { this.setRevision(r.body.save.revision); return null; }
    return (this.conflict = r.body.save);
  }
  /** 이 폰이 보냈지만 답을 못 받은 저장이면 갈라진 것이 아니다. */
  private mine(save: SaveView) { return this.tried.includes(checksum(save.data)); }
  /** 마지막으로 확인된 저장 뒤에 보내 본 것들. 보내는 도중 앱이 꺼져도 알아볼 수 있게 보내기 전에 적는다. */
  private get tried() { return (this.st.get("cloud.tried") ?? "").split(",").filter(Boolean); }
  async push(data: string): Promise<SyncState> {
    if (this.conflict) return "conflict";
    if (this.busy) return "saved";
    this.busy = true;
    try {
      this.st.set("cloud.tried", [...this.tried, checksum(data)].slice(-20).join(","));
      const put = () => this.api.call<{ revision?: number; current?: SaveView }>("PUT", "/v1/me/save", { base: this.revision, data });
      let r = await put();
      if (!r.ok && r.error === "conflict" && r.body?.current && this.mine(r.body.current)) { this.setRevision(r.body.current.revision); r = await put(); }
      if (r.ok) { this.setRevision(r.body.revision!); this.st.set("cloud.tried", ""); return "saved"; }
      if (r.error === "conflict" && r.body?.current) { this.conflict = r.body.current; return "conflict"; }
      return "offline";
    } finally { this.busy = false; }
  }
  /** 사용자가 고른 뒤 부른다. 어느 쪽을 골라도 서버의 최신 번호에서 이어 간다. */
  resolve() { if (this.conflict) this.setRevision(this.conflict.revision); this.conflict = null; }
}
