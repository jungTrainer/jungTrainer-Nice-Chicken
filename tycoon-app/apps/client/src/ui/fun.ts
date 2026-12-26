// 손님 도감, 비법 카드, 라이벌 대결의 창과 대결 화면.
import { REGIONS } from "../core/content.ts";
import { CARDS, FUN as F, GUESTS, RIVALS, dexReward, type CardId } from "../core/content-fun.ts";
import * as E from "../core/engine.ts";
import { fmtWon, type Won } from "../core/money.ts";
import type { GameState } from "../core/state.ts";
import { icon, type Sprite } from "../render/sprites.ts";
import type { Dialogs } from "./dialogs.ts";
import { h, setText, setWidth } from "./dom.ts";

const KIND: Record<(typeof CARDS)[number]["kind"], Sprite> = { 손맛: "fist", 가족: "family", 손님: "smile" };
export const cardIcon = (id: CardId, scale = 2) => icon(KIND[CARDS.find((c) => c.id === id)!.kind], scale);
const cardOf = (id: CardId) => CARDS.find((c) => c.id === id)!;

/** 세 장 가운데 하나를 고른다. 되돌릴 수 없으므로 고른 뒤 한 번 더 눌러 정한다. */
export function showCards(dialogs: Dialogs, s: GameState, onPick: (id: CardId) => void) {
  let picked: CardId | null = null;
  const cards = s.offer.map((id) => { const c = cardOf(id), b = h("button", { class: "card", "aria-pressed": "false" }, h("span", { class: "pic" }, cardIcon(id)), h("span", { class: "txt" }, h("b", { class: "jua", text: c.name }), h("span", { text: c.desc })), h("em", { text: c.kind }));
    b.addEventListener("click", () => { picked = id; for (const x of cards) x.setAttribute("aria-pressed", String(x === b)); help.textContent = `'${c.name}'로 정할까요? 가게를 물려줄 때까지 바꿀 수 없어요.`.replace("'로", hasBatchim(c.name) && !endsWithL(c.name) ? "'으로" : "'로"); });
    return b; });
  const help = h("p", { class: "small", role: "status", text: "가게를 물려줄 때까지 계속 힘이 돼요. 무엇을 고르느냐에 따라 가게가 달라져요." });
  dialogs.show({ title: "비법을 하나 골라요", class: "cards", body: [help, ...cards],
    actions: [{ text: "나중에" }, { text: "이걸로 할게요", kind: "main", run: () => { if (!picked) { help.textContent = "먼저 비법을 하나 눌러요."; return false; } onPick(picked); return true; } }] });
}
export function showMyCards(dialogs: Dialogs, s: GameState) {
  dialogs.show({ title: "내 비법", class: "cards", body: [...s.cards.map((id) => h("div", { class: "card own" }, h("span", { class: "pic" }, cardIcon(id)), h("span", { class: "txt" }, h("b", { class: "jua", text: cardOf(id).name }), h("span", { text: cardOf(id).desc })))),
    h("p", { class: "small", text: s.regions < REGIONS.length ? "지점을 새로 열 때마다 하나씩 더 골라요." : "가게를 물려주면 새로 고를 수 있어요." })], actions: [{ text: "닫기" }] });
}

export function showDex(dialogs: Dialogs, s: GameState, claimed: (ref: string) => boolean) {
  const met = GUESTS.filter((g) => s.guests[g.id] > 0).length, stars = E.dexTotal(s), info = h("p", { class: "dex-info", role: "status", text: "손님을 누르면 무슨 말을 했는지 볼 수 있어요." });
  const cell = (g: (typeof GUESTS)[number]) => {
    const n = s.guests[g.id], b = h("button", { class: `dex-cell ${n ? "" : "unknown"} ${g.tier}`, label: n ? `${g.name}, ${n}번 옴` : "아직 만나지 못한 손님" }, h("span", { class: "dex-pic" }, icon(`g_${g.id}`, 1.6)), h("span", { class: "stars" }, ...F.dexSteps.map((k) => h("i", { class: n >= k ? "on" : "" }))));
    b.addEventListener("click", () => {
      const next = F.dexSteps.find((k) => n < k);
      info.replaceChildren(h("b", { class: "jua", text: n ? g.name : "???" }), h("br"), n ? `“${g.lines[(n - 1) % g.lines.length]!}”` : g.region >= s.regions ? `${REGIONS[g.region]!.name} 쪽에서 오는 손님이에요.` : g.tier === "star" ? "아주 드물게 나타나요. 치킨을 튀기는 동안에만 와요." : g.tier === "rare" ? "가끔 나타나요. 치킨을 튀기는 동안에만 와요." : "곧 만날 수 있어요.",
        ...(n ? [h("br"), h("span", { class: "small", text: `${n.toLocaleString("ko-KR")}번 옴${next ? ` · ${next}번이면 별 하나 더` : " · 별을 다 모았어요"}` })] : []));
      for (const x of b.closest(".dialog-body")!.querySelectorAll(".dex-cell")) x.classList.toggle("sel", x === b);
    });
    return b;
  };
  dialogs.show({
    title: "손님 도감", class: "dex",
    body: [h("p", { class: "center" }, h("b", { class: "jua", text: `${GUESTS.length}명 중 ${met}명` }), ` · 별 ${stars}개로 버는 돈 +${(stars * F.dexPermille) / 10}%`), info,
      ...REGIONS.flatMap((r, i) => [h("h3", {}, r.name, " ", h("small", { text: claimed(`once:${dexReward(i)}`) ? "황금알 10개 받음" : E.dexComplete(s, i) ? "다 모았어요!" : "다 모으면 황금알 10개" })), h("div", { class: "dex-grid" }, ...GUESTS.filter((g) => g.region === i).map(cell))])],
    actions: [{ text: "닫기" }],
  });
}

export function showRival(dialogs: Dialogs, s: GameState, start: () => void) {
  const r = RIVALS[s.rivals]!;
  dialogs.show({
    title: `${r.name}의 도전장`, class: "rival",
    body: [h("div", { class: "pics" }, icon("rooster_happy", 2), icon("swords", 2.4), icon(`v_${r.id}`, 2)), h("p", { class: "center", text: `${r.shop}\n“${r.hello}”` }),
      h("p", { class: "trick", text: r.trick }), h("p", { class: "small", text: `30초 안에 먼저 다 팔면 이겨요. 콤보를 이으면 점수가 두 배까지 올라가고, 태우면 깎여요.${s.battleLosses ? " 지난번보다 조금 쉬워졌어요." : ""}` })],
    actions: [{ text: "나중에" }, { text: "대결 시작", kind: "main", run: start }],
  });
}
export function showBattleEnd(dialogs: Dialogs, s: GameState, index: number, won: boolean, reward: Won, reached: number, again: () => void, done: () => void) {
  const r = RIVALS[index]!, next = REGIONS[index + 1];
  if (won) dialogs.show({
    title: `${r.name}에게 이겼어요!`, class: "win",
    body: [h("div", { class: "pics" }, icon("rooster_happy", 2.2), icon("trophy", 3), icon(`v_${r.id}`, 1.7)), h("p", { class: "center", text: `“${r.win}”` }), h("p", { class: "big num", text: `+${fmtWon(reward)}` }),
      h("p", { class: "small center", text: `트로피 ${s.trophies}개 · 버는 돈 전부 +${(s.trophies * F.trophyPermille) / 10}%${next ? `\n이제 ${next.name}에 지점을 열 수 있어요.` : "\n이제 손주에게 가게를 물려줄 수 있어요."}` })],
    actions: [{ text: "좋아요", kind: "main", run: done }],
  });
  else dialogs.show({
    title: "아깝다!", body: [h("div", { class: "pics" }, icon(`v_${r.id}`, 2.2)), h("p", { class: "center", text: `${reached}%까지 팔았어요.\n져도 잃는 것은 없고, 다음에는 조금 쉬워져요.` })],
    actions: [{ text: "그만하기" }, { text: "다시 하기", kind: "main", run: again }],
  });
}

/** 대결 중 위에 뜨는 두 줄 경주 막대 */
export class BattleBox {
  readonly el = h("section", { class: "group battle", hidden: true });
  private key = -1;
  private mine = h("i"); private his = h("i"); private time = h("b", { class: "jua" }); private title = h("h3");
  update(s: GameState, now: number) {
    const b = s.battle;
    this.el.hidden = !b;
    if (!b) { this.key = -1; return; }
    if (this.key !== b.startsAt && this.key === -1) {
      const r = RIVALS[b.index]!;
      this.el.replaceChildren(h("header", {}, this.title, this.time),
        h("div", { class: "lane" }, icon("m_fried", 1.4), h("span", { class: "bar me" }, this.mine), h("small", { text: "나" })), h("div", { class: "lane" }, icon("piece_b", 2.4), h("span", { class: "bar" }, this.his), h("small", { text: r.name })));
      setText(this.title, `${r.name}과 대결`.replace("과", hasBatchim(r.name) ? "과" : "와"));
      this.key = b.startsAt;
    }
    setWidth(this.mine, b.points / b.goal); setWidth(this.his, E.rivalProgress(s, now));
    setText(this.time, now < b.startsAt ? "준비!" : `${Math.ceil((b.endsAt - now) / 1000)}초`);
  }
}
export const hasBatchim = (word: string) => { const m = /[가-힣](?=[^가-힣]*$)/.exec(word), last = word.at(-1)!; if (/\d/.test(last)) return "013678".includes(last); const c = (m?.[0] ?? "가").charCodeAt(0) - 0xac00; return c % 28 > 0; };
const endsWithL = (word: string) => { const c = word.charCodeAt(word.length - 1) - 0xac00; return c >= 0 && c % 28 === 8; };
