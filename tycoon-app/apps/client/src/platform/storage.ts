// 기기 저장. 앱으로 감쌀 때는 같은 모양으로 Capacitor Preferences를 끼운다.
export interface StoragePort {
  get(key: string): string | null;
  /** 저장에 성공했으면 true */
  set(key: string, value: string): boolean;
  remove(key: string): void;
}
/** 저장이 막힌 브라우저(사생활 보호 모드 등)에서도 게임은 계속된다. */
export function webStorage(prefix = "nct."): StoragePort {
  const mem = new Map<string, string>();
  return {
    get(k) { try { return localStorage.getItem(prefix + k) ?? mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } },
    set(k, v) { mem.set(k, v); try { localStorage.setItem(prefix + k, v); return true; } catch { return false; } },
    remove(k) { mem.delete(k); try { localStorage.removeItem(prefix + k); } catch { /* 저장이 막힘 */ } },
  };
}
export const checksum = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
/** 두 칸에 번갈아 저장한다. 쓰는 도중 앱이 꺼져 한 칸이 깨져도 바로 앞 저장이 남는다. */
export function saveSlots(st: StoragePort) {
  const read = (slot: string) => {
    const raw = st.get("save." + slot), m = raw && /^(\d+)\|([a-z0-9]+)\|([\s\S]*)$/.exec(raw);
    return m && checksum(m[3]!) === m[2] ? { seq: Number(m[1]), data: m[3]! } : null;
  };
  let seq = Math.max(read("a")?.seq ?? 0, read("b")?.seq ?? 0);
  return {
    /** 새것부터 읽는다. */
    load: () => [read("a"), read("b")].filter((x) => x !== null).sort((x, y) => y.seq - x.seq).map((x) => x.data),
    save(data: string) { seq++; return st.set("save." + (seq % 2 ? "a" : "b"), `${seq}|${checksum(data)}|${data}`); },
    clear() { st.remove("save.a"); st.remove("save.b"); },
  };
}
