// 황금알로 사는 것, 돈으로 파는 상품, 미션 보상의 단일 원본.
// 앱과 서버가 같은 파일을 쓴다. 가격과 수량은 모두 시작값(가안)이며 판매 기록을 보고 조정한다.

export type ItemKind = "consumable" | "outfit" | "sign";

export interface ShopItem {
  id: string;
  kind: ItemKind;
  name: string;
  desc: string;
  /** 황금알 가격. null이면 상점에서 팔지 않는다(매장 한정 등). */
  eggs: number | null;
  /** 상점에서 얻는 방법이 따로 있을 때 보여 줄 말. */
  how?: string;
}

export const ITEMS = [
  { id: "golden_spatula", kind: "consumable", name: "황금 뒤집개", desc: "30분 동안 누를 때 버는 돈 3배", eggs: 20 },
  { id: "time_fridge", kind: "consumable", name: "타임머신 냉장고", desc: "가족이 2시간 동안 벌 돈 바로 받기", eggs: 30 },
  { id: "secret_note", kind: "consumable", name: "비법 노트", desc: "진행 중인 연구 1개 바로 완료", eggs: 15 },
  { id: "group_flyer", kind: "consumable", name: "단체 주문 전단지", desc: "단체 주문 1번 바로 부르기", eggs: 10 },
  { id: "outfit_hanbok", kind: "outfit", name: "명절 한복", desc: "색동 소매 한복", eggs: 100 },
  { id: "outfit_night", kind: "outfit", name: "야시장 점퍼", desc: "남색 점퍼와 빨간 띠", eggs: 150 },
  { id: "outfit_space", kind: "outfit", name: "화성 우주복", desc: "하얀 우주복", eggs: 200 },
  { id: "outfit_gyeseong", kind: "outfit", name: "계성면 본점 앞치마", desc: "본점 이름을 새긴 초록 앞치마", eggs: null, how: "매장에서만 받아요" },
  { id: "sign_wood", kind: "sign", name: "나무 간판", desc: "손으로 새긴 나무 간판", eggs: 150 },
  { id: "sign_neon", kind: "sign", name: "네온 간판", desc: "반짝이는 분홍 네온", eggs: 250 },
  { id: "sign_xmas", kind: "sign", name: "크리스마스 간판", desc: "전구를 두른 겨울 간판", eggs: null, how: "매장 겨울 행사에서 받아요" },
] as const satisfies readonly ShopItem[];

export type ItemId = (typeof ITEMS)[number]["id"];
export const ITEM_MAP = Object.fromEntries(ITEMS.map((i) => [i.id, i])) as Record<ItemId, ShopItem & { id: ItemId }>;
export const isItemId = (v: string): v is ItemId => Object.hasOwn(ITEM_MAP, v);

export interface Grant {
  eggs?: number;
  items?: Partial<Record<ItemId, number>>;
}

export interface Product {
  id: string;
  name: string;
  krw: number;
  grant: Grant;
  /** 계정마다 한 번만 살 수 있다. */
  once?: boolean;
  /** 스토어에는 등록하지만 앱 상점에는 보이지 않는다(매장 선물 코드 전용). */
  hidden?: boolean;
}

export const PRODUCTS = [
  { id: "starter_pack", name: "초보 사장 꾸러미", krw: 1100, grant: { eggs: 100, items: { golden_spatula: 2 } }, once: true },
  { id: "eggs_80", name: "황금알 한 판", krw: 1100, grant: { eggs: 80 } },
  { id: "eggs_450", name: "황금알 세 판", krw: 5500, grant: { eggs: 450 } },
  { id: "eggs_1000", name: "황금알 한 박스", krw: 11000, grant: { eggs: 1000 } },
  { id: "gift_regular", name: "단골 선물 상자", krw: 1100, grant: { eggs: 50, items: { golden_spatula: 1 } }, hidden: true },
  { id: "gift_apron", name: "계성면 본점 앞치마", krw: 1100, grant: { items: { outfit_gyeseong: 1 } }, hidden: true },
  { id: "gift_xmas", name: "크리스마스 간판", krw: 1100, grant: { items: { sign_xmas: 1 } }, hidden: true },
] as const satisfies readonly Product[];

export type ProductId = (typeof PRODUCTS)[number]["id"];
export const PRODUCT_MAP = Object.fromEntries(PRODUCTS.map((p) => [p.id, p])) as Record<ProductId, Product & { id: ProductId }>;
export const isProductId = (v: string): v is ProductId => Object.hasOwn(PRODUCT_MAP, v);

/** 날마다 한 번씩 받을 수 있는 보상. 서버는 이 목록과 날짜로만 지급하므로 하루 상한이 정해져 있다. */
export const DAILY_REWARDS = { taps: 5, upgrades: 5, group: 5 } as const;
export type DailyId = keyof typeof DAILY_REWARDS;

/** 계정마다 한 번씩 받는 보상. */
export const ONCE_REWARDS = {
  story_changnyeong: 10, story_busan: 10, story_seoul: 10, story_japan: 10, story_usa: 10, story_mars: 10, ending: 50,
  dex_changnyeong: 10, dex_busan: 10, dex_seoul: 10, dex_japan: 10, dex_usa: 10, dex_mars: 10,
} as const;
export type OnceId = keyof typeof ONCE_REWARDS;

/** 한국 날짜(YYYY-MM-DD). 미션은 한국 시간 0시에 바뀐다. */
export const kstDay = (ms: number): string => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
