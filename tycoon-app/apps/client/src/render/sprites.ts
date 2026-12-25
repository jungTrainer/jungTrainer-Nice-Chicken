import atlas from "./atlas.json";
import atlasUrl from "./atlas.png";
import bgUrl from "./bg.png";

export type Sprite = keyof typeof atlas.sprites;
export const SPRITES = atlas.sprites as unknown as Record<Sprite, [number, number, number, number]>;
export const hasSprite = (id: string): id is Sprite => Object.hasOwn(atlas.sprites, id);

/** 그림 한 조각을 화면 요소로. 한 장(아틀라스)을 잘라 쓰므로 이미지 요청이 한 번뿐이다. */
export function icon(id: Sprite, scale = 2, cls = ""): HTMLElement {
  const [x, y, w, h] = SPRITES[id], e = document.createElement("i");
  e.className = "px " + cls;
  e.setAttribute("aria-hidden", "true");
  e.style.cssText = `width:${w * scale}px;height:${h * scale}px;background-image:url(${atlasUrl});background-size:${atlas.width * scale}px ${atlas.height * scale}px;background-position:${-x * scale}px ${-y * scale}px`;
  return e;
}
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("그림을 불러오지 못했습니다.")); i.src = src; });
export const loadSheets = async () => { const [a, b] = await Promise.all([load(atlasUrl), load(bgUrl)]); return { atlas: a, bg: b }; };
