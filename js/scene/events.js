// 랜덤 이벤트 발생·종료.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 원래 순서를 지키기 위해 index.html에서 main.js 바로 다음에 불러온다.

/* --------------------
   Events
-------------------- */
function maybeTriggerEvent() {
  if (state.event) return;
  if (Math.random() < CONFIG.eventRollChancePerCheck) {
    const evt = EVENTS[Math.floor(Math.random() * EVENTS.length)];
    state.event = {
      id: evt.id,
      name: evt.name,
      desc: evt.desc,
      mod: evt.mod,
      endAt: Date.now() + evt.durationSec * 1000,
    };
    markStateChanged("main");
    showToast(`이벤트 시작! ${evt.name}`);
    sfxFanfare();
    if (_saveDirty) save(true);
  }
}
function updateEvent() {
  if (!state.event) {
    eventBanner.classList.remove("on");
    return;
  }
  const left = state.event.endAt - Date.now();
  if (left <= 0) {
    showToast(`이벤트 종료: ${state.event.name}`);
    state.event = null;
    markStateChanged("main");
    eventBanner.classList.remove("on");
    if (_saveDirty) save(true);
    return;
  }
  eventMsg.textContent = `${state.event.name} - ${state.event.desc}`;
  eventTimer.textContent = `남은 ${Math.ceil(left / 1000)}s`;
  eventBanner.classList.add("on");
}
