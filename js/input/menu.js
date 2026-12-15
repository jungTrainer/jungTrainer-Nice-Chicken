// 메뉴판 서빙 입력과 업그레이드/연구 목록 클릭 위임.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// index.html에서 원래 코드 순서대로(dom-refs → panels → menu → canvas) main.js 앞에 불러온다.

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
