// 양념 만들기와 양념책 창. 재료를 끌어다 그릇에 넣고 빙글빙글 저어 섞는다.
import { REGIONS } from "../core/content.ts";
import { INGREDIENTS, PANTRY, SAUCES, sauceText, type IngId, type SauceId } from "../core/content-play.ts";
import * as E from "../core/engine.ts";
import type { GameState } from "../core/state.ts";
import type { Sound } from "../platform/audio.ts";
import { icon } from "../render/sprites.ts";
import type { Dialogs } from "./dialogs.ts";
import { h, noFling, setText } from "./dom.ts";

export interface MixHooks { sound: Sound; changed: () => void; found: (id: SauceId) => void }
const ingName = (id: IngId) => INGREDIENTS.find((x) => x.id === id)!.name;
const STIR = 620; // 이만큼(px) 저으면 섞인다

export function showMix(dialogs: Dialogs, s: GameState, on: MixHooks) {
  const bowl: IngId[] = [], calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const say = h("p", { class: "mix-say", role: "status" }), slots = h("div", { class: "slots" }), whisk = h("span", { class: "whisk", hidden: true }, icon("whisk", 2));
  const pot = h("div", { class: "pot" }, icon("mixbowl", 3.2), slots, whisk), grid = h("div", { class: "ings" }), clue = h("div", { class: "clue" });
  let busy = false, stirred = 0, clueAt = 0;
  const tell = (text: string, tone = "") => { say.className = "mix-say " + tone; say.replaceChildren(text); };
  const start = () => tell(bowl.length < 2 ? "재료를 두 가지나 세 가지 그릇에 넣어요." : "그릇을 빙글빙글 저어요!");

  const add = (id: IngId) => {
    if (busy) return;
    if (bowl.includes(id)) { bowl.splice(bowl.indexOf(id), 1); draw(); start(); return; }
    if (!s.pantry[id]) { tell(`${ingName(id)}${last(ingName(id)) ? "이" : "가"} 다 떨어졌어요. 손님과 배달에서 얻어요.`); return; }
    if (bowl.length >= 3) { tell("세 가지까지만 넣을 수 있어요."); return; }
    bowl.push(id); on.sound.tip(); draw(); start();
  };
  const draw = () => {
    const at = grid.scrollLeft; const many = E.openIngredients(s).length; grid.classList.toggle("wide", many > 8); grid.classList.toggle("few", many <= 4);
    slots.replaceChildren(...bowl.map((id) => h("button", { class: "slot", label: `${ingName(id)} 빼기`, onclick: () => add(id) }, icon(`n_${id}`, 2.4))));
    grid.replaceChildren(...E.openIngredients(s).map((x) => {
      const n = s.pantry[x.id], b = h("button", { class: `ing ${bowl.includes(x.id) ? "in" : ""} ${n ? "" : "none"}`, label: `${x.name} ${n}개`, "aria-pressed": String(bowl.includes(x.id)) }, icon(`n_${x.id}`, 2), h("span", { text: x.name }), h("b", { text: String(n) }));
      drag(b, x.id); return b;
    }));
    grid.scrollLeft = at;
  };
  /** 끌어다 놓거나, 그냥 눌러도 들어간다. */
  const drag = (b: HTMLElement, id: IngId) => {
    let ghost: HTMLElement | null = null, x0 = 0, y0 = 0, moved = false, pan = false;
    b.addEventListener("pointerdown", (e) => { if (e.button) return; x0 = e.clientX; y0 = e.clientY; moved = pan = false; b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", (e) => {
      if (!b.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!ghost && grid.classList.contains("wide") && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) pan = true; // 옆으로 밀면 재료 칸을 넘긴다
      if (!ghost && !pan && Math.hypot(dx, dy) > 9 && s.pantry[id] && !busy) { moved = true; ghost = h("span", { class: "ghost" }, icon(`n_${id}`, 3)); document.body.append(ghost); }
      if (ghost) ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-70%)`;
    });
    const end = (e: PointerEvent, drop: boolean) => {
      ghost?.remove(); ghost = null;
      if (!moved || !drop) return;
      const r = pot.getBoundingClientRect();
      if (e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 24 && e.clientY < r.bottom + 12 && !bowl.includes(id)) add(id);
    };
    b.addEventListener("touchmove", (e) => { if (ghost && e.cancelable) e.preventDefault(); }, { passive: false }); // 끈 다음에 바로 누른 재료가 무시되지 않게
    b.addEventListener("pointerup", (e) => end(e, true)); b.addEventListener("pointercancel", (e) => end(e, false));
    b.addEventListener("click", () => { if (moved) { moved = false; return; } add(id); });
  };
  const wear = (id: SauceId) => h("button", { class: "btn main", text: "이 양념 바르기", onclick: () => { E.wearSauce(s, id); on.sound.open(); on.changed(); tell(`${E.sauceOf(id).name}${josaEul(E.sauceOf(id).name)} 발랐어요. ${sauceText(E.sauceOf(id))}`, "good"); } });
  const finish = () => {
    busy = false; pot.classList.remove("spin"); whisk.hidden = true; stirred = 0;
    const count = bowl.length, r = E.mix(s, bowl, aim());
    bowl.length = 0;
    if (!r) { draw(); tell("재료가 모자라요."); return; }
    if (r.type === "miss") { on.sound.wrong(); tell((!r.need ? "음… 새 양념은 아니에요." : !r.same ? "이 단서와는 맞는 재료가 없어요." : `이 단서와 재료 ${r.same}가지가 맞아요!` + (r.same === r.need ? " 하나는 빼야 해요." : r.same === count ? " 하나가 더 필요해요." : "")) + (r.tried ? "\n(섞어 본 조합이라 재료는 쓰지 않았어요)" : ""), r.same ? "near" : ""); }
    else {
      const x = E.sauceOf(r.id);
      if (r.type === "found") { on.sound.big(); on.found(r.id); } else on.sound.right();
      say.className = "mix-say good";
      say.replaceChildren(h("span", { class: "found" }, icon(`u_${r.id}`, 3), h("span", {}, h("b", { class: "jua", text: r.type === "found" ? `찾았다! ${x.name}` : `${x.name} (이미 찾음)` }), h("br"), sauceText(x))), s.sauce === r.id ? "지금 바른 양념이에요." : wear(r.id));
    }
    draw(); drawClue(); on.changed(); say.scrollIntoView({ block: "nearest" });
  };
  const stir = () => {
    if (busy) return;
    if (bowl.length < 2) { start(); return; }
    busy = true; pot.classList.add("spin"); on.sound.stir(); tell("뒤적뒤적…");
    window.setTimeout(() => { if (pot.isConnected) finish(); }, calm ? 200 : 650);
  };
  noFling(pot);
  let from: [number, number] | null = null;
  pot.addEventListener("pointerdown", (e) => { if (busy || bowl.length < 2) return; from = [e.clientX, e.clientY]; stirred = 0; });
  pot.addEventListener("pointermove", (e) => {
    if (!from || busy) return;
    const d = Math.hypot(e.clientX - from[0], e.clientY - from[1]); if (d < 6) return;
    if (!pot.hasPointerCapture(e.pointerId)) pot.setPointerCapture(e.pointerId);
    stirred += d; from = [e.clientX, e.clientY];
    const r = pot.getBoundingClientRect(); whisk.hidden = false; whisk.style.left = `${e.clientX - r.left}px`; whisk.style.top = `${Math.min(r.height * 0.7, e.clientY - r.top)}px`;
    slots.style.transform = `rotate(${Math.sin(stirred / 60) * 9}deg)`;
    if (stirred >= STIR) { from = null; slots.style.transform = ""; stir(); }
  });
  for (const n of ["pointerup", "pointercancel"] as const) pot.addEventListener(n, () => { from = null; whisk.hidden = true; slots.style.transform = ""; });

  const hidden = () => SAUCES.filter((x) => !s.sauces.includes(x.id) && E.clueOpen(s, x.id));
  const aim = () => { const left = hidden(); return left.length ? left[(clueAt + left.length) % left.length]!.id : null; };
  const drawClue = () => {
    const left = hidden();
    if (!left.length) { clue.replaceChildren(h("p", { text: s.regions < REGIONS.length ? "지금 찾을 수 있는 양념은 다 찾았어요. 다음 지점에서 새 재료가 와요." : "숨은 양념을 모두 찾았어요!" })); return; }
    clueAt = (clueAt + left.length) % left.length; const x = left[clueAt]!;
    clue.replaceChildren(h("button", { class: "turn", label: "앞 단서", onclick: () => { clueAt--; drawClue(); } }, icon("arrow", 1.5, "left")), h("p", {}, h("small", { text: `숨은 양념 단서 ${clueAt + 1}/${left.length}` }), h("br"), `“${x.clue}”`), h("button", { class: "turn", label: "다음 단서", onclick: () => { clueAt++; drawClue(); } }, icon("arrow", 1.5, "right")));
  };
  draw(); drawClue(); start();
  dialogs.show({ title: "양념 만들기", class: "mix", onClose: () => document.querySelector(".ghost")?.remove(), body: [clue, pot, say, grid], actions: [{ text: "닫기" }, { text: "섞기", kind: "main", run: () => { stir(); return false; } }] });
}

export function showSauceBook(dialogs: Dialogs, s: GameState, on: MixHooks) {
  const now = h("p", { class: "center", role: "status" });
  const head = () => setText(now, `${SAUCES.length}가지 중 ${s.sauces.length}가지 찾음 · 버는 돈 +${(s.sauces.length * PANTRY.permille) / 10}%\n${s.sauce ? `지금 바른 양념: ${E.sauceOf(s.sauce).name}` : "찾은 양념은 하나만 골라 발라요."}`);
  const btns: [SauceId, HTMLButtonElement][] = [];
  const paint = () => { head(); for (const [id, b] of btns) { const wearing = s.sauce === id; setText(b, wearing ? "바른 중" : "바르기"); b.className = `buy ${wearing ? "done" : "green"}`; b.setAttribute("aria-pressed", String(wearing)); } };
  const row = (x: (typeof SAUCES)[number]) => {
    if (!s.sauces.includes(x.id)) return h("div", { class: "sauce hid" }, h("span", { class: "pic" }, icon(`u_${x.id}`, 2)), h("span", { class: "txt" }, h("b", { class: "jua", text: "???" }), h("span", { text: `“${x.clue}”` })));
    const b = h("button", { class: "buy" }); btns.push([x.id, b]);
    b.addEventListener("click", () => { E.wearSauce(s, s.sauce === x.id ? "" : x.id); on.sound.buy(); on.changed(); paint(); });
    return h("div", { class: "sauce" }, h("span", { class: "pic" }, icon(`u_${x.id}`, 2)), h("span", { class: "txt" }, h("b", { class: "jua", text: x.name }), h("span", { text: `${x.mix.map(ingName).join(" + ")}\n${sauceText(x)}` })), b);
  };
  const body: HTMLElement[] = [now];
  REGIONS.forEach((r, i) => {
    const mine = SAUCES.slice(i * 4, i * 4 + 4), kept = mine.filter((x) => s.sauces.includes(x.id));
    if (i >= s.regions && kept.length) { body.push(h("h3", { text: r.name }), ...kept.map(row)); return; } // 물려받은 양념은 지점을 다시 열기 전에도 바를 수 있다
    if (i >= s.regions) { if (i === s.regions) body.push(h("p", { class: "small", text: `${r.name}${josaEul(r.name)} 열면 새 재료와 단서가 와요.` })); return; }
    body.push(h("h3", { text: r.name }), ...mine.map(row));
  });
  paint();
  dialogs.show({ title: "양념책", class: "sauces", body, actions: [{ text: "닫기" }] });
}
const last = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };
const josaEul = (w: string) => (last(w) ? "을" : "를");
