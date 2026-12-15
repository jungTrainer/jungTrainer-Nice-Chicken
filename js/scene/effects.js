// 서빙 연출: 떠오르는 글자·사장님/직원 터치 효과·사장님 말풍선.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 원래 순서를 지키기 위해 index.html에서 main.js 바로 다음에 불러온다.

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
