import { h } from "./dom.ts";

export interface DialogAction { text: string; kind?: "main" | "plain" | "danger"; run?: () => void | boolean | Promise<void | boolean> }
interface Spec { title: string; body: (Node | string)[]; actions: DialogAction[]; /** 바깥을 눌러도 닫히지 않는다 */ firm?: boolean; class?: string; onClose?: () => void }

/** 한 번에 하나씩 보여 주고 나머지는 차례를 기다린다. */
export class Dialogs {
  private readonly root: HTMLElement;
  private queue: Spec[] = [];
  private current: { close(): void } | null = null;
  private readonly onOpen: () => void;
  constructor(root: HTMLElement, onOpen: () => void = () => {}) { this.root = root; this.onOpen = onOpen; }
  get open() { return !!this.current; }
  show(spec: Spec) { this.queue.push(spec); this.next(); }
  close() { this.current?.close(); }
  /** 기다리는 창까지 모두 치운다. */
  clear() { this.queue = []; this.close(); }
  private next() {
    const spec = this.current ? undefined : this.queue.shift();
    if (!spec) return;
    const before = document.activeElement as HTMLElement | null, id = "dlg-" + Math.random().toString(36).slice(2);
    const close = () => {
      dim.remove(); document.removeEventListener("keydown", onKey, true); this.current = null;
      if (before?.isConnected) before.focus({ preventScroll: true });
      spec.onClose?.(); this.next();
    };
    let busy = false;
    const buttons = spec.actions.map((a) => h("button", { class: `btn ${a.kind ?? "plain"}`, text: a.text, onclick: async () => {
      if (busy) return; busy = true;
      try { if ((await a.run?.()) !== false) close(); } finally { busy = false; }
    } }));
    const title = h("h2", { id, text: spec.title, tabindex: "-1" });
    const box = h("div", { class: `dialog ${spec.class ?? ""}`, role: "dialog", "aria-modal": "true", "aria-labelledby": id }, title, h("div", { class: "dialog-body" }, ...spec.body), buttons.length ? h("div", { class: "actions" }, ...buttons) : null);
    const dim = h("div", { class: "dim" }, box);
    dim.addEventListener("pointerdown", (e) => { if (e.target === dim && !spec.firm) close(); });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !spec.firm) { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      const all = [...box.querySelectorAll<HTMLElement>("button,input,a[href]")], i = all.indexOf(document.activeElement as HTMLElement);
      if (!all.length) return;
      e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]!.focus();
    };
    document.addEventListener("keydown", onKey, true);
    this.current = { close };
    this.onOpen();
    this.root.append(dim);
    title.focus({ preventScroll: true });
  }
}
