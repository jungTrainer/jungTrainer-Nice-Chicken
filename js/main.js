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

/* --------------------
   Stage layout helpers
-------------------- */
function doorRect() {
  // 우측 출구 문: 바닥(floor) 상단에 맞춰 정렬
  const w = 64,
    h = 92;
  const x = canvas.width - w - 14;

  const H = canvas.height;
  const floorH = Math.max(70, Math.floor(H * 0.12));
  const floorY = H - floorH;

  // 문 바닥은 floorY 근처에 닿도록
  const y = floorY - h + 10;
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}
function serveSpot() {
  // 선택 손님이 오는 중앙 서빙 포인트(중앙 하단)
  return { x: canvas.width / 2, y: canvas.height - 220 };
}
function waitingSlots() {
  // 하단 전체 2행×5열 그리드
  const cols = 5,
    rows = 2;
  const marginX = 44;
  const topY = canvas.height - 300; // 배달 레인(2개) 위로 올려 겹침 방지
  const rowGap = 70;
  const colW = (canvas.width - marginX * 2) / (cols - 1);
  const slots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        x: marginX + c * colW,
        y: topY + r * rowGap,
      });
    }
  }
  return slots;
}

/* --------------------
   Customers spawn + move
-------------------- */
function spawnCustomer() {
  if (!SessionOwner.canMutate()) return false;
  const rates = computeRates();
  if (state.customers.length >= CONFIG.maxCustomers) return;

  const menu = pickMenuByRule();
  const id = "c_" + Math.random().toString(36).slice(2, 10);

  // 상단에서 아래로 내려오는 랜덤 체감 (좌우 폭을 넓게)
  const spawnX = Math.random() * (canvas.width - 60) + 30;
  const spawnY = -40;

  const speed =
    CONFIG.walkSpeedMin +
    Math.random() * (CONFIG.walkSpeedMax - CONFIG.walkSpeedMin);

  state.customers.push({
    id,
    menuId: menu.id,
    menuName: menu.name,
    emoji: CUSTOMER_EMOJIS[Math.floor(Math.random() * CUSTOMER_EMOJIS.length)],

    patience: rates.patienceSec,
    patienceMax: rates.patienceSec,
    enteredAt: Date.now(),

    state: "waiting", // waiting | leaving
    x: spawnX,
    y: spawnY,
    tx: spawnX,
    ty: spawnY,
    r: 30,
    speed,
  });

  if (!state.selectedCustomerId) {
    state.selectedCustomerId = id;
  }
}

function layoutTargets() {
  const slots = waitingSlots();
  const selId = state.selectedCustomerId;
  let slotIdx = 0;

  for (const c of state.customers) {
    if (c.state === "leaving") {
      const d = doorRect();
      c.tx = d.cx;
      c.ty = d.cy;
      continue;
    }
    if (c.id === selId) {
      const sp = serveSpot();
      c.tx = sp.x;
      c.ty = sp.y;
      continue;
    }
    const s = slots[slotIdx % slots.length];
    slotIdx++;
    c.tx = s.x;
    c.ty = s.y;
  }
}

function moveCustomers(dt) {
  layoutTargets();
  for (let i = state.customers.length - 1; i >= 0; i--) {
    const c = state.customers[i];
    const dx = c.tx - c.x;
    const dy = c.ty - c.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 2) {
      c.x = c.tx;
      c.y = c.ty;
      if (c.state === "leaving") {
        // 문에 도착하면 제거
        state.customers.splice(i, 1);
        if (state.selectedCustomerId === c.id) {
          state.selectedCustomerId = state.customers[0]?.id || null;
        }
      }
      continue;
    }
    const step = c.speed * dt;
    const t = Math.min(1, step / dist);
    c.x += dx * t;
    c.y += dy * t;
  }
}

function pickCustomerAt(px, py) {
  for (let i = state.customers.length - 1; i >= 0; i--) {
    const c = state.customers[i];
    const dx = px - c.x,
      dy = py - c.y;
    if (dx * dx + dy * dy <= c.r * c.r) return c;
  }
  return null;
}
function selectCustomer(id) {
  state.selectedCustomerId = id;
}

/* --------------------
   Serve logic
-------------------- */
let floats = [];
let bossParticles = [];
let bossFlash = 0; // screen flash alpha (0~1)

function bossBurst(x, y, n = 22) {
  try {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 180 + Math.random() * 380;
      bossParticles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (120 + Math.random() * 180),
        life: 0.65 + Math.random() * 0.35,
        r: 2 + Math.random() * 3.5,
        hue: Math.floor(Math.random() * 360),
      });
    }
    bossFlash = Math.min(0.35, bossFlash + 0.22);
  } catch (e) {}
}

// 2. updateBossParticles 함수 교체
function updateBossParticles(dt) {
  if (bossFlash > 0) bossFlash = Math.max(0, bossFlash - dt * 1.8);
  if (!bossParticles.length) return;
  const g = 980; // gravity px/s^2

  for (let i = bossParticles.length - 1; i >= 0; i--) {
    const p = bossParticles[i];
    p.vy += g * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    p.vx *= 1 - dt * 2.2;
    p.vy *= 1 - dt * 1.2;

    // 수명이 다한 파티클 즉시 제거 (filter 대체)
    if (p.life <= 0) {
      bossParticles.splice(i, 1);
    }
  }
}

function drawBossParticles() {
  if (!ctx || !canvas) return;
  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } catch (e) {}
  for (const p of bossParticles) {
    const a = clamp(p.life, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = `hsl(${p.hue} 90% 60%)`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBossFlash() {
  if (!ctx || !canvas) return;
  if (bossFlash <= 0) return;
  ctx.save();
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  } catch (e) {}
  ctx.globalAlpha = bossFlash;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function floatText(text, x, y, color) {
  floats.push({ text, x, y, color, life: 0.95, vy: -55 });
}

// 1) 배달/온라인 주문 텍스트 띄우기
function showFloatingText(x, y, text) {
  floatText(text, x, y, "#fff");
}

// 2) 터치 충돌 판정
function hitCircle(tx, ty, cx, cy, r) {
  const dx = tx - cx;
  const dy = ty - cy;
  return dx * dx + dy * dy < r * r;
}

// 3) 보스(사장님) 위치 계산
// ==========================================
// 👆 1. 터치 및 이펙트 글로벌 상태 (에러 완벽 차단)
// ==========================================
window._fxState = {
  boss: { taps: 0, buffUntil: 0, lastClick: 0, buffCount: 0, buffDate: "" },
  staffs: {},
  speech: { type: null, key: null, msg: "", until: 0 },
};

// ==========================================
// 🎯 2. 터치 영역(Hitbox) 대폭 확대
// ==========================================
function bossCenter() {
  const h = canvas.height;
  const floorH = Math.max(70, Math.floor(h * 0.12));
  const floorY = h - floorH;
  return {
    x: canvas.width / 2,
    y: floorY,
    hitY: floorY - 20, // [NEW] 터치 중심점을 이모지 중앙으로 위로 올림
    r: 42, // [NEW] 기존 85에서 딱 절반 수준으로 축소!
  };
}

function staffCenters() {
  const list = [];
  const hired = getHiredStaff();
  if (hired.length === 0) return list;

  const h = canvas.height;
  const floorH = Math.max(70, Math.floor(h * 0.12));
  const floorY = h - floorH;
  const staffY = Math.min(h - 26, floorY + floorH - 24);

  const r = Math.min(49, Math.max(22, canvas.width / (hired.length * 2) - 6));
  const padding = r + 6;
  const usableW = canvas.width - padding * 2;
  const count = Math.max(1, hired.length);

  // Keep six touch centers distinct even on a 320px screen.

  let gap = 0;
  let startX = canvas.width / 2;

  if (count > 1) {
    const maxPossibleGap = usableW / (count - 1);
    gap = Math.min(210, maxPossibleGap);
    const totalW = (count - 1) * gap;
    startX = (canvas.width - totalW) / 2;
  }

  for (let i = 0; i < hired.length; i++) {
    list.push({
      x: count === 1 ? startX : startX + i * gap,
      y: staffY,
      hitY: staffY - 10, // [NEW] 터치 중심점을 이모지 중앙으로 위로 올림
      r: r,
      key: hired[i].key,
      emoji: hired[i].emoji,
      label: hired[i].label,
    });
  }
  return list;
}

// ==========================================
// 💥 3. 터치 발동 로직 (안전망 적용)
// ==========================================
function triggerBossFX() {
  const now = Date.now();

  // 글로벌 버프 체크
  if (isGlobalBuffActive("boss")) {
    showToast("🚫 쉿! 다른 사람이 활약 중이에요!");
    return;
  }

  window._fxState.boss.lastClick = now;

  const today =
    typeof dayKey === "function" ? dayKey() : new Date().toDateString();
  if (window._fxState.boss.buffDate !== today) {
    window._fxState.boss.buffDate = today;
    window._fxState.boss.buffCount = 0;
  }

  const isBuff = window._fxState.boss.buffUntil > now;

  if (!isBuff) {
    window._fxState.boss.taps += 1;

    if (window._fxState.boss.taps >= 20) {
      window._fxState.boss.taps = 0;
      if (window._fxState.boss.buffCount < 5) {
        window._fxState.boss.buffCount++;
        window._fxState.boss.buffUntil = now + 10000; // 10초간 매출 2배
        showToast(
          `🔥 사장님 극대노! 10초간 매출 2배! (${window._fxState.boss.buffCount}/5)`,
        );
        floatText("🔥🔥🔥", canvas.width / 2, canvas.height / 2, "#FF5252");
        if (typeof sfxFanfare === "function") sfxFanfare();

        const msg = "다 팔아버려!!! 🔥";
        window._fxState.speech = {
          type: "boss",
          key: "boss",
          msg: msg,
          until: now + 3000,
        };
      } else {
        showToast("💦 오늘 사장님 체력 방전! (내일 다시 가능)");
      }
    }
  } else {
    const msg = "더 빠르게!!! 🔥";
    window._fxState.speech = {
      type: "boss",
      key: "boss",
      msg: msg,
      until: now + 2000,
    };
  }
}

function triggerStaffFX(key) {
  const now = Date.now();
  if (isGlobalBuffActive(key)) {
    showToast("🚫 쉿! 다른 사람이 활약 중이에요!");
    return;
  }
  if (!window._fxState.staffs[key]) {
    window._fxState.staffs[key] = {
      lastClick: 0,
      taps: 0,
      buffUntil: 0,
      dailyUses: 0,
    };
  }
  const sfx = window._fxState.staffs[key];
  const sInfo = STAFF_POOL.find((s) => s.key === key);
  sfx.lastClick = now;

  if (sfx.buffUntil > now) return;
  if (now - sfx.lastClick > 2000) sfx.taps = 0;
  sfx.taps += 1;

  if (sfx.taps >= 10) {
    sfx.taps = 0;
    sfx.buffUntil = now + 5000;
    const lines = sInfo.lines || ["화이팅!"];
    const msg = lines[Math.floor(Math.random() * lines.length)];
    window._fxState.speech = {
      type: "staff",
      key: key,
      msg: msg,
      until: now + 3000,
    };
    if (typeof sfxDing === "function") sfxDing();
  }
}

// 6) UI 이펙트
function applyElementFX(el) {
  if (!el) return;
  el.classList.remove("fx-pop");
  void el.offsetWidth;
  el.classList.add("fx-pop");
}

function updateFloats(dt) {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.y += f.vy * dt;
    f.life -= dt;
    if (f.life <= 0) floats.splice(i, 1);
  }
}

/* --------------------
   Events
-------------------- */
function maybeTriggerEvent() {
  if (state.event) return;
  if (Math.random() < CONFIG.eventRollChancePerCheck) {
    const evt = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    state.event = {
      id: evt.id,
      name: evt.name,
      desc: evt.desc,
      mod: evt.mod,
      endAt: Date.now() + evt.durationSec * 1000,
    };
    markStateChanged("main");
    showToast(`이벤트 시작! ${evt.name}`);
    sfxFanfare();
    if (_saveDirty) save(true);
  }
}
function updateEvent() {
  if (!state.event) {
    eventBanner.classList.remove("on");
    return;
  }
  const left = state.event.endAt - Date.now();
  if (left <= 0) {
    showToast(`이벤트 종료: ${state.event.name}`);
    state.event = null;
    markStateChanged("main");
    eventBanner.classList.remove("on");
    if (_saveDirty) save(true);
    return;
  }
  eventMsg.textContent = `${state.event.name} - ${state.event.desc}`;
  eventTimer.textContent = `남은 ${Math.ceil(left / 1000)}s`;
  eventBanner.classList.add("on");
}

/* --------------------
   Reputation & leaves
-------------------- */
function updateCustomers(dt) {
  markStateChanged("customer-reputation", false);
  const rates = computeRates();
  const eff = rates.eff;

  for (const c of state.customers) {
    if (c.state === "leaving") continue;
    c.patience -= dt;
    if (c.patience <= 0) {
      // 시간초과 -> 문으로 퇴장
      c.state = "leaving";
      if (state.selectedCustomerId === c.id) {
        const next = state.customers.find(
          (x) => x.state !== "leaving" && x.id !== c.id,
        );
        state.selectedCustomerId = next ? next.id : null;
      }
      const leaveLoss = CONFIG.repLossOnLeave + (eff.leaveRepLossAdd || 0);
      state.rep = clamp(state.rep - leaveLoss, CONFIG.repMin, CONFIG.repMax);
      floatText("😡 나감!", c.x, c.y - 60, "#FF6B6B");
      sfxWrong();
    }
  }

  const waitingCount = state.customers.filter(
    (c) => c.state !== "leaving",
  ).length;

  if (waitingCount === 0) {
    state.rep = clamp(
      state.rep + CONFIG.repRecoverIdlePerSec * dt,
      CONFIG.repMin,
      CONFIG.repMax,
    );
  } else if (waitingCount >= Math.floor(CONFIG.maxCustomers * 0.8)) {
    state.rep = clamp(
      state.rep - CONFIG.repDecayCrowdPerSec * dt,
      CONFIG.repMin,
      CONFIG.repMax,
    );
  }
}

/* --------------------
   Spawn loop
-------------------- */

// [추가] 배달 업데이트 로직 (state.delivery 기반)

// [추가] 배달 업데이트 로직 (state.delivery 기반)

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
/* --------------------
   Boss FX / Pattern (Step 4-1)
   - Purely additive: never blocks gameplay
-------------------- */
let _bossAnim = {
  t0:
    typeof performance !== "undefined" && performance.now
      ? performance.now()
      : Date.now(),
  msg: null,
  msgUntil: 0,
  shakeUntil: 0,
};

// short speech bubble helper (non-fatal)
function bossSpeak(msg, durSec = 1.6, shake = false) {
  try {
    const now =
      typeof performance !== "undefined" && performance.now
        ? performance.now()
        : Date.now();
    _bossAnim.msg = String(msg || "");
    _bossAnim.msgUntil = now + Math.max(0.6, durSec) * 1000;
    _bossAnim.shakeUntil = shake ? now + 420 : 0;
  } catch (e) {}
}

function updateBoss(dt) {
  // future-proof hook; keep lightweight
  if (!_bossAnim) return;
  // clear msg when expired
  try {
    const now =
      typeof performance !== "undefined" && performance.now
        ? performance.now()
        : Date.now();
    if (_bossAnim.msg && _bossAnim.msgUntil && now > _bossAnim.msgUntil) {
      _bossAnim.msg = null;
      _bossAnim.msgUntil = 0;
    }
  } catch (e) {}
}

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

