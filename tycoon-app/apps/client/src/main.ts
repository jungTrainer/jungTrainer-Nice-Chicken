import "./fonts.css";
import "./ui/style.css";
import { newState, deserialize, type GameState } from "./core/state.ts";
import { Api } from "./platform/api.ts";
import { Sound } from "./platform/audio.ts";
import { CloudSave } from "./platform/cloud.ts";
import { saveSlots, webStorage } from "./platform/storage.ts";
import { LocalWallet, RemoteWallet } from "./platform/wallet.ts";
import { Scene } from "./render/scene.ts";
import { loadSheets } from "./render/sprites.ts";
import { Game } from "./ui/game.ts";

/** 서버 주소가 있으면 출시 구성(서버 지갑·서버 저장), 없으면 기기 안에서만 도는 체험판이다. */
const apiUrl = import.meta.env["VITE_API_URL"] as string | undefined;

async function boot() {
  const root = document.getElementById("app")!, storage = webStorage(), slots = saveSlots(storage), now = Date.now();
  let state: GameState | null = null;
  for (const data of slots.load()) if ((state = deserialize(data, now))) break;
  state ??= newState(now, crypto.getRandomValues(new Uint32Array(1))[0]);
  const api = apiUrl ? new Api(apiUrl, storage) : null, sheets = await loadSheets();
  const game = new Game({
    state, root, storage, api, sound: new Sound(), demo: !api,
    scene: (c: HTMLCanvasElement) => new Scene(c, sheets), save: (d: string) => slots.save(d),
    wallet: api ? new RemoteWallet(api, storage) : new LocalWallet(storage), cloud: api ? new CloudSave(api, storage) : null,
    parse: (t: string) => deserialize(t, Date.now()),
  });
  game.start();
  if (import.meta.env.DEV || import.meta.env.MODE === "test") (window as unknown as { game: Game }).game = game;
}
boot().catch((e: unknown) => {
  console.error(e);
  const p = document.createElement("p");
  p.style.cssText = "margin:auto;padding:24px;color:#FFF4DC;text-align:center";
  p.textContent = "게임을 불러오지 못했어요. 새로고침해 주세요.";
  document.getElementById("app")!.replaceChildren(p);
});
