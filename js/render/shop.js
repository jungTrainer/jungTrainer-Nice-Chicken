// 사장님·직원·말풍선과 문·테이블·카운터 그리기.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 화면을 그리기만 하며 상태를 바꾸거나 저장하지 않는다. index.html에서 main.js보다 먼저 불러온다.


// ==========================================
// [NEW] 사장님 & 알바생 전용 고퀄리티 말풍선 (손님용과 분리)
// ==========================================
function drawStaffSpeechBubble(x, y, text, isBoss) {
  ctx.save();
  ctx.font = "16px 'Jua', sans-serif";
  const metrics = ctx.measureText(text);
  const w = metrics.width + 20;
  const h = 34;
  const r = 10;

  // 화면 밖으로 나가지 않도록 x좌표 보정
  const safeX = Math.max(w / 2 + 10, Math.min(x, canvas.width - w / 2 - 10));

  ctx.fillStyle = isBoss ? "white" : "#fff9c4";
  ctx.strokeStyle = "#333";
  ctx.lineWidth = 2;

  // 말풍선 본체
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(safeX - w / 2, y - h / 2, w, h, r);
  else ctx.rect(safeX - w / 2, y - h / 2, w, h);
  ctx.fill();
  ctx.stroke();

  // 꼬리
  ctx.beginPath();
  ctx.moveTo(safeX, y + h / 2);
  ctx.lineTo(x, y + h / 2 + 8);
  ctx.lineTo(safeX + (x > safeX ? 5 : -5), y + h / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "black";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowBlur = 0;
  ctx.fillText(text, safeX, y + 2);
  ctx.restore();
}

function drawBoss(charY) {
  if (!ctx || !canvas) return;

  // [수정 핵심 1] performance.now()를 빼고 무조건 Date.now()로 통일!
  const now = Date.now();
  const h = canvas.height;
  const w = canvas.width;
  const floorH = Math.max(70, Math.floor(h * 0.12));
  const floorY = h - floorH;

  const baseX = Math.floor(w * 0.5);
  const baseY = Math.floor(isFinite(charY) ? charY : floorY - 58);

  const bob = Math.sin(now / 260) * 4;
  const bossX = baseX;
  const bossY = baseY + bob;

  const fx = window._fxState?.boss || {};

  // 남은 시간 계산 (이제 정상적으로 줄어듦)
  const bossBuffRemaining = Math.max(0, (fx.buffUntil || 0) - now);
  const isBossBuff = bossBuffRemaining > 0;

  let bossBaseScale = 1.0;
  if (isBossBuff) {
    bossBaseScale = 2.0 + Math.sin(now * 0.02) * 0.1;
  }

  const bossClickScale = getClickScale(fx.lastClick || 0);
  const bossFinalScale = bossBaseScale * bossClickScale;

  ctx.save();
  ctx.translate(bossX, bossY);
  ctx.scale(bossFinalScale, bossFinalScale);
  ctx.font = "60px 'Jua', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("👩‍🍳", 0, -20);

  if (isBossBuff) {
    ctx.font = "20px sans-serif";
    ctx.fillText("🔥", -40, -10);
    ctx.fillText("🔥", 40, -10);
  }

  ctx.font = "16px 'Jua', sans-serif";
  ctx.fillStyle = isBossBuff ? "#FF5252" : "white";
  ctx.shadowColor = "black";
  ctx.shadowBlur = 4;
  ctx.fillText(isBossBuff ? "극대노!" : "사장님", 0, 20);
  ctx.restore();

  if (isBossBuff) {
    const barW = 120;
    const barH = 10;
    const barX = bossX - barW / 2;
    const barY = bossY - 140;

    ctx.save();
    ctx.translate(bossX, barY - 25 + Math.sin(now * 0.01) * 5);
    ctx.font = "bold 24px 'Jua', sans-serif";
    ctx.fillStyle = "#FFD700";
    ctx.shadowColor = "#FF0000";
    ctx.shadowBlur = 10;
    ctx.textAlign = "center";
    ctx.fillText("💸 매출 2배 💸", 0, 0);
    ctx.restore();

    // [수정 핵심 2] 사장님 버프는 10초(10000ms)이므로 10000으로 나누고 최대 1을 넘지 못하게 잠금!
    const ratio = Math.min(1, bossBuffRemaining / 10000);

    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barX, barY, barW, barH, 5);
    else ctx.rect(barX, barY, barW, barH);
    ctx.fill();

    let barColor = "#76FF03";
    if (ratio < 0.6) barColor = "#FFEB3B";
    if (ratio < 0.3) barColor = "#FF1744";

    ctx.fillStyle = barColor;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(barX, barY, barW * ratio, barH, 5);
    else ctx.rect(barX, barY, barW * ratio, barH);
    ctx.fill();

    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barW, barH);
  }

  const speech = window._fxState?.speech || {};
  if (speech.type === "boss" && speech.until > now) {
    const bubbleY = isBossBuff ? bossY - 230 : bossY - 85;
    drawStaffSpeechBubble(bossX, bubbleY, speech.msg, true);
  }
}

function drawStaff(y) {
  if (!ctx || !canvas) return;
  // [수정] 알바생도 무조건 Date.now()로 통일!
  const now = Date.now();
  ctx.save();

  const staffs = staffCenters();
  if (staffs.length === 0) {
    ctx.restore();
    return;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let i = 0; i < staffs.length; i++) {
    const s = staffs[i];
    const sFx = window._fxState?.staffs[s.key] || {
      lastClick: 0,
      buffUntil: 0,
      dailyUses: 0,
    };

    const buffRemaining = Math.max(0, (sFx.buffUntil || 0) - now);
    const isBuffed = buffRemaining > 0;
    const isExhausted = (sFx.dailyUses || 0) >= 5;

    let baseScale = 1.0;
    if (isBuffed) {
      baseScale = 1.3 + Math.sin(now * 0.015) * 0.05;
    }
    const clickScale = getClickScale(sFx.lastClick || 0);
    const finalScale = baseScale * clickScale;

    const bob = Math.sin(now / 300 + i) * 3;
    let cy = s.y + bob;

    ctx.save();
    ctx.translate(s.x, cy);
    ctx.scale(finalScale, finalScale);

    ctx.font = "50px 'Jua', sans-serif";
    ctx.fillStyle = "#000";
    ctx.fillText(s.emoji, 0, -10);

    ctx.font = "14px 'Jua', sans-serif";
    ctx.fillStyle = isBuffed ? "#FFD700" : isExhausted ? "#bbb" : "#eee";
    ctx.shadowColor = "black";
    ctx.shadowBlur = 4;
    ctx.fillText(s.label, 0, 25);

    ctx.font = "10px sans-serif";
    ctx.shadowBlur = 0;
    if (!isExhausted) {
      ctx.fillStyle = "#fff";
      ctx.fillText(`${sFx.dailyUses || 0}/5`, 0, 40);
    } else {
      ctx.fillStyle = "#ff6b6b";
      ctx.fillText("End", 0, 40);
    }
    ctx.restore();

    if (isBuffed) {
      const barW = 80;
      const barH = 8;
      const barX = s.x - barW / 2;
      const barY = cy - 90;
      // [수정] 알바생 이펙트는 5초(5000ms) 기준이므로 5000으로 나누기
      const ratio = Math.min(1, buffRemaining / 5000);

      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(barX, barY, barW, barH, 4);
      else ctx.rect(barX, barY, barW, barH);
      ctx.fill();

      ctx.fillStyle = "#FFD700";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(barX, barY, barW * ratio, barH, 4);
      else ctx.rect(barX, barY, barW * ratio, barH);
      ctx.fill();

      ctx.font = "bold 14px sans-serif";
      ctx.fillStyle = "#FF5252";
      ctx.textAlign = "center";
      ctx.fillText("x2", s.x, barY - 5);
    }

    const speech = window._fxState?.speech || {};
    if (speech.type === "staff" && speech.key === s.key && speech.until > now) {
      const bubbleY = isBuffed ? cy - 150 : cy - 85;
      drawStaffSpeechBubble(s.x, bubbleY, speech.msg, false);
    }
  }
  ctx.restore();
}

function drawDoor() {
  const d = doorRect();
  ctx.save();
  // frame
  ctx.fillStyle = "rgba(0,0,0,.35)";
  roundRectPath(d.x - 6, d.y - 6, d.w + 12, d.h + 12, 14);
  ctx.fill();

  // door
  ctx.fillStyle = "rgba(255,255,255,.12)";
  roundRectPath(d.x, d.y, d.w, d.h, 12);
  ctx.fill();

  // inner
  ctx.fillStyle = "rgba(0,0,0,.28)";
  roundRectPath(d.x + 10, d.y + 12, d.w - 20, d.h - 22, 10);
  ctx.fill();

  // handle
  ctx.fillStyle = "rgba(255,215,0,.85)";
  ctx.beginPath();
  ctx.arc(d.x + d.w - 16, d.y + d.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "14px Jua";
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("출구", d.cx, d.y + d.h + 6);
  ctx.restore();
}

function drawTables() {
  // simple tables in middle area (reduced to half size)
  const midY = canvas.height * 0.46;
  const s = 0.5;
  const tW = 96 * s,
    tH = 58 * s;
  const t1 = { x: canvas.width * 0.28, y: midY, w: tW, h: tH };
  const t2 = { x: canvas.width * 0.72, y: midY + 18, w: tW, h: tH };

  const drawTable = (t) => {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.16)";
    roundRectPath(t.x - t.w / 2, t.y - t.h / 2 + 6 * s, t.w, t.h, 14 * s);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,.10)";
    roundRectPath(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 14 * s);
    ctx.fill();

    // plates
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.beginPath();
    ctx.arc(t.x - 18 * s, t.y - 6 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(t.x + 20 * s, t.y + 8 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();

    // chairs
    ctx.fillStyle = "rgba(0,0,0,.18)";
    ctx.beginPath();
    ctx.arc(t.x - t.w / 2 + 10 * s, t.y - 4 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(t.x + t.w / 2 - 10 * s, t.y + 6 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawTable(t1);
  drawTable(t2);
}

function drawCounter() {
  // kitchen/counter area
  const y = canvas.height - 140;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.fillRect(0, y + 8, canvas.width, 92);
  ctx.fillStyle = "rgba(255,255,255,.10)";
  ctx.fillRect(0, y, canvas.width, 88);

  ctx.fillStyle = "rgba(255,159,28,.35)";
  ctx.fillRect(0, y, canvas.width, 10);

  // 카운터 텍스트 제거 (가독성)
  ctx.restore();
}
