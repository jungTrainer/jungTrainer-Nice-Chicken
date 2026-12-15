// 상단 수치·스탬프 줄 갱신(updateUI)과 경영 리포트(updateStatsUI).
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 함수 정의만 있으며 index.html에서 main.js보다 먼저 불러온다.


function updateUI() {
  beginEffectBatch();
  // Defensive UI update: missing DOM refs should NOT stop the game
  try {
    const setText = setTextIfChanged;

    const welcomeNotice = document.getElementById("profileWelcomeNotice");
    if (welcomeNotice) welcomeNotice.hidden = !state.couponLedger?.welcomeEligible;
    setText(elMoney, fmtCompact(state.money));
    if (elMoney) elMoney.title = moneyExactText(state.money) + "원";
    setText(elRep, state.rep.toFixed(1));
    setText(elLvl, state.level);
    // XP bar (based on lifetime sales threshold)
    try {
      const total = getLifetimeSales();
      const lvl = Math.max(1, Number(state.level) || 1);
      const arr = CONFIG.levelUpTotalSales || [];
      const curReq = arr[lvl] ?? 0;
      const nextReq = arr[lvl + 1] ?? curReq;
      const pct =
        lvl >= CONFIG.maxLevel ? 1 : moneyCompare(nextReq, curReq) > 0
          ? moneyRatio(moneySub(total, curReq), moneySub(nextReq, curReq))
          : 0;
      if (window.uiXpFill)
        window.uiXpFill.style.width = (pct * 100).toFixed(1) + "%";
    } catch (e) {}

    setText(elToday, fmtWon(state.todaySales));
    setText(elTotal, fmtWon(getLifetimeSales()));
    setText(elSelected, state.selectedCustomerId ? "있음" : "없음");

    // 이름 표시: 입력한 내용만 그대로, 빈값이면 공백
    const uname = (state.profile?.name || "").trim();
    setText(elUserName, uname ? `👤 ${uname}` : "");

    setText(uiVegCoupons, CouponPolicy.available("veg"));
    setText(uiDrinkCoupons, CouponPolicy.available("drink"));

    if (toggleSoundBtn)
      if (toggleSoundBtn)
        toggleSoundBtn.textContent = state.soundOn ? "ON" : "OFF";

    setText(stampCountText, state.stamps ?? 0);
    setText(uiWeeklyStampText, state.missions.weeklyStamps ?? 0);
    renderStampRow(
      stampRow,
      3,
      (state.stamps ?? 0) % 3,
      "★",
      "rgba(255,107,107,.95)",
    );
    renderStampRow(
      dailyStampRow,
      state.missions.dailyList.length,
      state.missions.dailyStamps ?? 0,
      "🐔",
      "rgba(255,107,107,.95)",
    );
    renderStampRow(
      weeklyStampRow,
      RepeatMissions.weeklyStampTarget(),
      state.missions.weeklyStamps ?? 0,
      "🐔",
      "rgba(255,159,28,.95)",
    );

    // cert status + buttons
    if (typeof certStatusText === "function") {
      const st = certStatusText();
      if (certStatus) certStatus.textContent = st.msg;
      if (makeCardBtn)
        makeCardBtn.disabled = !st.okIssue && !state.cert?.issuedThisWeek;
      if (useCertDrinkBtn)
        useCertDrinkBtn.disabled = !(
          state.cert?.issuedThisWeek &&
          CouponPolicy.canUse("drink") &&
          !state.cert?.usedAt &&
          (!state.cert?.validUntil || Date.now() < state.cert.validUntil)
        );
    }

    CouponPolicy.presentation.refresh();
    updateEconomyUI();
    if (panels.upg.classList.contains("on")) updateProgressUI("upg");
    renderManagementContent();
    Campaign.render();
    if (document.getElementById("modalExpansion").classList.contains("on")) renderMapUI();
    RepeatMissions.render();
    if (modalCoupons?.classList.contains("on") || panels.shr.classList.contains("on")) BenefitService.render();

    // coupons modal quick sync
    setText(uiDrinkCoupons2, CouponPolicy.available("drink"));
    setText(uiVegCoupons2, CouponPolicy.available("veg"));
  } catch (e) {
    console.error("updateUI error", e);
  } finally {
    endEffectBatch();
  }
}

function updateStatsUI() {
  try {
    // Null-safe: 리포트가 열릴 때 데이터가 비어 있어도 절대 에러로 멈추지 않게 함
    state.menuStats ||= {};
    state.menuLevels ||= {};
    state.contrib ||= { player: 0, staff: 0, system: 0 };
    state.todaySales ||= 0;
    state.offlineSalesToday ||= 0;
    state.totalSales ||= 0;
    state.offlineSalesTotal ||= 0;
    const online = state?.todaySales || 0;
    const offline = state?.offlineSalesToday || 0;
    const totalAll = getLifetimeSales();

    const el = (id) => document.getElementById(id);

    if (el("rptOnline")) el("rptOnline").innerText = fmtWon(online);
    if (el("rptOffline")) el("rptOffline").innerText = fmtWon(offline);
    if (el("rptTodayTotal"))
      el("rptTodayTotal").innerText = fmtWon(moneyAdd(online, offline));
    if (el("rptTotalAll")) el("rptTotalAll").innerText = fmtWon(totalAll);

    const contrib = state?.contrib || { player: 0, staff: 0, system: 0 };
    if (el("rptContribPlayer"))
      el("rptContribPlayer").innerText = fmtWon(contrib.player || 0);
    if (el("rptContribStaff"))
      el("rptContribStaff").innerText = fmtWon(contrib.staff || 0);
    if (el("rptContribSys"))
      el("rptContribSys").innerText = fmtWon(contrib.system || 0);

    renderMenuStats();
    renderManagementContent();
    Campaign.render();
    RepeatMissions.render();
    if (modalCoupons?.classList.contains("on") || panels.shr.classList.contains("on")) BenefitService.render();

    // R&D 탭은 기존 로직 유지(있으면)
    try {
      if (typeof renderRndList === "function") renderRndList();
    } catch (e) {}
  } catch (e) {
    console.error("[updateStatsUI]", e);
  }
}


const stampRowKeys = new WeakMap();
function setTextIfChanged(element, value) {
  const text = String(value ?? "");
  if (element && element.textContent !== text) element.textContent = text;
}
function renderStampRow(element, count, filled, symbol, color) {
  if (!element) return;
  const key = [count, filled, symbol, color].join("|");
  if (stampRowKeys.get(element) === key) return;
  element.replaceChildren();
  for (let i = 0; i < count; i++) {
    const cell = document.createElement("div");
    cell.style.cssText =
      "height:44px;border-radius:14px;display:flex;align-items:center;justify-content:center;border:1px solid #eee";
    cell.style.background = i < filled ? color : "#f3f3f3";
    cell.style.color = "#34342e";
    cell.textContent = i < filled ? symbol : i + 1;
    element.append(cell);
  }
  stampRowKeys.set(element, key);
}
