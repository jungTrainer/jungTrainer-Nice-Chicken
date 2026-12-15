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

/* --------------------
   DOM refs (Variables)
-------------------- */
// UI Elements
let elMoney, elRep, elLvl, elToday, elTotal, elSelected, elUserName;
let toast, menuGrid;
let modalOffline, offlineEarn, offlineTime;
let upgList,
  resList,
  dailyList,
  weeklyList,
  weeklyStampRow,
  dailyStampRow,
  misGuide,
  weeklyNote;
let eventBanner, eventMsg, eventTimer;
let resStatus, resBar;
let uiDrinkCoupons2,
  uiVegCoupons2,
  benefitLogList,
  uiMoney2,
  uiExchangeCnt,
  certStatus;

// Modals
let modalProfile, modalSettings, modalPin, modalCoupons, modalExchange;
let nameInput, pinInput;

// Share / download (optional UI)
let sharePreview, downloadLink;

// Buttons
let toggleSoundBtn,
  saveNameBtn,
  claimOfflineBtn,
  openCouponsBtn,
  closeCouponsBtn,
  useDrinkCouponBtn,
  useVegCouponBtn,
  useCertDrinkBtn;
let openExchangeBtn,
  closeExchangeBtn,
  doExchangeBtn,
  makeCardBtn,
  clearLogBtn,
  pinOkBtn,
  pinCancelBtn;
let forceSaveBtn, resetAllBtn, closeSettingsBtn;

/* --------------------
   initDOMRefs: 모든 HTML 요소 연결 및 버튼 기능 설정
-------------------- */
function initDOMRefs() {
  if (window.gameInputsBound) return;
  window.gameInputsBound = true;
  // 1. 기본 UI 연결
  elMoney = document.getElementById("uiMoney");
  elRep = document.getElementById("uiRep");
  elLvl = document.getElementById("uiLvl");
  window.uiXpFill = document.getElementById("uiXpFill");
  const lvlPill = document.getElementById("lvlPill");
  if (lvlPill) {
    lvlPill.addEventListener("click", () => {
      const mul = 1 + (Number(state.level) || 0) * 0.1;
      showToast(`매장 레벨 효과: 전체 매출 x${mul.toFixed(2)}`);
    });
  }
  elToday = document.getElementById("uiToday");
  elTotal = document.getElementById("uiTotal");
  elSelected = document.getElementById("uiSelected");
  elUserName = document.getElementById("uiUserName");

  // Mission summary UI (top)
  uiVegCoupons = document.getElementById("uiVegCoupons");
  uiDrinkCoupons = document.getElementById("uiDrinkCoupons");
  uiDailyStampText = document.getElementById("uiDailyStampText");
  uiWeeklyStampText = document.getElementById("uiWeeklyStampText");

  // Stamp summary UI (panels)
  stampCountText = document.getElementById("stampCountText");
  stampRow = document.getElementById("stampRow");

  toast = document.getElementById("toast");
  menuGrid = document.getElementById("menuGrid");

  // 2. 모달 및 패널 연결
  modalOffline = document.getElementById("modalOffline");
  offlineEarn = document.getElementById("offlineEarn");
  offlineTime = document.getElementById("offlineTime");

  modalProfile = document.getElementById("modalProfile");
  modalSettings = document.getElementById("modalSettings");
  modalPin = document.getElementById("modalPin");
  modalCoupons = document.getElementById("modalCoupons");
  modalExchange = document.getElementById("modalExchange");

  nameInput = document.getElementById("nameInput");
  pinInput = document.getElementById("pinInput");

  upgList = document.getElementById("upgList");
  resList = document.getElementById("resList");
  dailyList = document.getElementById("dailyList");
  weeklyList = document.getElementById("weeklyList");
  dailyStampRow = document.getElementById("dailyStampRow");
  weeklyStampRow = document.getElementById("weeklyStampRow");
  weeklyNote = document.getElementById("weeklyNote");
  misGuide = document.querySelector("#panel-mis .note");

  eventBanner = document.getElementById("eventBanner");
  eventMsg = document.getElementById("eventMsg");
  eventTimer = document.getElementById("eventTimer");

  resStatus = document.getElementById("resStatus");
  resBar = document.getElementById("resBar");

  uiDrinkCoupons2 = document.getElementById("uiDrinkCoupons2");
  uiVegCoupons2 = document.getElementById("uiVegCoupons2");
  benefitLogList = document.getElementById("benefitLogList");
  uiMoney2 = document.getElementById("uiMoney2");
  uiExchangeCnt = document.getElementById("uiExchangeCnt");
  certStatus = document.getElementById("certStatus");

  // Optional share UI
  sharePreview = document.getElementById("sharePreview");
  downloadLink = document.getElementById("downloadLink");

  // 3. 버튼 연결
  toggleSoundBtn = document.getElementById("toggleSound");
  saveNameBtn = document.getElementById("saveName");
  claimOfflineBtn = document.getElementById("claimOffline");

  openCouponsBtn = document.getElementById("openCoupons");
  closeCouponsBtn = document.getElementById("closeCoupons");
  useDrinkCouponBtn = document.getElementById("useDrinkCoupon");
  useVegCouponBtn = document.getElementById("useVegCoupon");
  useCertDrinkBtn = document.getElementById("useCertDrink");

  openExchangeBtn = document.getElementById("openExchange");
  closeExchangeBtn = document.getElementById("closeExchange");
  doExchangeBtn = document.getElementById("doExchange");

  makeCardBtn = document.getElementById("makeCard");
  clearLogBtn = document.getElementById("clearLog");
  pinOkBtn = document.getElementById("pinOk");
  pinCancelBtn = document.getElementById("pinCancel");

  forceSaveBtn = document.getElementById("forceSave");
  resetAllBtn = document.getElementById("resetAll");
  closeSettingsBtn = document.getElementById("closeSettings");

  // 4. 이벤트 리스너 연결 (변수가 연결된 후 실행되어야 안전함)
  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener(
      "click",
      () => modalSettings && modalSettings.classList.remove("on"),
    );
  }

  if (forceSaveBtn) {
    forceSaveBtn.addEventListener("click", () => {
      const ok = save(true);
      if (ok) CouponPolicy.maybeSettle(true);
      showToast(
        ok ? "저장 완료" : "저장 실패! 브라우저 저장 공간을 확인하세요.",
      );
    });
  }
  if (resetAllBtn) {
    resetAllBtn.addEventListener("click", () => {
      if (confirm("게임 진행과 기존 무기한 쿠폰을 초기화할까요? 새 정책의 날짜형 쿠폰·스탬프·발급/사용 한도는 보존합니다.")) {
        resetGame();
      }
    });
  }

  if (toggleSoundBtn) {
    toggleSoundBtn.addEventListener("click", () => {
      unlockAudioOnce();
      const next = !state.soundOn;
      state.soundOn = next;
      setSoundEnabled(next);
      toggleSoundBtn.textContent = next ? "ON" : "OFF";
      sfxTick();
      markStateChanged("input-action");
      save(true);
    });
  }

  if (openCouponsBtn) {
    openCouponsBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      CouponPolicy.presentation.mount(true);
      if (modalCoupons) modalCoupons.classList.add("on");
      renderCoupons();
    });
  }

  if (openExchangeBtn) {
    openExchangeBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      if (modalExchange) modalExchange.classList.add("on");
      renderExchange();
    });
  }

  if (closeCouponsBtn) {
    closeCouponsBtn.addEventListener(
      "click",
      () => modalCoupons && modalCoupons.classList.remove("on"),
    );
  }
  if (closeExchangeBtn) {
    closeExchangeBtn.addEventListener(
      "click",
      () => modalExchange && modalExchange.classList.remove("on"),
    );
  }

  if (clearLogBtn) {
    clearLogBtn.addEventListener("click", () => {
      if (confirm("혜택 내역을 정리할까요? (로그만 삭제)")) {
        const committed = BenefitService.commit(() => { state.benefitsLog = []; });
        renderCoupons();
        showToast(committed ? "기록 정리 완료. 방문 제공 상태는 보존됩니다." : "저장 실패. 기록을 보존했습니다.");
      }
    });
  }

  document.getElementById("startVisitChallenge")?.addEventListener("click", () => RepeatMissions.startChallenge());
  document.getElementById("startServiceVisit")?.addEventListener("click", () => BenefitService.startVisit());
  document.getElementById("showStaffCoupon")?.addEventListener("click", () => {
    document.getElementById("staffCouponView").hidden = false;
    document.getElementById("couponHistory").open = true;
    BenefitService.render();
    document.getElementById("staffCouponView").focus();
  });
  document.getElementById("hideStaffCoupon")?.addEventListener("click", () => {
    document.getElementById("staffCouponView").hidden = true;
    document.getElementById("showStaffCoupon").focus();
  });

  document.getElementById("openGameGuide")?.addEventListener("click", () => {
    document.getElementById("modalGameGuide").classList.add("on");
  });

  for (const mode of Object.keys(CAMPAIGN_MODES))
    document.getElementById("chooseMode-" + mode)?.addEventListener("click", () => Campaign.choose(mode));
  document.getElementById("campaignRegions")?.addEventListener("click", event => {
    const button = event.target.closest("[data-campaign-region]");
    if (button) Campaign.showRegion(button.dataset.campaignRegion);
  });
  document.getElementById("completeRegionEnding")?.addEventListener("click", () => Campaign.complete());
  document.getElementById("closeRegionEnding")?.addEventListener("click", () => Campaign.close());

  // PIN 입력 관련
  if (pinCancelBtn) {
    pinCancelBtn.addEventListener("click", () => {
      if (modalPin) modalPin.classList.remove("on");
      if (pinResolver) {
        pinResolver(false);
        pinResolver = null;
      }
    });
  }
  if (pinOkBtn) {
    pinOkBtn.addEventListener("click", () => {
      const ok = pinInput && pinInput.value === CONFIG.pin;
      if (modalPin) modalPin.classList.remove("on");
      if (pinResolver) {
        pinResolver(ok);
        pinResolver = null;
      }
    });
  }
  if (pinInput)
    pinInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && pinOkBtn) pinOkBtn.click();
    });

  // 이름 저장
  if (saveNameBtn) {
    saveNameBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      const v = ((nameInput && nameInput.value) || "").trim();
      if (!isHangulOnly(v)) {
        showToast("한글만, 최대 10글자까지 가능해요.");
        sfxWrong();
        return;
      }
      const committed = BenefitService.commit(() => {
        state.profile.name = v;
        CouponPolicy.completeWelcome();
      });
      if (!committed) { showToast("저장 실패. 안내와 웰컴 지급 상태를 유지합니다. 다시 시도해 주세요."); return; }
      if (modalProfile) modalProfile.classList.remove("on");
      updateUI();
      showToast("이름 저장 완료");
      sfxConfirm();
    });
  }

  // 오프라인 수익 수령
  if (claimOfflineBtn) {
    claimOfflineBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      claimOfflineReward();
    });
  }

  // 인증서 및 쿠폰 사용
  if (makeCardBtn) {
    makeCardBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      generateWeeklyCertificate();
    });
  }
  if (useCertDrinkBtn) {
    useCertDrinkBtn.addEventListener("click", () => useCoupon("drink", { certificate: true }));
  }

  if (useDrinkCouponBtn) {
    useDrinkCouponBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      useCoupon("drink");
    });
  }
  if (useVegCouponBtn) {
    useVegCouponBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      useCoupon("veg");
    });
  }

  if (doExchangeBtn) {
    doExchangeBtn.addEventListener("click", () => {
      unlockAudioOnce();
      startBGM();
      CouponPolicy.exchange(doExchangeBtn.dataset.cost);
    });
  }

  const openMapBtn = document.getElementById("openMap");
  const modalExpansionEl = document.getElementById("modalExpansion");
  if (openMapBtn) {
    openMapBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioOnce();
      startBGM();
      if (modalExpansionEl) modalExpansionEl.classList.add("on");
      renderMapUI();
    });
  }

  const mapGoBtn = document.getElementById("mapGo");
  if (mapGoBtn) {
    mapGoBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioOnce();
      startBGM();
      const id = state.mapSelected || state.regionId;
      if (typeof BranchManager !== "undefined" && BranchManager.move)
        BranchManager.move(id);
    });
  }

  const mapUnlockBtn = document.getElementById("mapUnlock");
  if (mapUnlockBtn) {
    mapUnlockBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudioOnce();
      startBGM();
      if (typeof BranchManager !== "undefined" && BranchManager.unlockNext)
        BranchManager.unlockNext();
    });
  }

  const mapWrapEl = document.getElementById("mapWrap");
  if (mapWrapEl) {
    mapWrapEl.addEventListener("click", (e) => {
      const node = e.target.closest('.map-node[data-action="select-region"]');
      if (!node || !mapWrapEl.contains(node)) return;
      const id = node.dataset.regionId;
      if (!id) return;
      const command = e.target.closest("[data-map-command]");
      if (command?.disabled) return;
      state.mapSelected = id;
      markStateChanged("map-selection");
      renderMapUI();
      if (command) {
        e.preventDefault();
        e.stopPropagation();
        // Reuse the existing toolbar handlers; selecting a card alone never buys or moves.
        if (command.dataset.mapCommand === "move") document.getElementById("mapGo").click();
        else if (id === getNextRegion().id) document.getElementById("mapUnlock").click();
        if (modalExpansionEl.classList.contains("on")) {
          const selected = mapWrapEl.querySelector(`.map-node[data-region-id="${id}"]`);
          const action = selected?.querySelector("button:not(:disabled)");
          (action || selected)?.focus({ preventScroll: true });
        }
      }
    });
  }

  const expansionActionModalEl = document.getElementById("modalExpansion");
  if (expansionActionModalEl) {
    expansionActionModalEl.addEventListener("click", (e) => {
      const btn = e.target.closest(
        '[data-action="move-branch"], [data-action="unlock-branch"]',
      );
      if (!btn || !expansionActionModalEl.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      const id = btn.dataset.regionId;
      if (!id) return;
      if (btn.dataset.action === "move-branch") moveBranch(id);
      else if (btn.dataset.action === "unlock-branch") unlockBranch(id);
    });
  }

  const closeExpansionModalBtn = document.getElementById(
    "closeExpansionModalBtn",
  );
  if (closeExpansionModalBtn) {
    closeExpansionModalBtn.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof closeExpansionModal === "function") closeExpansionModal();
        else document.getElementById("modalExpansion")?.classList.remove("on");
      },
      { passive: false },
    );
  }

  // 5. Canvas 설정

  // --- Stats modal close (ensure X works on mobile) ---
  const modalStats = document.getElementById("modalStats");
  const closeStatsBtn = document.getElementById("closeStats");
  if (closeStatsBtn) {
    closeStatsBtn.style.pointerEvents = "auto";
    closeStatsBtn.addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        modalStats?.classList.remove("on");
      },
      { passive: false },
    );
  }
  if (modalStats) {
    modalStats.addEventListener("click", (e) => {
      if (e.target === modalStats) modalStats.classList.remove("on");
    });
  }
  canvas = document.getElementById("stage");
  if (!canvas) throw new Error("stage canvas not found");
  ctx = canvas.getContext("2d");
  // Bind canvas input AFTER canvas exists (prevents boot crash)
  safeOn(canvas, "mousedown", onCanvasDown);
  safeOn(canvas, "touchstart", onCanvasDown, { passive: false });
  if (!ctx) throw new Error("2d context not available");
  window.__lastCtx = ctx;
}
/* --------------------
   Canvas
-------------------- */
let canvas, ctx;
function resizeCanvas() {
  // Defensive: on some mobile browsers resize/orientation events can fire before initDOMRefs()
  const wrap = document.getElementById("stageWrap");
  if (!wrap) return;

  // Ensure canvas/context exist
  if (!canvas) {
    canvas = document.getElementById("stage");
    if (!canvas) return;
  }
  if (!ctx) {
    ctx = canvas.getContext("2d");
    if (!ctx) return;
  }

  const rect = wrap.getBoundingClientRect();
  const w = Math.max(1, Math.floor(rect.width || 1));
  const h = Math.max(1, Math.floor(rect.height || 1));
  canvas.width = w;
  canvas.height = h;
}

// Register once; safe even if resize fires early thanks to guards above
window.addEventListener("resize", resizeCanvas, { passive: true });

/* Step 3-3: pure utility helpers moved to js/core/utils.js */
let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("on"), 1200);
}

// 기본: "…원" 포함
// "…만/억/조" 까지만
// 기존 호환
// 기존 호환

/* --------------------
   Panels / Nav
-------------------- */
const navBtns = [...document.querySelectorAll(".navBtn")];
const panels = {
  upg: document.getElementById("panel-upg"),
  res: document.getElementById("panel-res"),
  mis: document.getElementById("panel-mis"),
  shr: document.getElementById("panel-shr"),
};
function closePanels() {
  Object.values(panels).forEach((p) => p.classList.remove("on"));
  navBtns.forEach((b) => b.classList.remove("active"));
}
function openPanel(key) {
  const panel = panels[key];
  if (!panel) return;
  const isOn = panel.classList.contains("on");
  closePanels();
  if (!isOn) {
    if (key !== "shr") sanitizeState();
    if (key === "shr") CouponPolicy.presentation.mount();
    panel.classList.add("on");
    const btn = navBtns.find((b) => b.dataset.panel === key);
    if (btn) btn.classList.add("active");
    renderPanel(key);
  }
}
navBtns.forEach((btn) =>
  btn.addEventListener("click", () => {
    unlockAudioOnce();
    startBGM();
    openPanel(btn.dataset.panel);
  }),
);

document
  .querySelectorAll("[data-close]")
  .forEach((b) => b.addEventListener("click", closePanels));

/* --------------------
   Settings modal
-------------------- */
safeOn(document.getElementById("openSettings"), "click", () => {
  unlockAudioOnce();
  startBGM();
  modalSettings?.classList.add("on");
  Campaign.render();
});

/* --------------------
   [NEW] Stats modal (Management report)
-------------------- */

function renderRndList() {
  const list = document.getElementById("rndList");
  if (!list) return;
  list.innerHTML = "";

  const openCount = getOpenMenuCount();

  MENUS.slice(0, openCount).forEach((m) => {
    const lvl = state.menuLevels?.[m.id] || 0;
    const cost = menuResearchCost(lvl);

    const div = document.createElement("div");
    div.className = "rnd-item";
    div.innerHTML = `
      <div class="rnd-info">
        <span class="rnd-name">${m.emoji} ${m.name}</span>
        <span class="rnd-lvl">Lv.${lvl} (가격 x${(1 + lvl * 0.5).toFixed(1)})</span>
      </div>
      <button class="rnd-btn" data-action="research-menu" data-menu-id="${m.id}" ${cost === null ? "disabled" : ""} style="pointer-events: auto !important; position: relative; z-index: 2001;">${cost === null ? "최대 단계" : `연구 (${fmtNoWon(cost)})`}</button>
    `;

    const button = div.querySelector(".rnd-btn");
    if (cost !== null) { button.dataset.cost = cost; button.title = moneyExactText(cost) + "원"; }
    list.appendChild(div);
  });
}

function bindRecipeResearchClicks() {
  if (window.__recipeResearchClickBound) return;
  window.__recipeResearchClickBound = true;
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target?.closest?.('[data-action="research-menu"]');
      if (!btn) return;
      const list = document.getElementById("rndList");
      if (list && !list.contains(btn)) return;
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function")
        e.stopImmediatePropagation();
      const menuId = btn.dataset.menuId;
      if (!menuId) return;
      unlockAudioOnce();
      if (typeof startBGM === "function") startBGM();
      researchMenu(menuId);
    },
    true,
  );
}
bindRecipeResearchClicks();

// 탭 전환 (위임)
document.addEventListener("click", (e) => {
  const btn = e.target?.closest?.(".tab-btn");
  if (!btn) return;
  const wrap = btn.closest("#modalStats");
  if (!wrap) return;

  wrap
    .querySelectorAll(".tab-btn")
    .forEach((b) => b.classList.remove("active"));
  wrap
    .querySelectorAll(".tab-content")
    .forEach((c) => c.classList.remove("active"));

  btn.classList.add("active");
  const target = document.getElementById(`tab-${btn.dataset.tab}`);
  if (target) target.classList.add("active");
  if (btn.dataset.tab === "stat-management") renderManagementContent();
});

// 모달 열고 닫기
safeOn(document.getElementById("openStats"), "click", () => {
  unlockAudioOnce();
  if (typeof startBGM === "function") startBGM();
  const modal = document.getElementById("modalStats");
  if (modal) {
    modal.classList.add("on");
    updateStatsUI(); // 👈 여기서 한 번만 호출!
  }
});
safeOn(document.getElementById("closeStats"), "click", () => {
  document.getElementById("modalStats")?.classList.remove("on");
});
// 화면 표시(지도·백업·쿠폰·패널·상단 수치)는 js/ui/*.js로 옮겼다.

// stats 모달 배경 클릭 시 닫기(✕ 버튼이 레이어에 가려져도 안전)
safeOn(document.getElementById("modalStats"), "click", (e) => {
  const dim = document.getElementById("modalStats");
  if (e.target === dim) {
    dim.classList.remove("on");
  }
});
// ------------------------------
// Safety binder (prevents crashes if an element is missing in some layout)

safeOn(
  document.getElementById("closeSettings"),
  "click",
  () => modalSettings && modalSettings.classList.remove("on"),
);
// Step 2-10: forceSaveBtn handled once in initDOMRefs().
// Step 2-10: resetAllBtn handled once in initDOMRefs().
// Step 2-10: toggleSoundBtn handled once in initDOMRefs().
// Step 2-9: openCouponsBtn handled once in initDOMRefs().
// Step 2-9: openExchangeBtn handled once in initDOMRefs().
// Step 2-8A: closeCouponsBtn handled once in initDOMRefs().
// Step 2-8A: closeExchangeBtn handled once in initDOMRefs().
// Step 2-9: clearLogBtn handled once in initDOMRefs().

/* --------------------
   Icon explanations
-------------------- */
safeOn(document.getElementById("statMoney"), "click", () =>
  showToast("💰 보유 금액: 업그레이드/연구/확장/교환상점에 사용해요."),
);
safeOn(document.getElementById("statRep"), "click", () =>
  showToast("⭐ 평점(0~5): 손님 이탈/오답 시 하락, 정확 서빙 시 상승!"),
);
let __infoTimer = 0;
function showInfoToast(title, rows) {
  const el = document.getElementById("infoToast");
  if (!el) return;
  if (__infoTimer) clearTimeout(__infoTimer);

  const rowHtml = (rows || [])
    .map(
      (r) =>
        `<div style="opacity:.85;">${r[0]}</div><div style="text-align:right; font-weight:700;">${r[1]}</div>`,
    )
    .join("");
  el.innerHTML = `<div style="font-weight:800; margin-bottom:4px;">${title}</div><div class="grid">${rowHtml}</div>`;
  el.classList.add("on");
  __infoTimer = setTimeout(() => {
    el.classList.remove("on");
  }, 3000);
}

safeOn(document.getElementById("statLvl"), "click", () =>
  showInfoToast("🏢 매장 레벨", [
    ["기준", "누적 매출(온라인+오프라인)"],
    ["효과", "단가/콘텐츠 확장"],
    ["팁", "누적을 늘리면 성장!"],
  ]),
);
safeOn(document.getElementById("statToday"), "click", () =>
  showInfoToast("📆 오늘 매출", [
    ["범위", "접속 중(온라인)"],
    ["리셋", "매일 0시"],
    ["스탬프", "일간 목표 달성에 사용"],
  ]),
);
safeOn(document.getElementById("statTotal"), "click", () => {
  const p = state.play || { onlineSecTotal: 0, offlineSecTotal: 0 };
  const online = fmtDuration(p.onlineSecTotal);
  const offline = fmtDuration(p.offlineSecTotal);
  const total = fmtDuration((p.onlineSecTotal || 0) + (p.offlineSecTotal || 0));
  const sum = getLifetimeSales();
  showInfoToast("📈 누적 매출 / 시간", [
    ["누적 매출", fmtCompactWon(sum)],
    ["온라인 시간", online],
    ["오프라인 시간", offline],
    ["총 플레이", total],
  ]);
});

/* --------------------
   PIN modal helper
-------------------- */
let pinResolver = null;
function askPIN() {
  if (!SessionOwner.canMutate()) return false;
  return new Promise((resolve) => {
    pinResolver = resolve;
    pinInput.value = "";
    modalPin.classList.add("on");
    pinInput.focus();
  });
}
// Step 2-8B: pinCancelBtn handled once in initDOMRefs().
// Step 2-8B: pinOkBtn handled once in initDOMRefs().
safeOn(pinInput, "keydown", (e) => {
  if (e.key === "Enter" && pinOkBtn) pinOkBtn.click();
});
/* --------------------
   Profile name (first run)
-------------------- */
function maybeAskName() {
  if (state.profile && typeof state.profile.name === "string") {
    // 최초 1회만 강제: namePrompted flag 없이 "name이 undefined/null"일 때만 띄움.
    // 단, 빈값도 저장 가능 -> 빈값이면 다시 띄우지 않음.
    return;
  }
}
// Step 2-10: saveNameBtn handled once in initDOMRefs().

/* --------------------
   pickMenuByRule
   - 해금된 메뉴만 주문
   - 동일 확률
-------------------- */
function pickMenuByRule() {
  const unlocked = getOrderMenuPool();
  return unlocked[Math.floor(Math.random() * unlocked.length)];
}

/* --------------------
   Menu grid: unlocked choices and one next-menu preview
-------------------- */
function handleMenuGridServe(btn) {
  if (!btn) return;
  applyElementFX(btn);
  unlockAudioOnce();
  startBGM();
  sfxTick();
  if (btn.dataset.locked === "1" || btn.disabled) {
    showToast("아직 잠긴 메뉴예요! (업그레이드: 메뉴 확장)");
    return;
  }
  const menuId = btn.dataset.menuId;
  if (!menuId) return;
  serveByMenu(menuId);
}

function buildMenuGrid() {
  menuGrid.innerHTML = "";

  const openCount = getOpenMenuCount();

  MENUS.slice(0, openCount).forEach((m) => {
    const btn = document.createElement("button");
    btn.className = "menuBtn";
    btn.dataset.action = "serve-menu";
    btn.dataset.menuId = m.id;
    btn.dataset.locked = "0";

    const shownPrice = getMenuPrice(m.id);

    btn.innerHTML = `
      <div class="top">
        <div class="emoji">${m.emoji}</div>
        <div class="name">${m.name}</div>
      </div>
      <div class="price">${fmtWon(shownPrice)}</div>
    `;

    menuGrid.appendChild(btn);
  });
  const next = MENUS[openCount];
  if (next) {
    const cost = menuUnlockCost(state.upgrades.menuUnlock || 0);
    const preview = document.createElement("div");
    preview.className = "menuNext";
    preview.dataset.menuId = next.id;
    preview.dataset.cost = String(cost);
    preview.title = `업그레이드 → 메뉴 해금 · ${moneyExactText(cost)}원`;
    const name = document.createElement("div"), price = document.createElement("div");
    name.textContent = `다음 메뉴: ${next.name}`;
    price.textContent = `해금 ${fmtWon(cost)}`;
    preview.append(name, price);
    menuGrid.appendChild(preview);
  }
  resizeCanvas();
}

const menuGridEl = document.getElementById("menuGrid");
if (menuGridEl) {
  menuGridEl.addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="serve-menu"]');
    if (!btn || !menuGridEl.contains(btn)) return;
    e.preventDefault();
    handleMenuGridServe(btn);
  });
}

const upgListEl = document.getElementById("upgList");
if (upgListEl) {
  upgListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn || !upgListEl.contains(btn)) return;
    const action = btn.dataset.action;
    if (action === "buy-upgrade") {
      e.preventDefault();
      const upgradeId = btn.dataset.upgradeId;
      if (!upgradeId) return;
      unlockAudioOnce();
      if (typeof startBGM === "function") startBGM();
      buyUpgrade(upgradeId);
      return;
    }
    if (action === "buy-staff-upgrade") {
      e.preventDefault();
      const staffKey = btn.dataset.staffKey;
      const kind = btn.dataset.kind;
      if (!staffKey || !kind) return;
      buyStaffUpgrade(staffKey, kind);
    }
  });
}

const resListEl = document.getElementById("resList");
if (resListEl) {
  resListEl.addEventListener("click", (e) => {
    const btn = e.target.closest('[data-action="start-research"]');
    if (!btn || !resListEl.contains(btn)) return;
    e.preventDefault();
    const researchId = btn.dataset.researchId;
    if (!researchId) return;
    unlockAudioOnce();
    if (typeof startBGM === "function") startBGM();
    startResearch(researchId);
  });
}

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

