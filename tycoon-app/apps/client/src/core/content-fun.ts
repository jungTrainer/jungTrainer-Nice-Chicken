// 손님, 라이벌, 비법 카드. 이름과 대사는 모두 이 게임을 위해 새로 지었다.
// 늘릴 때는 줄을 더하고 그림(g_, v_)을 tools/art/build.py에 그린다. 그림이 빠지면 테스트가 실패한다.
import type { OnceId } from "@nice/shared";
import { REGIONS } from "./content.ts";

export const FUN = {
  /** full: 게이지를 채우는 데 드는 누르기 수 */
  fever: { full: 150, ms: 10_000, cardMs: 5_000, mult: 5, perSpark: 10, perGroup: 40 },
  /** 황금 조각: 튀어오른 동안 직접 누르면 mult배 */
  spark: { mult: 20, pieces: 3, lifeMs: 1_700, gap: [4_500, 8_500], firstMs: 12_000 },
  hen: { firstMs: 100_000, minMs: 100_000, maxMs: 170_000, lifeMs: 8_000, hits: 5, hitMult: 10, rewardMult: 60 },
  guest: {
    need: { common: 10, rare: 15, star: 22 }, tip: { common: 1, rare: 3, star: 8 }, stayMs: { rare: 16_000, star: 20_000 },
    starPct: 1.2, rarePct: 7, gapMs: 500, helpMs: 1_300,
  },
  /** 도감 별: 처음, 20번, 100번. 별 하나에 버는 돈 전부 +1% */
  dexSteps: [1, 20, 100] as number[],
  dexPermille: 10,
  /** 이긴 라이벌 하나에 버는 돈 전부 +10%. 가게를 물려줘도 남는다. */
  trophyPermille: 100,
  battle: { ms: 30_000, countdownMs: 3_000, sparkGap: [900, 2_400], sparkPoints: 8, rewardMult: 150, ease: 0.88, minEase: 0.45 },
} as const;

export type Tier = "common" | "rare" | "star";
export interface Guest { id: string; region: number; tier: Tier; name: string; line: string }
const g = <const I extends string>(id: I, region: number, tier: Tier, name: string, line: string) => ({ id, region, tier, name, line });
export const GUESTS = [
  g("farmer", 0, "common", "마늘밭 이장님", "마늘은 우리 밭 걸로 썼제?"),
  g("student", 0, "common", "시험 끝난 중학생", "오늘 시험 망했어요. 두 마리요!"),
  g("hiker", 0, "rare", "화왕산 등산객", "내려오는 길엔 무조건 치킨이지."),
  g("ibis", 0, "star", "우포늪 따오기", "따옥. (맛있다는 뜻)"),
  g("surfer", 1, "common", "해운대 서퍼", "파도보다 치킨이 급해요."),
  g("auntie", 1, "common", "시장 아지매", "마, 한 마리 더 싸라!"),
  g("cheerer", 1, "rare", "야구장 응원단장", "치킨! 치킨! 튀! 겨! 라!"),
  g("seal", 1, "star", "길 잃은 물개", "꺽꺽! (한 마리 더)"),
  g("coder", 2, "common", "야근하는 개발자", "버그는 내일 잡을게요."),
  g("courier", 2, "common", "택배 기사님", "3분 안에 먹고 갈게요."),
  g("streamer", 2, "rare", "먹방 방송인", "소리부터 들어 보세요. 바삭!"),
  g("actor", 2, "star", "이름을 숨긴 배우", "아무도 못 알아보겠죠?"),
  g("chef", 3, "common", "라멘집 사장님", "비법 좀… 아, 아닙니다."),
  g("artist", 3, "common", "마감 앞둔 만화가", "마감까지 두 조각 남았어요."),
  g("wrestler", 3, "rare", "배고픈 스모 선수", "열 마리부터 시작하죠."),
  g("cat", 3, "star", "행운의 고양이", "야옹. 손님 데려왔다냥."),
  g("driver", 4, "common", "노란 택시 기사", "여기 잠깐 세워도 돼요?"),
  g("singer", 4, "common", "뮤지컬 지망생", "치키이인~ 오, 치키이인~"),
  g("investor", 4, "rare", "양복 입은 투자자", "이 가게, 통째로 얼마죠?"),
  g("squirrel", 4, "star", "공원 다람쥐", "찍! (도토리로 계산)"),
  g("astronaut", 5, "common", "산소 배달원", "산소보다 이게 먼저예요."),
  g("potato", 5, "common", "화성 감자 농부", "감자튀김은 내가 대지."),
  g("robot", 5, "rare", "탐사 로봇", "삐빅. 바삭함 99.9%."),
  g("alien", 5, "star", "초록 외계인", "우리 별에도 지점 내 줘."),
] as const satisfies readonly Guest[];
export type GuestId = (typeof GUESTS)[number]["id"];
export const dexReward = (region: number): OnceId => `dex_${REGIONS[region]!.id}` as OnceId;

/** goal: 30초 안에 넘어야 하는 점수. 한 번 누르면 1점, 콤보와 황금 조각으로 더 번다. */
export const RIVALS = [
  { id: "duck", name: "꽥사장", shop: "골목 끝 오리구이집", goal: 70, hello: "오리가 닭보다 낫지. 꽥!", win: "꽥… 인정한다. 네 치킨, 바삭하더라." },
  { id: "gull", name: "끼룩선장", shop: "바닷가 새우튀김집", goal: 90, hello: "바다에선 튀김도 내가 빠르다!", win: "끼룩. 내 손님들까지 다 네 줄에 섰잖아." },
  { id: "pigeon", name: "구구이사", shop: "빌딩 1층 프랜차이즈", goal: 108, hello: "매뉴얼대로 튀기면 제가 이깁니다.", win: "구구… 매뉴얼에 손맛은 없었습니다." },
  { id: "fox", name: "바삭여우", shop: "골목 튀김 명가", goal: 126, hello: "나는 소리만 들어도 온도를 알지.", win: "방금 그 소리… 내가 졌어." },
  { id: "eagle", name: "윙대표", shop: "대로변 왕날개집", goal: 144, hello: "크기는 곧 힘이다!", win: "작은 가게가 이렇게 뜨거울 줄이야." },
  { id: "octopus", name: "꾸물 8호", shop: "분화구 자동 튀김소", goal: 162, hello: "팔이 여덟 개다. 상대가 되겠나?", win: "팔 여덟 개로도 두 손을 못 이겼다." },
] as const;

export const CARDS = [
  { id: "strong_arm", name: "무쇠 팔", desc: "누를 때 버는 돈 2배", kind: "손맛" },
  { id: "long_combo", name: "멈추지 않는 손", desc: "콤보가 2초 더 이어지고, 200콤보부터 3배", kind: "손맛" },
  { id: "hot_fever", name: "불같은 성격", desc: "피버가 5초 더 길어짐", kind: "손맛" },
  { id: "sharp_eye", name: "바삭 감별사", desc: "황금 조각을 누르면 3배 더", kind: "손맛" },
  { id: "quick_family", name: "손발 척척", desc: "가족이 버는 돈 2배", kind: "가족" },
  { id: "night_shift", name: "불 켜진 가게", desc: "쉬는 동안 버는 돈 2배", kind: "가족" },
  { id: "scholar", name: "공부하는 사장", desc: "연구 시간이 절반", kind: "가족" },
  { id: "bargain", name: "시장 단골", desc: "메뉴 올리는 값 25% 할인", kind: "가족" },
  { id: "party_host", name: "잔치 전문", desc: "단체 주문 보상 3배", kind: "손님" },
  { id: "famous", name: "입소문", desc: "특별한 손님이 2배 자주 옴", kind: "손님" },
  { id: "big_tip", name: "넉살 좋은 사장", desc: "손님이 주는 팁 2배", kind: "손님" },
  { id: "hen_friend", name: "황금닭 단짝", desc: "황금닭이 더 자주 오고 보상 2배", kind: "손님" },
] as const;
export type CardId = (typeof CARDS)[number]["id"];
