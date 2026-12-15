// 손님·떠오르는 글자·배달 레이어와 장면 render().
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 화면을 그리기만 하며 상태를 바꾸거나 저장하지 않는다. index.html에서 main.js보다 먼저 불러온다.


function drawSpeechBubble(x, y, text, scale = 1.0, isSelected = false) {
  // 둥실둥실 애니메이션 (선택 손님은 더 활발)
  const now = performance.now();
  const floatDist = isSelected ? 4 : 2;
  const bobbing = Math.sin((now / 300) * (isSelected ? 1.5 : 1)) * floatDist;

  const finalY = y - 10 + bobbing;

  ctx.save();

  ctx.font = `bold ${Math.round(15 * scale)}px 'Jua', sans-serif`;
  const padX = 12 * scale;
  const padY = 8 * scale;

  const metrics = ctx.measureText(text);
  const textWidth = metrics.width;
  const textHeight = 16 * scale;

  const w = textWidth + padX * 2;
  const h = textHeight + padY * 2;

  const bx = x - w / 2;
  const by = finalY - h;

  // 그림자
  ctx.shadowColor = "rgba(0, 0, 0, 0.15)";
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;

  // 둥근 말풍선 + 꼬리 (roundRect 의존성 제거)
  const r = 10 * scale;
  const tailW = 8 * scale;
  const tailH = 8 * scale;

  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + w - r, by);
  ctx.quadraticCurveTo(bx + w, by, bx + w, by + r);
  ctx.lineTo(bx + w, by + h - r);
  ctx.quadraticCurveTo(bx + w, by + h, bx + w - r, by + h);

  // 꼬리
  ctx.lineTo(bx + w / 2 + tailW, by + h);
  ctx.lineTo(bx + w / 2, by + h + tailH);
  ctx.lineTo(bx + w / 2 - tailW, by + h);

  ctx.lineTo(bx + r, by + h);
  ctx.quadraticCurveTo(bx, by + h, bx, by + h - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();

  if (isSelected) {
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#FF9F1C";
    ctx.lineWidth = 2.5;
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.strokeStyle = "rgba(0,0,0,0.08)";
    ctx.lineWidth = 1;
  }

  ctx.fill();

  // 테두리는 그림자 끄고
  ctx.shadowColor = "transparent";
  ctx.stroke();

  // 텍스트
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isSelected ? "#000" : "#333";
  ctx.fillText(text, bx + w / 2, by + h / 2 + 1);

  ctx.restore();
}

function drawCustomers() {
  const selId = state.selectedCustomerId;
  const list = Array.isArray(state.customers) ? state.customers : [];

  const drawOne = (c, isSelected) => {
    // leaving이면 반투명
    if (c.state === "leaving") {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.font = "42px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.emoji || "🙂", c.x, c.y);
      ctx.restore();
      return;
    }

    // selected ring (under the avatar, but still visible)
    if (isSelected) {
      const t = performance.now() / 1000;
      const pulse = 1 + 0.1 * Math.sin(t * 6.0);
      const r1 = 40 * pulse;
      const r2 = 32 * pulse;

      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 215, 0, 0.95)";
      ctx.lineWidth = 10;
      ctx.shadowColor = "rgba(255, 215, 0, 0.85)";
      ctx.shadowBlur = 18;
      ctx.arc(c.x, c.y - 6, r1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 90, 95, 0.9)";
      ctx.lineWidth = 6;
      ctx.arc(c.x, c.y - 6, r2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // avatar
    ctx.save();
    ctx.font = "42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.emoji || "🙂", c.x, c.y);
    ctx.restore();

    // One order label follows the selected customer; other arrivals add no duplicate labels.
    if (isSelected)
      drawSpeechBubble(c.x, c.y - 52, `(${c.menuName})`, 1.25, true);

    // patience bar
    const w = 52,
      h = 7;
    const pct = clamp(c.patience / c.patienceMax, 0, 1);
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillRect(c.x - w / 2, c.y + 14, w, h);
    ctx.fillStyle = pct > 0.42 ? "#2EC4B6" : "#FF6B6B";
    ctx.fillRect(c.x - w / 2, c.y + 14, w * pct, h);
  };

  // draw non-selected first
  for (const c of list) {
    if (selId && c.id === selId) continue;
    drawOne(c, false);
  }
  // draw selected last (top layer)
  if (selId) {
    const c = list.find((x) => x.id === selId);
    if (c) drawOne(c, true);
  }
}

function drawFloats() {
  if (!ctx) return;
  for (const f of floats) {
    ctx.save();
    // Hard reset in case previous layers leaked state
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } catch (e) {}
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = "bold 22px Jua";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(0,0,0,.55)";
    ctx.fillStyle = f.color || "#fff";
    const y = f.y + (1 - f.life) * -18;
    try {
      ctx.strokeText(f.text, f.x, y);
      ctx.fillText(f.text, f.x, y);
    } catch (e) {}
    ctx.restore();
  }
}

function render() {
  if (!ctx || !canvas) return;

  // Frame-level hard reset: stop state leaks from accumulating
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  } catch (e) {}

  const h = canvas.height;
  const w = canvas.width;

  const floorH = Math.max(70, Math.floor(h * 0.12));
  const floorY = h - floorH; // 벽지/바닥 경계선(Wall Bottom)

  const bossY = floorY;
  const staffY = Math.min(h - 24, floorY + floorH - 24);

  function safeLayer(fn, label) {
    try {
      ctx.save();
      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
      } catch (_e) {}
      fn();
    } catch (e) {
      console.error(label, e);
    } finally {
      try {
        ctx.restore();
      } catch (_e) {}
    }
  }

  // 👇 레이어 그리기 순서 변경 (간판을 손님보다 먼저 그리도록 위로 배치!)
  safeLayer(() => drawBackground(), "[drawBackground]");

  // Signboard: 배경을 그린 직후, 손님보다 아래 레이어에 깔리도록 여기에 배치하네
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  } catch (e) {}
  safeLayer(() => drawSignboard(), "[drawSignboard]");

  safeLayer(() => drawBoss(bossY), "[drawBoss]");
  safeLayer(() => drawStaff(staffY), "[drawStaff]");
  safeLayer(() => drawDeliveryLayer(performance.now()), "[drawDeliveryLayer]");
  safeLayer(() => drawCustomers(), "[drawCustomers]"); // 이제 손님이 간판 위를 걷게 됨!
  safeLayer(() => drawFloats(), "[drawFloats]");
  safeLayer(() => drawBossParticles(), "[drawBossParticles]");
  safeLayer(() => drawBossFlash(), "[drawBossFlash]");
}

function drawDeliveryLayer(now) {
  // 라이더가 없으면 도로/연출 생략
  if (!state.delivery || (state.delivery.riders || 0) <= 0) return;

  const ctx = canvas.getContext("2d");

  // --- 단일 레인(도로) + 라이더는 도로 "위"로 달림 ---
  // 고객/직원/문과 겹침 방지: 카운터 위쪽 구간에 고정
  const roadY = canvas.height - 175; // 도로 기준선(얇은 1줄)
  const riderYBase = roadY - 18; // 라이더는 도로 위쪽으로
  const roadStartX = 0;
  const roadEndX = canvas.width - 140; // 우측 '문' 영역 비우기

  ctx.save();

  // 도로 바닥(아주 얇게)
  ctx.strokeStyle = "rgba(0,0,0,0.20)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(roadStartX + 10, roadY);
  ctx.lineTo(roadEndX, roadY);
  ctx.stroke();

  // 중앙 점선 느낌(가벼운 재미)
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(roadStartX + 10, roadY);
  ctx.lineTo(roadEndX, roadY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 출발/도착 표식
  ctx.font = "18px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("🏪", 10, roadY - 14);
  ctx.textAlign = "right";
  ctx.fillText("🏠", roadEndX, roadY - 14);

  // 라이더들 그리기 (이모지 크기: 기존의 절반 수준 유지)
  const fontSize = 22; // 절반
  ctx.font = `${fontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const r of visualRiders) {
    // 살짝 덜덜거림
    const jitter = Math.sin(now / 60 + (r.phase || 0)) * 1.6;

    // 차량 등급별 이펙트(간단/가독성 우선)
    if (r.fx) {
      ctx.save();
      ctx.globalAlpha = 0.7;
      ctx.font = `${Math.max(14, Math.floor(fontSize * 0.75))}px sans-serif`;
      ctx.fillText(r.fx, r.x - 14, r.y + jitter + 2);
      ctx.restore();
    }

    ctx.fillText(r.emoji, r.x, r.y + jitter);
  }

  // 상태 HUD (작고 깔끔)
  const v = VEHICLES[clampInt(state.delivery.level || 0, 0, 9)];
  ctx.save();
  ctx.font = "14px Jua";
  ctx.fillStyle = "rgba(255,255,255,.82)";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(
    `${v.emoji} ${v.name} | 라이더 ${state.delivery.riders || 0}명`,
    12,
    roadY - 44,
  );
  ctx.restore();

  ctx.restore();
}
