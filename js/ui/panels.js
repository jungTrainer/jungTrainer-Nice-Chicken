// 하단 패널(업그레이드·연구·미션·쿠폰함)과 미션 행 화면.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 함수 정의만 있으며 index.html에서 main.js보다 먼저 불러온다.

/* --------------------
   UI update + panels
-------------------- */

// ==========================================
// 🛠️ 패널 렌더링 통합 함수 (renderPanel)
// ==========================================
/// ==========================================
// 🛠️ 패널 렌더링 통합 관리 (renderPanel) - 완전체 버전
// ==========================================
let upgradeButtons = [];
function renderPanel(key) {
  if (key !== "shr") sanitizeState();
  const upgList = document.getElementById("upgList");
  const resList = document.getElementById("resList"); // 연구 리스트용 별도 ID 대응
  if (!upgList) return;

  // 패널을 새로 그릴 때 기존 내용을 깨끗이 비움
  upgList.innerHTML = "";
  upgradeButtons = [];

  // --- [1] 업그레이드 패널 (upg) ---
  if (key === "upg") {
    const groups = {};
    for (const u of UPGRADES) (groups[u.cat] ||= []).push(u);

    for (const cat of Object.keys(groups)) {
      const h = document.createElement("div");
      h.style.margin = "8px 2px 10px";
      h.style.color = "#555";
      h.style.fontSize = "0.95rem";
      h.textContent = `— ${cat} —`;
      upgList.appendChild(h);

      for (const u of groups[cat]) {
        const lvl = state.upgrades[u.id] || 0;
        const maxL = u.maxLevel ?? 99;
        const cost = upgradeCost(u.id, lvl);
        const can = lvl < maxL && moneyCompare(state.money, cost) >= 0;

        const div = document.createElement("div");
        div.className = "card purchase-option";
        div.innerHTML = `
          <div class="info">
            <h4>${u.name} <span style="color:#8a4b00;">Lv.${lvl}/${maxL}</span></h4>
            <p>${u.desc}</p>
            <div class="cost">${lvl >= maxL ? "최대 레벨" : fmtWon(cost)}</div>
            <progress class="ux-progress" max="1" value="0"></progress>
            <p class="purchase-status"></p>
          </div>
          <button class="btn" ${can ? "" : "disabled"}>${lvl >= maxL ? "완료" : "구매"}</button>
        `;
        const upgBtn = div.querySelector("button");
        if (upgBtn) {
          upgradeButtons.push(upgBtn);
          upgBtn.dataset.action = "buy-upgrade";
          upgBtn.dataset.upgradeId = u.id;
          upgBtn.dataset.cost = cost;
          upgBtn.title = moneyExactText(cost) + "원";
        }
        upgList.appendChild(div);
      }
    }

    // 알바생 개별 관리 UI (업그레이드 탭 하단)
    const hireCount = getStaffCount();
    if (hireCount > 0) {
      const staffHeader = document.createElement("div");
      staffHeader.className = "note";
      staffHeader.style.cssText =
        "margin: 20px 0 10px; font-size: 1.1rem; font-weight: bold; color: #333;";
      staffHeader.innerHTML = `👥 알바 관리 <span style="font-size:0.9rem; color:#666;">(${hireCount}명)</span>`;
      upgList.appendChild(staffHeader);
      const scopeNote = document.createElement("div");
      scopeNote.className = "note";
      scopeNote.textContent =
        "고용은 지점별 · 교육과 직원 누적 수익은 전체 지점 공용";
      scopeNote.style.marginBottom = "12px";
      upgList.appendChild(scopeNote);

      ensureStaffStats();
      STAFF_POOL.slice(0, hireCount).forEach((s) => {
        const st = state.staffStats[s.key] || { auto: 0, tip: 0, earned: 0 };
        const card = document.createElement("div");
        card.className = "card";
        card.style.flexDirection = "column";
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; width:100%; margin-bottom:10px;">
            <div style="font-weight:bold;">${s.emoji} ${s.label}</div>
            <div style="font-size:14px; color:#666;">전체 지점 누적: ${fmtWon(st.earned)}</div>
          </div>
          <div style="display:flex; gap:8px; width:100%;">
            <div class="purchase-option staff-purchase"><button class="btn" id="btn-auto-${s.key}">👟속도 Lv.${st.auto}</button><progress class="ux-progress" max="1" value="0"></progress><p class="purchase-status"></p></div>
            <div class="purchase-option staff-purchase"><button class="btn" id="btn-tip-${s.key}">💖매력 Lv.${st.tip}</button><progress class="ux-progress" max="1" value="0"></progress><p class="purchase-status"></p></div>
          </div>
        `;
        upgList.appendChild(card);
        const autoBtn = card.querySelector(`#btn-auto-${s.key}`);
        if (autoBtn) {
          autoBtn.dataset.action = "buy-staff-upgrade";
          autoBtn.dataset.staffKey = s.key;
          autoBtn.dataset.kind = "auto";
        }
        const tipBtn = card.querySelector(`#btn-tip-${s.key}`);
        if (tipBtn) {
          tipBtn.dataset.action = "buy-staff-upgrade";
          tipBtn.dataset.staffKey = s.key;
          tipBtn.dataset.kind = "tip";
        }
        for (const [kind, button] of [
          ["auto", autoBtn],
          ["tip", tipBtn],
        ]) {
          const cost = staffUpgradeCost(s.key, kind, st[kind]);
          button.dataset.cost = cost;
          button.title = moneyExactText(cost) + "원";
          button.appendChild(document.createElement("br"));
          const price = document.createElement("span");
          price.className = "staff-cost";
          price.textContent = fmtWon(cost);
          button.appendChild(price);
          button.disabled = st[kind] >= 10 || moneyCompare(state.money, cost) < 0;
        }
      });
    }
  }

  // --- [2] 연구 패널 (res) ---
  else if (key === "res") {
    // 연구 패널 전용 리스트 초기화 (resList가 있으면 거길 비우고, 없으면 upgList 사용)
    const targetList = resList || upgList;
    targetList.innerHTML = "";

    for (const r of RESEARCH) {
      const lvl =
        state.research.levels && state.research.levels[r.id]
          ? state.research.levels[r.id]
          : 0;
      const maxL = r.maxLevel || 10;
      const done = lvl >= maxL;
      const runningSlot = state.research.running.find(
        (s) => s.activeId === r.id,
      );
      const running = !!runningSlot;

      const nextLvl = Math.min(maxL, lvl + 1);
      const base = r.baseMin ?? r.minutes ?? 10;
      const scale = r.timeScale ?? 1.35;
      const nextMin = Math.round(base * Math.pow(scale, nextLvl - 1));

      const EFFECT_LABEL = {
        earningMul: "전체 매출",
        leaveRepLossAdd: "평점 하락 방어",
        staffSpeedMul: "직원 속도",
        ordersMul: "주문 유입",
        patienceMul: "손님 인내심",
        onlineMul: "온라인 매출",
        deliveryMul: "배달 매출",
        wrongPatiencePenaltyMul: "오답 패널티 완화",
        baseAutoAdd: "기본 자동 운영",
        eventAutoResist: "이벤트 자동운영 방어",
        talkRepAdd: "친절 평점",
      };

      const effTxt = Object.keys(r.effectPerLevel || {})
        .map((k) => {
          const v = r.effectPerLevel[k];
          const label = EFFECT_LABEL[k] || "효과";
          const sign = v >= 0 ? "+" : "";
          return Math.abs(v) < 1
            ? `${label} ${sign}${Math.round(v * 100)}%`
            : `${label} ${sign}${v}`;
        })
        .slice(0, 3)
        .join(" · ");

      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML = `
        <div class="info">
          <h4>${r.name} <span style="color:#666;">Lv.${lvl}/${maxL}</span> ${done ? '<span style="color:#595959;">(완료)</span>' : ""}</h4>
          <p>${r.desc}</p>
          <div class="cost">⏱ 다음 Lv.${nextLvl}: ${nextMin}분 ${effTxt ? `<span style="color:#595959;">(${effTxt})</span>` : ""}</div>
        </div>
        <button class="btn alt">${done ? "완료됨" : running ? "진행중" : "연구 시작"}</button>
      `;
      const btn = div.querySelector("button");
      btn.disabled = done || running;
      btn.dataset.action = "start-research";
      btn.dataset.researchId = r.id;
      targetList.appendChild(div);
    }

    const s = document.createElement("div");
    s.className = "note";
    s.style.marginTop = "8px";
    s.textContent = `현재 연구 슬롯: ${state.research.slots}개 · 완료되면 효과가 적용돼요.`;
    targetList.appendChild(s);
  }

  // --- [3] 미션 패널 (mis) ---
  else if (key === "mis") {
    RepeatMissions.render();
    if (COUPON_POLICY.retired) for (const [id, text] of [["dailyRewardInfo", `모두 채우면 배달·온라인 수익이 ${CONFIG.dailyClearBuffMin}분 동안 2배가 돼요.`], ["weeklyRewardInfo", ""]])
      document.getElementById(id).textContent = text;
    else if (document.querySelector("#panel-mis.on,#panel-shr.on,#modalCoupons.on")) CouponPolicy.render();
    if (modalExchange?.classList.contains("on")) renderExchange();
    misGuide.innerHTML = `일간 미션을 채워 출석 도장을 모아요. 이번 주 목표는 <span data-weekly-stamp-target>${RepeatMissions.weeklyStampTarget()}</span>개예요.`;
    dailyList.innerHTML = "";
    for (const m of state.missions.dailyList)
      dailyList.appendChild(missionRow(m));

    weeklyList.innerHTML = "";
    for (const m of state.missions.weeklyList)
      weeklyList.appendChild(weeklyRow(m));

    const st = certStatusText();
    if (COUPON_POLICY.retired) weeklyNote.textContent = `모두 채우면 배달·온라인 수익이 ${CONFIG.weeklyClearBuffMin / 60}시간 동안 2배가 돼요.`;
    else weeklyNote.innerHTML = `주간 미션을 모두 채우면 인증서를 받아요.<br><span style="color:#555;">${st.msg}</span>`;
  }

  // --- [4] 인증서 패널 (shr) ---
  else if (key === "shr") {
    renderCoupons();
    const st = certStatusText();
    certStatus.textContent = st.msg;
    makeCardBtn.disabled = !st.okIssue && !state.cert.issuedThisWeek;
    useCertDrinkBtn.disabled = !(
      state.cert.issuedThisWeek &&
      CouponPolicy.canUse("drink") &&
      !state.cert.usedAt &&
      (!state.cert.validUntil || Date.now() < state.cert.validUntil)
    );
  }
  updateProgressUI(key);
} // 👈 여기서 모든 로직이 안전하게 종료됨!

// UX-4: display-only projection; never completes research, buys, settles rewards or saves.
function updateProgressUI(key) {
  if (key === "upg") {
    let available = 0;
    for (const button of upgList.querySelectorAll('[data-action="buy-upgrade"],[data-action="buy-staff-upgrade"]')) {
      const staff = button.dataset.action === "buy-staff-upgrade";
      const upgrade = staff ? null : UPGRADES.find(u => u.id === button.dataset.upgradeId);
      const level = staff ? state.staffStats[button.dataset.staffKey]?.[button.dataset.kind] || 0 : state.upgrades[upgrade.id] || 0;
      const maxed = level >= (staff ? 10 : upgrade.maxLevel ?? 99);
      const cost = staff ? staffUpgradeCost(button.dataset.staffKey, button.dataset.kind, level) : upgradeCost(upgrade.id, level);
      const can = !maxed && isMoney(cost) && moneyCompare(state.money, cost) >= 0;
      const ratio = maxed ? 1 : moneyRatio(state.money, cost);
      const option = button.closest(".purchase-option"), bar = option.querySelector("progress");
      button.disabled = !can;
      button.dataset.cost = String(cost);
      button.title = moneyExactText(cost) + "원";
      option.classList.toggle("is-affordable", can);
      bar.hidden = maxed;
      bar.value = ratio;
      bar.setAttribute("aria-label", `${staff ? `${STAFF_POOL.find(s => s.key === button.dataset.staffKey)?.label} ${button.dataset.kind === "auto" ? "속도" : "매력"}` : upgrade.name} 구매까지 보유금`);
      setTextIfChanged(option.querySelector(".purchase-status"), maxed ? "최대 단계" : can ? "살 수 있어요" : `보유금 ${Math.floor(ratio * 100)}%`);
      setTextIfChanged(staff ? button.querySelector(".staff-cost") : option.querySelector(".cost"), maxed ? "최대 레벨" : fmtWon(cost));
      if (can) available++;
    }
    setTextIfChanged(document.getElementById("upgradeSummary"), `지금 살 수 있는 것 ${available}개`);
  } else if (key === "res") {
    const slots = state.research.running.map((slot, index) => ({...slot, index})).filter(slot => slot.activeId);
    const signature = slots.map(s => [s.index,s.activeId,s.targetLevel,s.startAt,s.endAt].join(":")).join("|");
    if (resBar.dataset.slots !== signature) {
      resBar.dataset.slots = signature;
      resBar.replaceChildren();
      for (const slot of slots) {
        const row = document.createElement("div"); row.className = "research-slot";
        const label = document.createElement("p"), bar = document.createElement("progress");
        bar.className = "ux-progress"; bar.max = 1;
        bar.setAttribute("aria-label", `연구 슬롯 ${slot.index + 1} 진행률`);
        row.append(label, bar); resBar.append(row);
      }
    }
    setTextIfChanged(resStatus, slots.length ? `진행 중 ${slots.length}개` : "연구를 시작해요.");
    slots.forEach((slot, index) => {
      const left = Math.max(0, slot.endAt - Date.now()), total = slot.endAt - slot.startAt;
      const ratio = total > 0 ? clamp(1 - left / total, 0, 1) : left === 0 ? 1 : 0;
      const name = RESEARCH.find(r => r.id === slot.activeId)?.name || slot.activeId;
      const row = resBar.children[index]; row.querySelector("progress").value = ratio;
      setTextIfChanged(row.querySelector("p"), `슬롯 ${slot.index + 1} · ${name} Lv.${slot.targetLevel} · ${Math.floor(ratio * 100)}% · ${left > 0 ? `남은 시간 ${fmtDuration(Math.ceil(left / 1000))}` : "완료 확인 중"}`);
    });
  }
}

function missionValueLabel(m, v) {
  // 돈 관련 미션은 한글 단위로 표시
  if (m.type === "earn" || m.type === "sales") return fmtWon(v);
  // 나머지는 숫자
  return String(v);
}
function missionProgressLine(m) {
  const cur = m.current ?? m.progress ?? 0;
  const target = m.target ?? 0;
  return `진행: ${missionValueLabel(m, cur)} / ${missionValueLabel(m, target)}`;
}

function missionRow(m) {
  const wrap = document.createElement("div");
  wrap.className = "card mission-row";
  wrap.dataset.done = m.done ? "1" : "0";
  wrap.innerHTML = `
    <details class="mission-details" ${m.done ? "" : "open"}>
    <summary><h4>${m.title}</h4></summary>
    <div class="info">
      <p>${missionProgressLine(m)}</p>
      <progress class="ux-progress" max="1"></progress>
    </div>
    </details>
    <button class="btn" disabled>${m.done ? "완료" : "진행중"}</button>
  `;
  const bar = wrap.querySelector("progress");
  bar.value = m.done ? 1 : moneyRatio(m.current ?? m.progress ?? 0, m.target || 0);
  bar.setAttribute("aria-label", `${m.title} 진행률`);
  return wrap;
}

function weeklyRow(m) {
  const wrap = missionRow(m);
  wrap.querySelector("h4").textContent = m.type === "stamp" ? `출석 도장 ${m.target}` : m.title;
  const note = document.createElement("div");
  note.className = "cost"; note.textContent = COUPON_POLICY.retired ? "" : "모두 채우면 인증서를 받아요";
  wrap.querySelector(".info").append(note);
  return wrap;
}
