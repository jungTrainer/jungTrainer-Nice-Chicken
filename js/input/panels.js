// 하단 탭·패널 열고 닫기, 설정/통계/아이콘 설명 버튼, 연구 목록 클릭, PIN 입력.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// index.html에서 원래 코드 순서대로(dom-refs → panels → menu → canvas) main.js 앞에 불러온다.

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
    if (key === "shr") UsageStats.couponOpened();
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
