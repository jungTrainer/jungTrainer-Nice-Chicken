// 지도(세계 정복)·지점 확장 카드 화면.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 함수 정의만 있으며 index.html에서 main.js보다 먼저 불러온다.

// [NEW] Region map
// Step 2-7: openMap is handled by openMapBtn.addEventListener in initDOMRefs().

// ------------------------------
// Expansion (Branch) modal - Angry Birds style cards
function openExpansionModal() {
  unlockAudioOnce();
  startBGM();
  const m = document.getElementById("modalExpansion");
  if (!m) return;
  m.classList.add("on");
  renderMapUI();
}

function closeExpansionModal() {
  const m = document.getElementById("modalExpansion");
  if (m) m.classList.remove("on");
}

// thin wrappers so inline onclick works safely
function moveBranch(id) {
  BranchManager.move(id);
  closeExpansionModal();
}
function unlockBranch(id) {
  return BranchManager.unlock(id);
}

function renderExpansionCards() {
  const container = document.getElementById("expansionList");
  if (!container) return;
  container.innerHTML = "";

  REGIONS.forEach((loc, idx) => {
    const isUnlocked = !!(state.regionUnlocked && state.regionUnlocked[loc.id]);
    const isCurrent = state.regionId === loc.id;
    const prev = REGIONS[idx - 1];
    const isNext =
      !isUnlocked &&
      (!prev || (state.regionUnlocked && state.regionUnlocked[prev.id]));

    const card = document.createElement("div");
    card.className = `loc-card ${!isUnlocked ? "locked" : ""} ${isCurrent ? "current" : ""}`;

    const emoji =
      loc.icon || ["🏡", "🌊", "🏙️", "🌸", "🗽", "🏰", "🪐"][idx] || "🚩";

    let badgeHtml = "";
    if (isCurrent)
      badgeHtml = `<div class="loc-badge" style="background:var(--primary);">영업중</div>`;
    else if (isUnlocked)
      badgeHtml = `<div class="loc-badge" style="background:#2EC4B6;">보유중</div>`;
    else badgeHtml = `<div class="loc-badge">잠김</div>`;

    let btnHtml = "";
    if (isCurrent) {
      btnHtml = `<button class="btn gray loc-btn" disabled>현재 위치</button>`;
    } else if (isUnlocked) {
      btnHtml = `<button class="btn alt loc-btn" data-action="move-branch" data-region-id="${loc.id}" type="button">이동하기 🚀</button>`;
    } else {
      if (isNext) {
        const canAfford = Campaign.canUnlockRegion(loc.id) && moneyCompare(state.money, getRegionUnlockCost(loc.id)) >= 0;
        const costText = fmtWon(getRegionUnlockCost(loc.id));
        btnHtml = `<button class="btn loc-btn" ${canAfford ? "" : "disabled"} data-action="unlock-branch" data-region-id="${loc.id}" type="button">${costText} 오픈 🔓</button>`;
      } else {
        btnHtml = `<button class="btn gray loc-btn" disabled>이전 지역 필요 🔒</button>`;
      }
    }

    card.innerHTML = `
      ${badgeHtml}
      <div class="loc-emoji">${emoji}</div>
      <div class="loc-name">${loc.name}</div>
      <div class="loc-desc">
        수익 배율: <b style="color:#984000">x${(loc.priceMul || 1).toFixed ? (loc.priceMul || 1).toFixed(1).replace(/\.0$/, "") : loc.priceMul || 1}</b><br>
        ${isUnlocked ? "인테리어/직원 별도 관리" : "새로운 시작, 더 큰 수익!"}
      </div>
      ${btnHtml}
    `;
    container.appendChild(card);
  });
}

/* --- [NEW] Map UI (Angry Birds unlock feel) --- */
function renderMapUI() {
  const wrap = document.getElementById("mapWrap");
  const hint = document.getElementById("mapHint");
  const btnGo = document.getElementById("mapGo");
  const btnUn = document.getElementById("mapUnlock");
  if (!wrap) return;

  const curId = state.regionId;
  const selId = state.mapSelected || curId;
  const next = getNextRegion();
  const nextLockedId = REGIONS.find(region => !state.regionUnlocked[region.id])?.id;
  const fullDetails = document.getElementById("mapRegionDetails");
  if (!wrap._mapRows) {
    wrap._mapRows = REGIONS.map((region, index) => {
      const node = document.createElement("div");
      node.className = "map-node"; node.dataset.action = "select-region";
      node.dataset.regionId = region.id; node.tabIndex = 0; node.setAttribute("role", "group");
      const heading = document.createElement("div"); heading.className = "map-heading";
      const title = document.createElement("h4"); title.className = "map-title";
      title.textContent = `${region.icon} ${index + 1}. ${region.name}`;
      const status = document.createElement("span"); status.className = "map-sub";
      heading.append(title, status);
      const target = document.createElement("p"); target.className = "map-details";
      const bar = document.createElement("progress"); bar.max = 1; bar.className = "ux-progress";
      bar.setAttribute("aria-label", `${region.name} 오픈 비용 준비율`);
      const percent = document.createElement("span"); percent.className = "map-progress-label";
      const action = document.createElement("button"); action.className = "btn map-action"; action.type = "button";
      const actionRow = document.createElement("div"); actionRow.className = "map-action-row";
      actionRow.append(percent, action); node.append(heading, target, bar, actionRow); wrap.append(node);
      const detail = document.createElement("section"); detail.dataset.regionDetails = region.id;
      const name = document.createElement("h4"); name.textContent = region.name;
      const text = document.createElement("p"); detail.append(name, text); fullDetails.append(detail);
      return {node, status, target, bar, percent, action, text};
    });
  }
  REGIONS.forEach((r, index) => {
    const row = wrap._mapRows[index], {node, status, target, bar, percent, action} = row;
    const unlocked = !!state.regionUnlocked[r.id];
    const current = r.id === curId, previous = REGIONS[index - 1];
    const cost = getRegionUnlockCost(r.id), summary = Campaign.regionSummary(r.id);
    const shortage = moneyMax(0, moneySub(cost, state.money));
    const canUnlock = Campaign.canUnlockRegion(r.id);
    node.classList.toggle("locked", !unlocked);
    node.classList.toggle("active", r.id === selId);
    node.classList.toggle("current", current);
    if (current) node.setAttribute("aria-current", "location"); else node.removeAttribute("aria-current");
    const stateText = unlocked ? current ? "영업 중" : "이동 가능" : "잠김";
    node.setAttribute("aria-label", `${r.name} · ${stateText} · ${r.id === selId ? "선택됨" : "지점 선택"}`);
    setTextIfChanged(status, stateText);
    let goalText;
    if (!unlocked) {
      goalText = !state.regionUnlocked[previous?.id] ? `먼저 ${previous?.name}을 오픈해요`
        : !canUnlock ? `먼저 ${previous.name} 지역 이야기를 열어요`
        : r.id !== next.id ? "이전 지점으로 이동해 오픈해요"
        : moneyCompare(shortage, 0) > 0 ? `${r.name} 오픈까지 ${fmtWon(shortage)}` : "오픈 비용을 모두 모았어요";
    } else if (state.campaign.regions[r.id]?.unlockedAt) {
      goalText = "지역 이야기가 열렸어요 · 설정에서 볼 수 있어요";
    } else if (summary.goal) {
      const left = moneyMax(0, moneySub(summary.goal, Campaign.sales(r.id)));
      goalText = moneyCompare(left, 0) > 0 ? `지역 이야기까지 매출 ${fmtWon(left)}` : "이야기 목표 달성 · 해금 확인 중";
    } else {
      const destination = current && next.id !== curId ? next : null;
      goalText = destination && !state.regionUnlocked[destination.id]
        ? `${destination.name} 오픈까지 ${fmtWon(moneyMax(0, moneySub(getRegionUnlockCost(destination.id), state.money)))}`
        : "매출을 모으며 자유롭게 운영해요";
    }
    setTextIfChanged(target, goalText);
    target.title = `기록 매출 ${moneyExactText(Campaign.sales(r.id))}원${summary.goal ? ` / 이야기 목표 ${moneyExactText(summary.goal)}원` : ""}`;
    const funding = r.id === nextLockedId, salesGoal = unlocked && !!summary.goal;
    bar.hidden = !funding && !salesGoal; percent.hidden = bar.hidden;
    if (!bar.hidden) {
      bar.dataset.progressKind = funding ? "cost" : "sales";
      bar.value = funding ? moneyRatio(state.money, cost) : summary.ratio;
      bar.setAttribute("aria-label", `${r.name} ${funding ? "오픈 비용 준비율" : "지역 매출 목표"}`);
      setTextIfChanged(percent, `${funding ? "오픈 비용" : "이야기 매출"} ${Math.floor(bar.value * 100)}%`);
    }
    action.dataset.mapCommand = unlocked ? "move" : "unlock";
    action.disabled = unlocked ? current : r.id !== next.id || !canUnlock || moneyCompare(state.money, cost) < 0;
    action.dataset.cost = String(cost); action.title = unlocked ? `${r.name}으로 이동` : `${r.name} 오픈 · ${moneyExactText(cost)}원`;
    setTextIfChanged(action, unlocked ? current ? "영업 중" : "이동" : `오픈 · ${fmtWon(cost)}`);
    action.setAttribute("aria-label", unlocked ? `${r.name} ${current ? "영업 중" : "이동"}` : `${r.name} 오픈 · ${moneyExactText(cost)}원`);
    setTextIfChanged(row.text, `${summary.progress}\n${summary.ending}\n${summary.unlock}`);
  });

  // Buttons state
  const nextLocked = !state.regionUnlocked[next.id];

  if (btnGo) {
    btnGo.disabled = !state.regionUnlocked[selId];
    btnGo.style.opacity = btnGo.disabled ? 0.6 : 1;
  }
  if (btnUn) {
    const cost = getRegionUnlockCost(next.id);
    btnUn.disabled = !nextLocked || curId === next.id || !Campaign.canUnlockRegion(next.id) || moneyCompare(state.money, cost) < 0;
    btnUn.textContent = curId === next.id ? "마지막 지역" : `${fmtWon(cost)} 해금`;
    btnUn.title = moneyExactText(cost);
    btnUn.style.opacity = btnUn.disabled ? 0.6 : 1;
  }

  const mapDetails = document.getElementById("mapPolicyDetails");
  if (mapDetails) mapDetails.textContent = Campaign.familySummary();
  if (hint) {
    const count = REGIONS.filter(r => state.campaign.regions[r.id]?.unlockedAt).length;
    setTextIfChanged(hint, `지역 이야기 ${count}/6 · 가족 목표 ${fmtWon(Campaign.rules().ending)}`);
  }
}
