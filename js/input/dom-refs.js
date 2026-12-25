// 화면 요소 연결(initDOMRefs)·버튼 기능 설정, 캔버스 크기, 알림 토스트.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// index.html에서 원래 코드 순서대로(dom-refs → panels → menu → canvas) main.js 앞에 불러온다.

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
      if (confirm("게임 진행과 기존 무기한 쿠폰을 초기화할까요? 새 정책의 날짜형 쿠폰·스탬프·발급/사용 한도는 보존합니다. 난이도는 이지로 시작합니다.")) {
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
      UsageStats.couponOpened();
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
