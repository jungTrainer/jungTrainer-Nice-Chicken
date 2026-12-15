// 터치 효과 상태(_fxState 첫 초기값)·클릭 배율과 캔버스 터치 입력.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// index.html에서 원래 코드 순서대로(dom-refs → panels → menu → canvas) main.js 앞에 불러온다.

/* --------------------
   Family staff: shared training/career income, branch-local hiring.
-------------------- */

// 👇👇👇 여기서부터 잃어버린 함수 복구 코드! 복사해서 끼워 넣게! 👇👇👇

// ==========================================
// [NEW] 글로벌 이펙트 및 헬퍼 함수
// ==========================================
window._fxState = {
  boss: { lastClick: 0, taps: 0, buffUntil: 0, buffCount: 0, buffDate: "" },
  staffs: {},
  speech: { type: null, key: null, msg: "", until: 0 },
};

function isGlobalBuffActive(excludeKey) {
  const now = Date.now();
  if (excludeKey !== "boss" && window._fxState.boss.buffUntil > now)
    return true;
  for (const key in window._fxState.staffs) {
    if (key !== excludeKey && window._fxState.staffs[key].buffUntil > now)
      return true;
  }
  return false;
}

function getClickScale(lastClickTime) {
  const now = Date.now();
  const elapsed = now - lastClickTime;
  // 100ms 내에 20% 축소 -> 200ms까지 10% 확대 -> 300ms 원상복구 (완벽한 텐션!)
  if (elapsed < 100) return 1.0 - (elapsed / 100) * 0.2;
  else if (elapsed < 200) return 0.8 + ((elapsed - 100) / 100) * 0.3;
  else if (elapsed < 300) return 1.1 - ((elapsed - 200) / 100) * 0.1;
  else return 1.0;
}

// 0~10 level curve: small gains until 4, big gains from 5+

/* --------------------
   Research
-------------------- */

// [NEW] 인테리어(벽지/바닥) 팔레트 (브랜치별 deco가 있으면 drawBackground에서 우선 적용)


function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const clientX =
    e.touches && e.touches.length > 0 ? e.touches[0].clientX : e.clientX;
  const clientY =
    e.touches && e.touches.length > 0 ? e.touches[0].clientY : e.clientY;

  // [핵심] 화면 크기와 캔버스 내부 해상도의 비율 차이를 계산해서 터치 좌표 보정
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  return {
    x: (clientX - rect.left) * scaleX,
    y: (clientY - rect.top) * scaleY,
  };
}

function onCanvasDown(e) {
  if (!SessionOwner.canMutate()) return false;
  if (
    document.querySelector(".panel.on") ||
    document.querySelector(".dim.on")
  ) {
    return;
  }

  e.preventDefault();
  // 사운드 잠금 해제 및 BGM 시작 (사용자 경험 보장)
  if (typeof unlockAudioOnce === "function") unlockAudioOnce();
  if (typeof startBGM === "function") startBGM();

  const p = getCanvasPoint(e);

  // 1. 사장님 판정 (hitY 기준)
  const b = bossCenter();
  if (hitCircle(p.x, p.y, b.x, b.hitY || b.y, b.r)) {
    triggerBossFX();
    try {
      if (typeof bossBurst === "function")
        bossBurst(b.x, b.y - 30, 10 + Math.floor(Math.random() * 14));
    } catch (e) {}
    if (typeof sfxTick === "function") sfxTick();
    return; // 사장님 눌렸으면 여기서 종료
  }

  // 2. 알바생 판정 (반복문으로 모든 알바생 검사)
  const staffs = staffCenters();
  for (const s of staffs) {
    if (hitCircle(p.x, p.y, s.x, s.hitY || s.y, s.r)) {
      triggerStaffFX(s.key);
      // 알바생 터치 텍스트 효과 (💥 이모지 대신 텍스트로 변경 가능)
      floatText("👍", s.x, s.y - 60, "#FFD700");
      if (typeof sfxTick === "function") sfxTick();
      return; // 알바생 눌렸으면 여기서 종료
    }
  }

  // 3. 손님 판정 (캐릭터들이 안 눌렸을 때만 실행)
  const c = pickCustomerAt(p.x, p.y);
  if (c && c.state !== "leaving") {
    selectCustomer(c.id);
    floatText("주문 확인!", c.x, c.y - 60, "#2EC4B6");
    if (typeof sfxTick === "function") sfxTick();
    if (typeof updateUI === "function") updateUI();
  }
}
