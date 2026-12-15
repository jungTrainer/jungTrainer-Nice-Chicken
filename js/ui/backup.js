// 설정의 수동 백업/불러오기 화면.
// main.js에서 그대로 옮긴 클래식 전역 스크립트다(동작 변경 없음).
// 함수 정의만 있으며 index.html에서 main.js보다 먼저 불러온다.

/* --------------------
   Save/Load + Offline
-------------------- */

function ensureSaveTransferUI() {
  const modal = document.getElementById("modalSettings");
  const box = modal ? modal.querySelector(".modal") : null;
  if (!box || document.getElementById("saveTransferBox")) return;

  const card = document.createElement("div");
  card.className = "card";
  card.id = "saveTransferBox";
  card.style.cssText =
    "margin:10px 0; flex-direction:column; align-items:stretch; gap:8px;";
  card.innerHTML = `
    <div class="info" style="width:100%;">
      <h4 style="margin:0;">💾 수동 백업 / 불러오기</h4>
      <p style="margin-top:5px;">진행을 따로 보관하고 필요할 때 다시 불러올 수 있어요.</p>
    </div>
    <textarea id="saveTransferText" rows="5" placeholder="백업 내용을 복사하거나 붙여넣으세요." style="width:100%; box-sizing:border-box; resize:vertical; font-size:16px;"></textarea>
    <div class="row">
      <button class="btn alt" id="exportSaveBtn">백업 만들기</button>
      <button class="btn gray" id="copySaveBtn">복사</button>
    </div>
    <div class="row">
      <button class="btn" id="importSaveBtn">백업 불러오기</button>
      <button class="btn gray" id="clearSaveTransferBtn">내용 지우기</button>
    </div>
    <div class="note">※ 다른 기기/브라우저로 옮길 때는 백업 만들기 → 복사 → 별도 메모장에 보관하세요.</div>
  `;

  const note = box.querySelector(":scope > .note");
  if (note) box.insertBefore(card, note);
  else box.appendChild(card);

  const text = card.querySelector("#saveTransferText");
  const exportBtn = card.querySelector("#exportSaveBtn");
  const copyBtn = card.querySelector("#copySaveBtn");
  const importBtn = card.querySelector("#importSaveBtn");
  const clearBtn = card.querySelector("#clearSaveTransferBtn");
  const bind = (el, evt, fn) => {
    if (typeof safeOn === "function") safeOn(el, evt, fn);
    else if (el && typeof el.addEventListener === "function")
      el.addEventListener(evt, fn);
  };

  bind(exportBtn, "click", () => {
    const raw = exportSaveData();
    if (!raw) {
      showToast("백업 생성에 실패했어요.");
      return;
    }
    text.value = raw;
    text.focus();
    text.select();
    showToast("백업 JSON을 만들었어요.");
  });

  bind(copyBtn, "click", async () => {
    if (!text.value.trim()) {
      text.value = exportSaveData();
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text.value);
      } else {
        text.focus();
        text.select();
        document.execCommand("copy");
      }
      showToast("백업 JSON을 복사했어요.");
    } catch (e) {
      console.error("[save-export] clipboard failed", e);
      text.focus();
      text.select();
      showToast("복사 실패! 직접 전체 선택 후 복사해 주세요.");
    }
  });

  bind(importBtn, "click", () => {
    importSaveData(text.value);
  });

  bind(clearBtn, "click", () => {
    text.value = "";
    showToast("백업 입력창을 비웠어요.");
  });
}
