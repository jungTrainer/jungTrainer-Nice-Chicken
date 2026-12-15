// 손님 자리·등장·이동·선택과 평점/이탈 갱신.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 원래 순서를 지키기 위해 index.html에서 main.js 바로 다음에 불러온다.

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
