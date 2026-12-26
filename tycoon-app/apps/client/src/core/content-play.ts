// 손으로 하는 놀이 세 가지의 내용과 수치: 튀김 타이밍, 양념 조합, 배달 달리기.
// 이름과 단서는 모두 이 게임을 위해 새로 지었다. 늘릴 때는 줄을 더하고 그림(n_, u_, o_)을 tools/art/play.py에 그린다.
import type { MenuId } from "./content.ts";

/* ---------- 튀김 타이밍 ---------- */
/** 익은 정도 p: 0 = 막 넣음, 1 = 바삭해지는 때의 한가운데 */
export const FRY = {
  vats: 3,
  /** 이만큼 익어야 건질 수 있다 */
  ripe: 0.7,
  /** 바삭한 때의 앞뒤 폭. 1 - half ~ 1 + half */
  half: 0.15,
  /** 이만큼 지나면 탄다 */
  burn: 1.5,
  /** 한 번 건질 때의 조각 수(튀김기 1레벨). 익는 데 baseMs 걸리는 메뉴 기준이며 오래 걸릴수록 많다. */
  pieces: 5, baseMs: 3_400,
  /** 건진 때에 따른 값(1000 = 1배) */
  pay: { early: 500, crisp: 2000, late: 700 },
  dropMs: 380, smokeMs: 1_300,
  /** 누르기는 불을 키운다. 한 번에 tapHeat, 1초에 cool씩 식고, 가득 차면 heatSpeed만큼 빨리 익는다. */
  tapHeat: 0.13, cool: 0.4, heatSpeed: 0.6, feverSpeed: 1.6, rushSpeed: 1.5,
  /** 이만큼 손을 쉬면 약불이 되어 타지 않고 기다린다. 가장 오래 익는 메뉴가 타는 때보다 길어야 한다. */
  idleMs: 10_000,
  /** 이만큼 더 자리를 비우면 가족이 건져 간다. */
  helpMs: 14_000,
  /** 물건을 사거나 목록을 볼 때 불을 줄여 두는 시간. 바삭해지지도 타지도 않으므로 이득은 없다 */
  simmerMs: 2_500,
  /** 가족이 타기 직전에 대신 건져 주는 간격. 가족이 많을수록 짧다. */
  rescueMs: 36_000,
  comboMs: 9_000,
} as const;
/** 메뉴마다 바삭해지기까지 걸리는 시간 */
export const COOK: Record<MenuId, number> = { fried: 3_400, yang: 4_000, soy_hot: 4_600, boneless_feet: 2_700, roast: 5_600, garlic_roast: 5_000, gizzard_s: 2_400, doritang: 6_200, buldak: 3_800 };

/* ---------- 양념 조합 ---------- */
export const INGREDIENTS = [
  { id: "garlic", name: "마늘", region: 0 }, { id: "chili", name: "고추", region: 0 }, { id: "honey", name: "꿀", region: 0 }, { id: "soy", name: "간장", region: 0 },
  { id: "salt", name: "바다 소금", region: 1 }, { id: "seaweed", name: "김", region: 1 },
  { id: "cheese", name: "치즈", region: 2 }, { id: "butter", name: "버터", region: 2 },
  { id: "wasabi", name: "와사비", region: 3 }, { id: "yuzu", name: "유자", region: 3 },
  { id: "pepper", name: "후추", region: 4 }, { id: "mustard", name: "겨자", region: 4 },
  { id: "stardust", name: "별가루", region: 5 }, { id: "marspotato", name: "화성 감자", region: 5 },
] as const;
export type IngId = (typeof INGREDIENTS)[number]["id"];
/** window: 바삭한 때 / hand: 직접 튀긴 돈 / auto: 가족 / cook: 익는 빠르기 / tip: 손님 팁 / fever: 피버가 차는 양 / spark: 황금 조각 / group: 단체 주문 / ride: 배달 / special: 특별한 손님 / offline: 쉬는 동안 */
export type Fx = "window" | "hand" | "auto" | "cook" | "tip" | "fever" | "spark" | "group" | "ride" | "special" | "offline";
export interface Sauce { id: string; name: string; mix: readonly IngId[]; clue: string; fx: Fx; plus: number }
/** plus: 1000 = +100% */
export const SAUCES = [
  { id: "garlic_honey", name: "마늘꿀 양념", mix: ["garlic", "honey"], clue: "우리 밭의 알싸함에 벌이 준 달콤함을", fx: "hand", plus: 200 },
  { id: "soy_honey", name: "달짠 간장", mix: ["honey", "soy"], clue: "까맣고 짠 것에 단것을. 할머니 조림 냄새", fx: "auto", plus: 150 },
  { id: "chili_garlic", name: "불마늘", mix: ["chili", "garlic"], clue: "빨간 것과 하얀 것. 눈물이 찔끔", fx: "cook", plus: 200 },
  { id: "granny", name: "할머니 비밀 양념", mix: ["chili", "garlic", "soy"], clue: "세 가지. 맵고 알싸하고 까맣다. 단것은 없다", fx: "window", plus: 300 },
  { id: "garlic_salt", name: "마늘소금", mix: ["garlic", "salt"], clue: "하얀 것 둘. 하나는 바다, 하나는 밭에서 왔다", fx: "tip", plus: 600 },
  { id: "sea_salt", name: "김가루 소금", mix: ["salt", "seaweed"], clue: "둘 다 바다에서 왔다. 솔솔 뿌린다", fx: "ride", plus: 500 },
  { id: "sea_soy", name: "바다 간장", mix: ["seaweed", "soy"], clue: "밥에 싸 먹는 까만 종이를 까만 물에", fx: "offline", plus: 250 },
  { id: "sweet_hot", name: "단짠맵 양념", mix: ["chili", "honey", "salt"], clue: "세 가지. 달고, 짜고, 맵다. 간장은 없다", fx: "fever", plus: 500 },
  { id: "cheese_honey", name: "치즈꿀", mix: ["cheese", "honey"], clue: "길게 늘어나는 것에 끈적하고 단것", fx: "special", plus: 600 },
  { id: "garlic_butter", name: "마늘버터", mix: ["butter", "garlic"], clue: "빵집 앞을 못 지나가게 하는 그 냄새", fx: "hand", plus: 400 },
  { id: "chili_cheese", name: "불치즈", mix: ["cheese", "chili"], clue: "매운 불을 길게 늘어나는 이불로 덮는다", fx: "spark", plus: 800 },
  { id: "butter_soy", name: "버터간장꿀", mix: ["butter", "honey", "soy"], clue: "세 가지. 빵에 바르는 것을 까만 물에 녹이고 단것을", fx: "auto", plus: 300 },
  { id: "wasabi_soy", name: "톡 쏘는 간장", mix: ["soy", "wasabi"], clue: "코가 찡. 회를 찍어 먹던 그 조합", fx: "fever", plus: 900 },
  { id: "yuzu_honey", name: "유자꿀", mix: ["honey", "yuzu"], clue: "감기 걸린 날 마시던 노란 차", fx: "window", plus: 500 },
  { id: "yuzu_salt", name: "유자소금", mix: ["salt", "yuzu"], clue: "새콤한 노란 껍질에 바다의 하얀 가루를", fx: "group", plus: 900 },
  { id: "tokyo", name: "도쿄 골목 가루", mix: ["salt", "seaweed", "wasabi"], clue: "세 가지. 바다의 둘에 초록 매운맛", fx: "hand", plus: 650 },
  { id: "salt_pepper", name: "소금후추", mix: ["pepper", "salt"], clue: "식탁 위에 늘 나란히 서 있는 둘", fx: "cook", plus: 350 },
  { id: "honey_mustard", name: "꿀겨자", mix: ["honey", "mustard"], clue: "노란 것 둘. 하나는 달고 하나는 톡 쏜다", fx: "tip", plus: 1800 },
  { id: "pepper_butter", name: "후추버터", mix: ["butter", "pepper"], clue: "뜨거운 철판에 녹이고 까맣게 갈아 넣는다", fx: "offline", plus: 500 },
  { id: "broadway", name: "브로드웨이 소스", mix: ["cheese", "mustard", "pepper"], clue: "세 가지. 늘어나는 것, 노랗게 톡 쏘는 것, 까만 가루", fx: "auto", plus: 450 },
  { id: "star_honey", name: "별꿀", mix: ["honey", "stardust"], clue: "반짝이는 것을 단것에 재운다", fx: "special", plus: 1500 },
  { id: "potato_butter", name: "감자버터", mix: ["butter", "marspotato"], clue: "붉은 땅에서 캔 것에 사르르 녹는 노란 조각을", fx: "ride", plus: 1000 },
  { id: "comet", name: "별똥별 양념", mix: ["chili", "stardust"], clue: "하늘에서 떨어진 불. 입에서도 불", fx: "hand", plus: 1000 },
  { id: "mars", name: "화성의 맛", mix: ["marspotato", "salt", "stardust"], clue: "세 가지. 화성의 둘에 지구 바다의 하얀 가루를", fx: "auto", plus: 700 },
] as const satisfies readonly Sauce[];
export type SauceId = (typeof SAUCES)[number]["id"];
export const FX_TEXT: Record<Fx, string> = { window: "바삭한 때가 {}% 길어짐", hand: "직접 튀긴 돈 +{}%", auto: "가족이 버는 돈 +{}%", cook: "{}% 빨리 익음", tip: "손님 팁 +{}%", fever: "피버가 {}% 빨리 참", spark: "황금 조각이 {}% 더 자주 나옴", group: "단체 주문 보상 +{}%", ride: "배달 보상 +{}%", special: "특별한 손님이 {}% 더 자주 옴", offline: "쉬는 동안 버는 돈 +{}%" };
export const sauceText = (s: Pick<Sauce, "fx" | "plus">) => FX_TEXT[s.fx].replace("{}", String(s.plus / 10));
export const PANTRY = {
  /** 양념치킨을 처음 열 때, 지점을 열 때 받는 재료 */
  start: 3, region: 3, max: 99,
  /** 손님이 재료를 주고 가는 확률(%)과 개수 */
  giftPct: { common: 40, rare: 100, star: 100 }, gift: { common: 1, rare: 2, star: 4 },
  /** 찾은 양념 하나에 버는 돈 전부 +2% */
  permille: 20,
} as const;

/* ---------- 배달 달리기 ---------- */
export const RIDE = {
  perDay: 3, ms: 30_000, lanes: 3, warmth: 3,
  /** 1초에 달리는 거리(도화지 칸): 처음 → 끝 */
  speed: [62, 108],
  /** 줄과 줄 사이의 거리 */
  rowGap: [64, 46],
  hurtMs: 1_100,
  /** 부딪힐 때 흘리는 동전. 막 달리는 것이 이득이 되지 않게 한다. */
  spill: 5,
  /** 보상 = 단체 주문 기준값 × (동전 × coin + 별 × star) */
  coin: 8, star: 110,
  /** 빠른 장애물의 빠르기, 튀어 올라 부딪히지 않는 시간, 운석이 떨어지기 시작하는 거리 */
  fast: 1.35, flyMs: 900, meteorAt: 85,
} as const;
/** 지점마다 다른 길. 장애물 그림은 o_ 뒤의 이름. trick: 세 번째(또는 첫 번째) 장애물이 하는 일 — 규칙은 ride.ts */
export const ROADS = [
  { name: "창녕 논길", to: "우포늪 옆 할아버지 댁", things: ["tractor", "hay", "puddle"], trick: "slide", tip: "웅덩이를 밟으면 옆으로 미끄러져요." },
  { name: "부산 바닷길", to: "등대 옆 민박집", things: ["parasol", "sandcastle", "crab"], trick: "walk", tip: "게가 옆으로 걸어 다녀요." },
  { name: "강남 밤거리", to: "불 켜진 사무실", things: ["car", "cone", "manhole"], trick: "fly", tip: "맨홀 김을 타면 붕 떠서 부딪히지 않아요!" },
  { name: "도쿄 벚꽃길", to: "벚나무 아래 돗자리", things: ["bicycle", "vending", "petals"], trick: "double", tip: "꽃잎 더미를 지나면 동전이 쏟아져요!" },
  { name: "뉴욕 큰길", to: "공연장 뒷문", things: ["hotdog", "hydrant", "taxi"], trick: "fast", tip: "택시는 훨씬 빨라요. 미리 비켜요." },
  { name: "화성 모랫길", to: "언덕 너머 관측소", things: ["rover", "crater", "meteor"], trick: "drop", tip: "그림자가 보이면 곧 운석이 떨어져요." },
] as const;
export type ThingId = (typeof ROADS)[number]["things"][number];
