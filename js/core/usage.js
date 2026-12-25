/* GQ-1: 익명 이용 통계. 방문 수·7일 안 재방문·쿠폰함 열람만 센다.
   게임 저장(state/SAVE_KEY)·백업·쿠폰 원장과 분리된 기기 표시만 쓰고, 손님을 구분하는 값은 만들지도 보내지도 않는다.
   USAGE_STATS.websiteId가 비어 있으면 아무것도 저장하거나 전송하지 않는다. */
const UsageStats = {
  key: "niceChicken_usage_v1",
  sending: new Set(),
  started: false,
  // 개발·검사용 주소의 방문은 세지 않는다.
  countedHost({ protocol, hostname }) {
    return protocol === "https:" && !/^(localhost|127\.|\[::1\]$)/.test(hostname);
  },
  configured() { return !!USAGE_STATS.websiteId && this.countedHost(location); },
  unsaved: {}, // 기기에 못 쓴 값(예: OFF 선택)은 창을 닫을 때까지라도 지킨다.
  read() {
    try {
      const data = JSON.parse(localStorage.getItem(this.key) || "{}");
      return { ...(data && typeof data === "object" && !Array.isArray(data) ? data : {}), ...this.unsaved };
    } catch { return { ...this.unsaved }; }
  },
  write(patch) {
    try {
      localStorage.setItem(this.key, JSON.stringify({ ...this.read(), ...patch }));
      this.unsaved = {};
      return true;
    } catch { this.unsaved = { ...this.unsaved, ...patch }; return false; }
  },
  doNotTrack() { return navigator.doNotTrack === "1"; },
  enabled() {
    return this.configured() && !this.doNotTrack() && this.read().off !== true;
  },
  // 통계 오류가 시작·저장·쿠폰 화면으로 번지지 않게 모든 진입점을 감싼다.
  safely(run) {
    try { run(); } catch (error) { console.warn("[usage]", error); }
  },
  // 이 기능보다 먼저 시작한 손님을 신규로 세지 않는다. 쿠폰 원장은 읽기만 한다.
  isNewCustomer() {
    const ledger = state.couponLedger;
    return !!ledger && (ledger.welcomeEligible || ledger.welcomeCompletedAt > 0) &&
      CouponPolicy.day(ledger.installedAt) === CouponPolicy.day();
  },
  // 보냈다는 표시를 먼저 남긴다. 답을 받기 전에 앱을 닫아도 두 번 세지 않는다.
  // 확실히 실패했을 때만 표시를 지워 다음에 다시 보내고, 표시를 남길 수 없는 기기는 보내지 않는다.
  async send(field, value, name) {
    if (!this.enabled() || this.sending.has(field)) return false;
    const before = this.read()[field];
    if (!this.write({ [field]: value })) return false;
    this.sending.add(field);
    try {
      const payload = { website: USAGE_STATS.websiteId, hostname: location.hostname, url: location.pathname };
      if (name) payload.name = name;
      const response = await fetch(USAGE_STATS.endpoint, {
        method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "event", payload }),
      });
      if (!response.ok) throw Error("usage " + response.status);
      return true;
    } catch {
      this.write({ [field]: before }); // undefined는 JSON에서 빠진다.
      return false;
    } finally { this.sending.delete(field); }
  },
  visit() {
    if (!this.enabled() || document.hidden) return;
    const today = CouponPolicy.day();
    let seen = this.read();
    if (!seen.firstDay) {
      if (!this.write({ firstDay: today, cohort: this.isNewCustomer() ? "new" : "existing" })) return;
      seen = this.read();
    }
    if (seen.visitDay !== today) this.send("visitDay", today);
    if (seen.cohort !== "new") return;
    if (!seen.newSent) this.send("newSent", true, USAGE_STATS.events.newCustomer);
    const age = Math.round((Date.parse(today) - Date.parse(seen.firstDay)) / CouponPolicy.dayMs);
    if (!seen.returnSent && age >= 1 && age <= USAGE_STATS.returnDays)
      this.send("returnSent", true, USAGE_STATS.events.returned);
  },
  couponOpened() {
    this.safely(() => {
      this.visit(); // 자정을 넘겨 켜 둔 앱도 그날 방문으로 센다.
      const today = CouponPolicy.day();
      if (this.enabled() && this.read().couponDay !== today)
        this.send("couponDay", today, USAGE_STATS.events.couponOpened);
    });
  },
  renderSetting() {
    const row = document.getElementById("usageStatsSetting"), button = document.getElementById("toggleUsageStats");
    row.hidden = !this.configured();
    const on = this.enabled();
    button.textContent = on ? "ON" : "OFF";
    button.disabled = this.doNotTrack(); // 브라우저의 추적 금지 설정을 따른다.
    button.setAttribute("aria-pressed", String(on));
  },
  start() {
    this.safely(() => {
      if (!this.started) {
        this.started = true;
        document.getElementById("toggleUsageStats").addEventListener("click", () => this.safely(() => {
          this.write({ off: this.read().off !== true });
          this.renderSetting();
          this.visit();
        }));
        document.addEventListener("visibilitychange", () => this.safely(() => this.visit()));
        window.addEventListener("online", () => this.safely(() => this.visit()));
      }
      this.renderSetting();
      this.visit();
    });
  },
};
