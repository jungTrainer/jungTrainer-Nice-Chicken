/* IMP-08: scene, DOM references, renderers and input handlers. Business definitions live in core. */

/* [Boot splash block removed: was duplicated/broken] */

/* =========================================================
   나이스치킨 타이쿤 (최종 통합)
   - 사운드(WebAudio) + 설정 토글
   - 스폰 랜덤 체감(대기열 2x5 그리드) + 선택 손님 중앙 서빙 포인트
   - 문(우측 하단) + leaving 상태로 퇴장 연출
   - 배경: 매장 느낌(카운터/테이블/문)
   - 보스/알바 겹침 해결: 보스 상단, 알바 하단(Y 분리), 크기 소폭 축소
   - 유저 이름(최초 입력): 한글만, 10글자, 빈값 허용 / 헤더&인증서에 그대로 표시
   - 현재 기간 보상 v1 보존; 새 기간의 공용 스탬프/날짜형 혜택은 CouponPolicy 소유
   - 새 주간 올클 스탬프/veg와 인증서 중복 지급 방지
   - 인증서/쿠폰 사용 -> PIN(0000) + 로그 기록
   - 주간 인증서 "사용 처리" -> PIN 성공 시 주간 초기화 + 로그
   - 이행 전 주간은 기존 교환, 이후 정확한 자동 수익 기반 스탬프 구매
========================================================= */

/* Step 3-2A: SOUND/WebAudio moved to js/core/audio.js */

/* Step 3-4: static config/data moved to js/core/config.js */
// [추가] 배달 이동수단 데이터

// [전역 변수 추가]

// 화면에 지나가는 라이더 연출용
// 다음 배달 간격(ms)
// 배달 비주얼 누적(초)
// 다음 비주얼 라이더 생성 간격(초)

// --- [NEW] Level table auto-generation (up to 50) ---

/* --- [데이터] 가격 인플레이션 적용 --- */

/* --- [NEW] Regions (fixed order) --- */
/* --- [NEW] Regions (fixed order) --- */
// NOTE: 큰 수(조/경 단위) 때문에 Number 정밀도 한계가 있을 수 있으나, 게임 플레이 목적상 허용한다.

/* --- [로직] 가격 계산 (가게확장 + 전체연구 + 메뉴연구) --- */

// 입력 연결(화면 요소·패널·메뉴판·캔버스 터치)은 js/input/*.js로 옮겼다(main.js 앞에서 원래 순서대로 불러옴).
// 장면 동작(손님·서빙 연출·이벤트)은 js/scene/*.js로 옮겼다(main.js 다음에 불러옴).



// [추가] 온라인 주문(자동) 수익

/* --------------------
   Level up
-------------------- */

function fmtDuration(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분 ${s}초`;
  return `${s}초`;
}

// Step 2-10: claimOfflineBtn handled once in initDOMRefs().

// 장면 그리기(간판·매장·배경·손님/배달)는 js/render/*.js로 옮겼다.
/* --------------------
   Tick/Loop
-------------------- */
let acc = 0;
let last = performance.now();
let rAF_ID = null; // prevent loop duplication

function roundRect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r || 0, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function startGameLoop() {
  if (rAF_ID) cancelAnimationFrame(rAF_ID);
  acc = 0;
  last = performance.now();
  try {
    checkEndingCondition();
  } catch (e) {}
  rAF_ID = requestAnimationFrame(frame);
}
/* --------------------
   Global crash guard (no user-facing stack traces)
-------------------- */

// 연속 에러 카운터 추가

function frame(now) {
  const dt = Math.min(CONFIG.maxFrameDt, (now - last) / 1000);
  last = now;
  acc += dt;

  while (acc >= CONFIG.fixedStep) {
    try {
      tick(CONFIG.fixedStep);
      updateFloats(CONFIG.fixedStep);
      updateBossParticles(CONFIG.fixedStep);
    } catch (e) {
      console.error("tick error", e);
      if (
        !window.__lastTickErrAt ||
        Date.now() - window.__lastTickErrAt > 1500
      ) {
        window.__lastTickErrAt = Date.now();
        try {
          showToast("⚠️ 오류로 루프가 잠시 복구되었습니다. (콘솔 확인)");
        } catch (_) {}
      }
    }
    acc -= CONFIG.fixedStep;
  }
  try {
    render();
  } catch (e) {
    console.error("render error", e);
  }
  if (SessionOwner.canMutate()) state._lastFrameAt = Date.now();
  rAF_ID = requestAnimationFrame(frame);
}
// boss fx tick (never throws)
try {
  updateBoss(dt);
} catch (e) {}

/* ==========================================================
   ENDING (손주) 시스템
   - 조건: money >= ENDING_MONEY (100해)
   - 팝업: "나이스 치킨 게임의 엔딩 조건에 도달하였습니다. 엔딩을 보시겠습니까?"
   - 엔딩 사운드: END_SOUND.* 루핑, 엔딩 종료 시 페이드아웃
   - 엔딩 완료 보상: 로봇 손주(🤖) + 매출 50% + 손님 유입 50%
========================================================== */
// 999 무량대수(근사)

// condition check: called each frame

// bind buttons after DOM ready

/* --------------------
   Close settings
-------------------- */
// Splash (fast greeting)

function tick(dt) {
  if (!SessionOwner.canTick()) return;
  if (PwaRuntime.applying) return;
  markStateChanged("active-branch-tick");
  beginEffectBatch();
  try {
    // failsafe: prevent NaN accumulators
    if (!isFinite(state._spawnAcc)) state._spawnAcc = 0;
    if (!isFinite(state._autoServeAcc)) state._autoServeAcc = 0;
    if (!isFinite(state._saveAcc)) state._saveAcc = 0;
    if (!isFinite(state._eventCheckAcc)) state._eventCheckAcc = 0;
    // Valid decimal amounts survive every tick. Invalid external values cannot poison ledgers.
    for (const key of ["money", "todaySales", "totalSales"])
      if (!isMoney(state[key])) state[key] = 0;
    // online playtime accumulation
    if (state.play && typeof state.play.onlineSecTotal === "number")
      state.play.onlineSecTotal += dt;
    ensureMissionReset();
    CouponPolicy.maybeSettle();
    RepeatMissions.tick(dt);
    processPayroll();
    ensureResearchSlots();
    ensureStaffStats();

    state._eventCheckAcc += dt;
    if (state._eventCheckAcc >= CONFIG.eventCheckIntervalSec) {
      state._eventCheckAcc = 0;
      maybeTriggerEvent();
    }
    updateEvent();

    try {
      spawnLoop(dt);
    } catch (e) {
      console.error("spawn error", e);
    }
    updateOnlineAuto(dt);
    try {
      updateDelivery(dt, Date.now());
    } catch (e) {
      console.error("delivery error", e); /* 방치형 루프 중단 방지 */
    }
    try {
      moveCustomers(dt);
    } catch (e) {
      console.error("move error", e);
    }

    try {
      updateCustomers(dt);
    } catch (e) {
      console.error("customers error", e);
    }
    try {
      autoServe(dt);
    } catch (e) {
      console.error("autoserve error", e);
    }

    try {
      updateMissionsOnlineOnly();
    } catch (e) {
      console.error("missions error", e);
    }
    try {
      updateResearch();
    } catch (e) {
      console.error("research error", e);
    }
    Campaign.check();
    checkEndingCondition();

    state._saveAcc += dt;
    if (state._saveAcc >= CONFIG.autosaveSec) {
      state._saveAcc = 0;
      if (_saveDirty) save(true);
    }

    updateUI();
  } finally {
    endEffectBatch();
  }
}

