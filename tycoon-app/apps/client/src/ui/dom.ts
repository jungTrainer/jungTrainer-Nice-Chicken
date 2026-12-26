type Child = Node | string | null | false | undefined;
interface Props { class?: string; text?: string; label?: string; onclick?: (e: MouseEvent) => void; [attr: string]: unknown }
/** 화면 요소를 만든다. 글자는 언제나 textContent로 넣어 HTML로 해석되지 않는다. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k === "class") e.className = String(v);
    else if (k === "text") e.textContent = String(v);
    else if (k === "label") e.setAttribute("aria-label", String(v));
    else if (k === "onclick") e.addEventListener("click", v as EventListener);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  if (tag === "button" && !props["type"]) e.setAttribute("type", "button");
  for (const c of kids) if (c) e.append(c);
  return e;
}
/** 바뀐 때만 글자를 고친다(화면을 다시 그리는 일을 줄인다). */
export const setText = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
export const setClass = (e: Element, c: string, on: boolean) => { if (e.classList.contains(c) !== on) e.classList.toggle(c, on); };
export const setWidth = (e: HTMLElement, p: number) => { const w = `${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%`; if (e.style.width !== w) e.style.width = w; };
export const setDisabled = (e: HTMLButtonElement, on: boolean) => { const v = String(on); if (e.getAttribute("aria-disabled") !== v) e.setAttribute("aria-disabled", v); };

export function fmtTime(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`;
  return s >= 60 ? `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, "0")}초` : `${s}초`;
}
/** 민 다음에 브라우저가 화면이 아직 흐르는 줄 알고 바로 이어 누른 단추를 무시하는 일을 막는다. */
export function noFling(el: HTMLElement): void { el.addEventListener("touchmove", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); }
