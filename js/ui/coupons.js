// 인증서 상태·쿠폰함·교환상점 화면.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 함수 정의만 있으며 index.html에서 main.js보다 먼저 불러온다.

/* --------------------
   Certificate status + actions
-------------------- */
function certStatusText() {
  if (!state.missions.weeklyCompletedAt) {
    return {
      okIssue: false,
      okUse: false,
      msg: "주간 미션을 모두 채우면 인증서를 받을 수 있어요.",
    };
  }
  if (state.cert.usedAt) {
    return {
      okIssue: false,
      okUse: false,
      msg: "이번 인증서 사용을 마쳤어요. 다음 주에 새 인증서를 모아보세요.",
    };
  }
  if (state.cert.issuedThisWeek) {
    const leftDays = state.cert.validUntil
      ? Math.ceil((state.cert.validUntil - Date.now()) / 86400000)
      : 0;
    if (state.cert.validUntil && Date.now() > state.cert.validUntil) {
      return {
        okIssue: false,
        okUse: false,
        msg: "새 주간 미션에 도전하고 인증서를 모아보세요.",
      };
    }
    return {
      okIssue: false,
      okUse: CouponPolicy.canUse("drink"),
      msg: `인증서 발급 완료 ✅ (유효 ${Math.max(0, leftDays)}일)`,
    };
  }
  return { okIssue: true, okUse: false, msg: "주간 미션 완료! 인증서를 받을 수 있어요 ✅" };
}

// Step 2-9: makeCardBtn handled once in initDOMRefs().

// Step 2-9: useCertDrinkBtn handled once in initDOMRefs().

function roundRect2(ctx2, x, y, w, h, r) {
  ctx2.beginPath();
  ctx2.moveTo(x + r, y);
  ctx2.arcTo(x + w, y, x + w, y + h, r);
  ctx2.arcTo(x + w, y + h, x, y + h, r);
  ctx2.arcTo(x, y + h, x, y, r);
  ctx2.arcTo(x, y, x + w, y, r);
  ctx2.closePath();
}

/* --------------------
   Coupons / exchange
-------------------- */

// Step 2-9: useDrinkCouponBtn handled once in initDOMRefs().
// Step 2-9: useVegCouponBtn handled once in initDOMRefs().

function renderCoupons() {
  uiDrinkCoupons2.textContent = CouponPolicy.available("drink");
  uiVegCoupons2.textContent = CouponPolicy.available("veg");

  BenefitService.render();
  benefitLogList.textContent = "";
  const logs = state.benefitsLog || [];
  if (logs.length === 0) {
    benefitLogList.textContent = "기록이 없어요.";
    return;
  }
  const lines = logs.slice(0, 30).map((l) => {
    const label = l.type === "stamp" ? "음료 스탬프" : l.type === "drink" ? "음료" : "무/양배추";
    return `• [${l.at}] ${label} x${l.qty} (${l.source}) ${(l.note || "").replace(/로컬 PIN/g, "직원 확인").replace(/서버 인증|서버 승인/g, "제공 확인").replace(/로컬/g, "기기").replace(/미수령/g, "받을 수익")}${l.before !== undefined ? ` · 잔량 ${l.before} → ${l.after}` : " · 기존 기록(전후 수량 없음)"}${l.table ? ` · 방문 번호 ${l.table} · 기록 ${l.visitId || "미기록"}` : ""}`;
  });
  benefitLogList.textContent = lines.join("\n");
}

function renderExchange() {
  uiMoney2.textContent = fmtWon(state.money);
  const quote = CouponPolicy.quote();
  uiExchangeCnt.textContent = quote.remaining;
  doExchangeBtn.disabled = !quote.allowed;
  doExchangeBtn.dataset.cost = quote.price === null ? "" : String(quote.price);
  doExchangeBtn.textContent = quote.modern ? `음료 스탬프 +${COUPON_POLICY.exchangeStamps} 구매` : "음료 쿠폰 교환하기";
  const cost = document.getElementById("exchangePrice");
  cost.textContent = quote.price === null ? "금액 표현 한계: 구매 중단" : fmtWon(quote.price);
  cost.title = quote.price === null ? "" : moneyExactText(quote.price) + "원";
  document.getElementById("exchangePolicyInfo").textContent = quote.modern
    ? `이번 주 ${quote.remaining}/${COUPON_POLICY.exchangeWeeklyLimit}회 · 음료 스탬프 +${COUPON_POLICY.exchangeStamps}`
    : "이번 주에는 게임머니로 음료 쿠폰을 교환해요.";
  document.getElementById("exchangePricingDetails").textContent = quote.modern
    ? `이번 주 ${quote.remaining}/${COUPON_POLICY.exchangeWeeklyLimit}회 · 음료 스탬프 +${COUPON_POLICY.exchangeStamps}. 현재 자동 추정 분당 수익 ${quote.minute === null ? "계산 한계" : fmtWon(quote.minute)} × ${COUPON_POLICY.exchangeMinutes}분과 ${fmtWon(COUPON_POLICY.exchangeMinWon)} 중 큰 금액입니다. 수동 서빙·랜덤 변동과 실제 수익은 다를 수 있습니다.`
    : `이번 주에는 ${fmtWon(CONFIG.exchangeUnit)}으로 음료 1장을 교환해요. ${CouponPolicy.dateText(state.couponLedger.weeklyFrom)}부터 음료 스탬프를 구매할 수 있어요.`;
}

// Step 2-9: doExchangeBtn handled once in initDOMRefs().
