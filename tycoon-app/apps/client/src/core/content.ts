// 게임 내용과 수치. 새 메뉴·가족·지점은 여기에 줄만 더하면 화면과 계산에 함께 반영된다.
// 이름, 가족, 지점, 이야기 문장은 기존 웹 게임(js/core/config.js, content.js, ending.js)에서 가져왔다.
import type { OnceId } from "@nice/shared";

export const BALANCE = {
  /** 한 번 누를 때 콤보가 이어지는 시간 */
  comboWindowMs: 1500,
  /** [콤보 수, 배율(1000 = 1배)] */
  comboTiers: [[0, 1000], [20, 1200], [50, 1500], [100, 2000]] as const,
  /** 손가락 여러 개를 써도 1초에 이만큼만 인정한다(자동 클릭 방지). */
  maxTapsPerSec: 20,
  /** 한 번 누를 때 더해지는 가족 초당 수익의 비율(1000 = 100%) */
  tapShareOfAuto: 50,
  menuCostGrowth: 1230,
  fryerCostBase: 400_000n,
  fryerCostGrowth: 2700,
  staffCostGrowth: 1330,
  /** 메뉴와 가족은 이 레벨에 닿을 때마다 2배 */
  milestones: [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500],
  maxLevel: 500,
  rush: { ms: 30_000, tapsPerSec: 10, cooldownMs: 240_000 },
  jackpot: { mult: 100, cooldownMs: 420_000 },
  spatula: { ms: 1_800_000, permille: 3000 },
  fridgeMs: 7_200_000,
  offlineMaxMs: 8 * 3_600_000,
  offlinePermille: 500,
  offlineMinMs: 60_000,
  group: {
    firstMs: 240_000, minMs: 120_000, maxMs: 180_000, afterDialogMs: 1_500, eachMult: 10, clearMult: 50,
    kinds: {
      normal: { orders: 5, timeMs: 20_000, showMs: 0, permille: 1000 },
      memory: { orders: 5, timeMs: 20_000, showMs: 3_500, permille: 2000 },
      speed: { orders: 9, timeMs: 15_000, showMs: 0, permille: 1500 },
    },
  },
  legacyPermille: 3000,
  daily: { taps: 500, upgrades: 20, group: 2 },
} as const;

export const MENUS = [
  { id: "fried", name: "후라이드", piece: 1_500n, cost: 30_000n, region: 0 },
  { id: "yang", name: "양념치킨", piece: 2_800n, cost: 300_000n, region: 0 },
  { id: "soy_hot", name: "간장매운맛", piece: 4_500n, cost: 30_000_000n, region: 0 },
  { id: "boneless_feet", name: "뼈없는닭발", piece: 15_000n, cost: 15_000_000_000n, region: 1 },
  { id: "roast", name: "바베큐", piece: 35_000n, cost: 1_200_000_000_000n, region: 1 },
  { id: "garlic_roast", name: "마늘통구이", piece: 65_000n, cost: 400_000_000_000_000n, region: 2 },
  { id: "gizzard_s", name: "황금닭똥집", piece: 250_000n, cost: 1_000_000_000_000_000_000n, region: 3 },
  { id: "doritang", name: "궁중도리탕", piece: 800_000n, cost: 1_000_000_000_000_000_000_000n, region: 4 },
  { id: "buldak", name: "지옥불닭", piece: 3_000_000n, cost: 200_000_000_000_000_000_000_000n, region: 5 },
] as const;
export type MenuId = (typeof MENUS)[number]["id"];

/** rate: 레벨 1일 때 1초에 튀기는 조각 수 × 1000 */
export const STAFF = [
  { id: "neighbor", name: "남편", role: "주문표 정리", rate: 500, cost: 6_000_000n, region: 0, perk: "누를 때 버는 돈 +30%",
    lines: ["여보~ 치맥 한잔?", "안주 죽이네~", "노래방 고고?"],
    story: "남편은 주문표를 나란히 놓았다. 빠른 손보다 서로의 순서를 아는 일이 먼저였다." },
  { id: "ato", name: "아토", role: "배달 길잡이", rate: 1_500, cost: 500_000_000n, region: 0, perk: "단체 주문 보상 +50%",
    lines: ["멍멍!", "왈왈!!", "헥헥!"],
    story: "아토가 골목 입구에 앉았다. 가족은 그곳에서 배달 가방과 오늘의 안부를 함께 건넸다." },
  { id: "daughter1", name: "첫째딸", role: "온라인 창구", rate: 5_000, cost: 120_000_000_000n, region: 1, perk: "쉬는 동안 버는 돈 +20%",
    lines: ["배고파 밥 줘!", "내 옷 어때?", "나 이거 사줘!"],
    story: "첫째딸은 휴대폰을 내려놓지 않았다. 이번에는 손님이 기다리는 답장을 쓰고 있었다." },
  { id: "daughter2", name: "둘째딸", role: "대기 안내", rate: 18_000, cost: 150_000_000_000_000n, region: 2, perk: "콤보가 1초 더 이어짐",
    lines: ["행복한 우리집", "고생했어 여보!", "사랑해요~"],
    story: "둘째딸은 기다리는 손님에게 이름을 물었다. 번호가 아닌 이름으로 불리자 표정이 누그러졌다." },
  { id: "soninlaw", name: "둘째사위", role: "포장 품질", rate: 70_000, cost: 400_000_000_000_000_000n, region: 3, perk: "가족이 버는 돈 +30%",
    lines: ["장인어른 최고!", "가족을 위하여!", "힘이 납니다!"],
    story: "사위는 포장끈을 다시 묶었다. 먼 길에서도 처음의 온기를 전하고 싶었다." },
  { id: "grandson", name: "손자", role: "메뉴 기록", rate: 300_000, cost: 400_000_000_000_000_000_000n, region: 4, perk: "버는 돈 전부 +20%",
    lines: ["음메~", "딸기!", "블루베리!"],
    story: "손주는 할머니 옆에서 메뉴 이름을 적었다. 숫자 사이에는 가족이 함께 보낸 날들이 남았다." },
] as const;
export type StaffId = (typeof STAFF)[number]["id"];
export const STAFF_STORY_LEVEL = 10;
export const STAFF_PERK_LEVEL = 20;
export const STAFF_TRIPLE_LEVEL = 30;

/** permille: 그 지점을 열면 전체 수익에 곱해지는 배율 / goal: 그 지점에서 벌어야 이야기가 끝나는 금액 */
export const REGIONS = [
  { id: "changnyeong", name: "창녕 본점", cost: 0n, permille: 1000, goal: 2_000_000_000n, title: "골목에서 시작한 한 끼",
    arrival: "할머니가 첫 간판을 닦았다. 작은 창녕 골목에서 오늘의 손님 한 명을 기억하는 가게가 시작됐다.",
    growth: "단골이 친구를 데려왔다. 간판은 그대로였지만 가족이 함께 지켜 온 식탁은 조금 더 넓어졌다." },
  { id: "busan", name: "부산 해운대", cost: 3_000_000_000n, permille: 4000, goal: 8_000_000_000_000n, title: "파도 소리와 저녁 주문",
    arrival: "바다에서 돌아온 손님이 저녁을 찾았다. 부산 지점은 여행의 마지막 한 끼를 맡게 됐다.",
    growth: "관광객이 떠난 뒤에도 이웃은 남았다. 가족은 창가의 자리와 포장 가방 사이에서 부산의 하루를 배웠다." },
  { id: "seoul", name: "서울 강남", cost: 2_500_000_000_000n, permille: 6000, goal: 30_000_000_000_000_000n, title: "늦은 퇴근길의 불빛",
    arrival: "서울의 불은 쉽게 꺼지지 않았다. 가족은 바쁜 손님에게 짧은 휴식 한 끼를 건네기로 했다.",
    growth: "점심 손님과 야근 손님이 서로 다른 시간에 찾아왔다. 가게는 빠른 주문과 편한 자리 중 무엇을 먼저 챙길지 배웠다." },
  { id: "japan", name: "일본 도쿄", cost: 20_000_000_000_000_000n, permille: 8000, goal: 60_000_000_000_000_000_000n, title: "낯선 거리, 익숙한 온기",
    arrival: "도쿄의 낯선 간판 사이에 가족의 메뉴가 걸렸다. 말이 달라도 정성껏 건넨 한 끼는 알아볼 수 있었다.",
    growth: "손님이 메뉴 이름을 천천히 따라 읽었다. 가족은 익숙한 맛을 지키면서 새로운 동네의 속도에 귀를 기울였다." },
  { id: "usa", name: "미국 뉴욕", cost: 10_000_000_000_000_000_000n, permille: 10000, goal: 80_000_000_000_000_000_000_000n, title: "서로 다른 하루가 만나는 곳",
    arrival: "뉴욕에서는 각자의 점심시간이 달랐다. 가족은 다양한 하루가 만나는 작은 식탁을 펼쳤다.",
    growth: "서로 다른 언어로 같은 메뉴를 주문했다. 가족은 더 크게 외치는 대신 정확히 듣고 포장하는 방법을 배웠다." },
  { id: "mars", name: "화성 기지", cost: 10_000_000_000_000_000_000_000n, permille: 12000, goal: 16_000_000_000_000_000_000_000_000n, title: "붉은 별의 식탁",
    arrival: "화성 기지의 문이 열렸다. 먼 별에서도 가족이 가장 먼저 꺼낸 것은 계산기가 아닌 식탁이었다.",
    growth: "기지의 긴 하루가 끝나면 사람들이 모였다. 가장 먼 지점까지 왔어도 서로를 기다리는 마음은 창녕의 골목과 같았다." },
] as const;
export type RegionId = (typeof REGIONS)[number]["id"];
export const storyReward = (i: number): OnceId => `story_${REGIONS[i]!.id}` as OnceId;

export const RESEARCH = [
  { id: "secret_sauce", name: "비법 소스", desc: "버는 돈 전부", unit: "+10%", per: 100, baseMs: 180_000 },
  { id: "crispy", name: "바삭함 강화", desc: "누를 때 버는 돈", unit: "+15%", per: 150, baseMs: 120_000 },
  { id: "training", name: "직원 교육", desc: "가족이 버는 돈", unit: "+15%", per: 150, baseMs: 150_000 },
  { id: "menu_board", name: "메뉴판 개선", desc: "단체 주문 보상", unit: "+20%", per: 200, baseMs: 120_000 },
  { id: "fresh_oil", name: "기름 관리", desc: "쉬는 동안 버는 돈", unit: "+10%", per: 100, baseMs: 150_000 },
] as const;
export type ResearchId = (typeof RESEARCH)[number]["id"];
export const RESEARCH_MAX = 10;
export const RESEARCH_TIME_GROWTH = 1600;
/** 연구는 세 번째 메뉴를 연 뒤 시작한다. */
export const RESEARCH_MENU_INDEX = 2;

export const ENDING = [
  { who: "할머니", text: "할미가 힘들어도 괜찮다.\n우리 손주 웃는 것만 보면 피로가 싹 가시니까." },
  { who: "", text: "주방의 열기 속에서\n너는 그렇게 무럭무럭 자랐단다." },
  { who: "할머니", text: "어마나… 세월 참 빠르기도 하지.\n우리 손주가 벌써 이렇게 컸구나." },
  { who: "손주", text: "할머니, 그동안 정말 고생 많으셨어요.\n이제는 제가 할머니를 제일 행복하게 해드릴게요." },
  { who: "할머니", text: "그래… 우리 손주 가는 길인데 할미가 응원해야지.\n조심히 다녀오렴." },
  { who: "손주", text: "금방 돌아올게요. 사랑해요!" },
  { who: "", text: "할머니와 손주의 이야기는 계속됩니다." },
] as const;
