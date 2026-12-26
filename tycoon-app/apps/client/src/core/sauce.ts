// 양념 조합: 재료를 섞어 숨은 양념을 찾고, 찾은 것 하나를 골라 바른다.
import { INGREDIENTS, PANTRY, SAUCES, type Fx, type IngId, type SauceId } from "./content-play.ts";
import type { GameState } from "./state.ts";

export const sauceOf = (id: SauceId) => SAUCES.find((x) => x.id === id)!;
/** 지금 바른 양념의 효과를 곱한다(1000 = 1배). 바르지 않았거나 다른 효과면 1000 */
export const fxPermille = (s: GameState, fx: Fx): number => { const now = s.sauce && sauceOf(s.sauce); return now && now.fx === fx ? 1000 + now.plus : 1000; };
export const mixOpen = (s: GameState) => s.menus.yang > 0 || s.legacy > 0;
export const openIngredients = (s: GameState) => INGREDIENTS.filter((x) => x.region < s.regions || s.pantry[x.id] > 0);
/** 지금 가진 재료 종류로 만들 수 있는 양념만 양념책에 단서를 보인다. */
export const clueOpen = (s: GameState, id: SauceId) => sauceOf(id).mix.every((m) => INGREDIENTS.find((x) => x.id === m)!.region < s.regions);
export const mixKey = (mix: readonly IngId[]) => [...mix].sort().join("+");
const bookKeys = new Map<string, SauceId>(SAUCES.map((x) => [mixKey(x.mix), x.id]));
export function addIngredient(s: GameState, id: IngId, n: number): void { s.pantry[id] = Math.min(PANTRY.max, s.pantry[id] + n); }
export function giftRegion(s: GameState, region: number, n: number): void { for (const x of INGREDIENTS) if (x.region === region) addIngredient(s, x.id, n); }

export type MixResult =
  | { type: "found"; id: SauceId } | { type: "again"; id: SauceId }
  /** near: 재료 하나만 다르면 1, 한 가지가 모자라거나 남으면 2, 아니면 0 */
  | { type: "miss"; near: 0 | 1 | 2; tried: boolean };
/** 이미 만들어 본 조합은 재료를 쓰지 않는다. 재료가 모자라거나 2~3가지가 아니면 null */
export function mix(s: GameState, list: readonly IngId[]): MixResult | null {
  const set = [...new Set(list)];
  if (!mixOpen(s) || set.length !== list.length || set.length < 2 || set.length > 3) return null;
  const key = mixKey(set), id = bookKeys.get(key);
  if (id && s.sauces.includes(id)) return { type: "again", id };
  const near = id ? 0 : nearness(s, set);
  if (s.tried.includes(key)) return { type: "miss", near, tried: true };
  if (set.some((x) => s.pantry[x] < 1)) return null;
  for (const x of set) s.pantry[x]--;
  if (!id) { s.tried.push(key); return { type: "miss", near, tried: false }; }
  s.sauces.push(id);
  return { type: "found", id };
}
/** 아직 못 찾은 양념 가운데 가장 가까운 것과 견준다. */
function nearness(s: GameState, set: readonly IngId[]): 0 | 1 | 2 {
  let best: 0 | 1 | 2 = 0;
  for (const x of SAUCES) {
    if (s.sauces.includes(x.id) || !clueOpen(s, x.id)) continue;
    const mixIds: readonly IngId[] = x.mix, same = set.filter((i) => mixIds.includes(i)).length;
    if (same === Math.min(set.length, mixIds.length) && set.length !== mixIds.length) return 2;
    if (same === mixIds.length - 1 && set.length === mixIds.length && same >= 2) best = 1;
  }
  return best;
}
export function wearSauce(s: GameState, id: SauceId | ""): boolean {
  if (id && !s.sauces.includes(id)) return false;
  s.sauce = id;
  return true;
}
