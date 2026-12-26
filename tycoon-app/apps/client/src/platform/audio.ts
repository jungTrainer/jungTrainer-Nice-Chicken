// 8비트 효과음과 배경음악. 소리 파일 없이 그 자리에서 만든다. 가락은 이 게임을 위해 새로 지었다.
export type Mood = "shop" | "fever" | "battle" | "ride";
/** 한 줄이 8분음표 32개(4마디). 0은 쉼표, 숫자는 라(440)에서 떨어진 반음 수 */
const SONGS: Record<Mood, { step: number; lead: number[]; bass: number[] }> = {
  shop: { step: 0.2, lead: [3, 0, 7, 0, 10, 7, 12, 0, 10, 0, 7, 0, 5, 3, 5, 0, 3, 0, 7, 0, 10, 12, 15, 0, 14, 0, 10, 0, 7, 0, 0, 0], bass: [-21, 0, -14, 0, -21, 0, -14, 0, -16, 0, -9, 0, -16, 0, -9, 0, -21, 0, -14, 0, -21, 0, -14, 0, -14, 0, -7, 0, -14, 0, -7, 0] },
  fever: { step: 0.13, lead: [15, 12, 15, 19, 15, 12, 10, 12, 14, 10, 14, 17, 14, 10, 7, 10, 15, 12, 15, 19, 22, 19, 15, 19, 17, 14, 17, 22, 24, 22, 19, 17], bass: [-9, -9, -21, -9, -9, -9, -21, -9, -14, -14, -26, -14, -14, -14, -26, -14, -9, -9, -21, -9, -9, -9, -21, -9, -14, -14, -26, -14, -7, -7, -19, -7] },
  ride: { step: 0.14, lead: [7, 7, 10, 12, 0, 12, 15, 12, 10, 0, 7, 10, 7, 5, 3, 0, 5, 5, 8, 10, 0, 10, 14, 10, 12, 0, 10, 7, 10, 12, 15, 0], bass: [-21, 0, -9, 0, -21, 0, -9, 0, -16, 0, -4, 0, -16, 0, -4, 0, -19, 0, -7, 0, -19, 0, -7, 0, -14, 0, -2, 0, -14, -12, -10, -9] },
  battle: { step: 0.15, lead: [12, 0, 12, 15, 0, 12, 10, 0, 8, 0, 8, 12, 0, 8, 7, 0, 12, 0, 12, 15, 0, 17, 19, 0, 17, 15, 14, 15, 14, 12, 11, 7], bass: [-12, -12, 0, -12, -12, -12, 0, -12, -16, -16, 0, -16, -16, -16, 0, -16, -12, -12, 0, -12, -12, -12, 0, -12, -14, -14, 0, -14, -17, -17, 0, -17] },
};
export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private lastTap = 0;
  music = true;
  mood: Mood = "shop";
  private beat = 0;
  private nextAt = 0;
  private playing: Mood = "shop";
  /** 브라우저는 손가락이 닿은 뒤에만 소리를 허용한다. */
  unlock() {
    if (!this.enabled && !this.music) return;
    try { this.ctx ??= new AudioContext(); if (this.ctx.state === "suspended") void this.ctx.resume(); } catch { this.enabled = this.music = false; }
  }
  pause() { void this.ctx?.suspend().catch(() => {}); }
  private note(freq: number, at: number, len: number, vol = 0.05, type: OscillatorType = "square", to = freq, bgm = false) {
    const c = this.ctx; if (!c || !(bgm ? this.music : this.enabled) || c.state !== "running") return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  /** 화면을 그릴 때마다 불러 조금 앞의 음까지만 미리 걸어 둔다. */
  tick() {
    const c = this.ctx; if (!c || !this.music || c.state !== "running") return;
    if (this.playing !== this.mood) { this.playing = this.mood; this.beat = 0; this.nextAt = Math.max(this.nextAt, c.currentTime + 0.02); }
    const song = SONGS[this.playing];
    if (this.nextAt < c.currentTime) this.nextAt = c.currentTime + 0.05;
    while (this.nextAt < c.currentTime + 0.25) {
      const i = this.beat % 32, at = this.nextAt - c.currentTime, lead = song.lead[i]!, bass = song.bass[i]!, quiet = this.playing === "shop" ? 0.011 : 0.015;
      // 네 바퀴에 한 번은 가락을 쉬게 해 덜 질리게 한다.
      if (lead && !(this.playing === "shop" && Math.floor(this.beat / 32) % 4 === 3)) this.note(440 * 2 ** (lead / 12), at, song.step * 0.9, quiet, "square", undefined, true);
      if (bass) this.note(440 * 2 ** (bass / 12), at, song.step * 1.1, quiet * 2.2, "triangle", undefined, true);
      if (this.playing !== "shop" && i % 4 === 2) this.note(1800, at, 0.03, 0.006, "square", 900, true);
      this.nextAt += song.step; this.beat++;
    }
  }
  private tune(notes: number[], step = 0.07, vol = 0.05) { notes.forEach((f, i) => this.note(f, i * step, step * 1.6, vol)); }
  /** 불을 키울 때. 불이 셀수록 높은 소리 */
  heat(p: number) { const n = performance.now(); if (n - this.lastTap < 45) return; this.lastTap = n; this.note(150 + p * 130, 0, 0.06, 0.03, "triangle", 260 + p * 200); }
  /** 바삭하게 건졌을 때. 콤보가 이어지면 음이 한 칸씩 올라간다. */
  scoop(combo: number) { const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, combo % 8)]! / 12); this.note(f, 0, 0.06, 0.045); this.note(f * 1.5, 0.045, 0.1, 0.04); this.note(2600, 0, 0.03, 0.014, "square", 4200); }
  coin(n: number) { this.note(988 + (n % 5) * 60, 0, 0.05, 0.03, "square", 1320 + (n % 5) * 80); }
  swish() { this.note(420, 0, 0.07, 0.022, "triangle", 720); }
  stir() { this.tune([300, 360, 300, 360, 420, 500], 0.09, 0.03); }
  tap(combo: number) { const n = performance.now(); if (n - this.lastTap < 45) return; this.lastTap = n; const f = 330 + Math.min(combo, 100) * 3; this.note(f, 0, 0.05, 0.028, "triangle", f * 1.5); }
  buy() { this.tune([523, 784], 0.05); }
  open() { this.tune([523, 659, 784, 1047]); }
  milestone() { this.tune([659, 784, 988, 1319], 0.06); }
  group() { this.tune([784, 784, 1047], 0.09); }
  right() { this.tune([880, 1175], 0.045); }
  wrong() { this.note(180, 0, 0.18, 0.06, "sawtooth", 90); }
  crisp() { this.note(1200, 0, 0.05, 0.05, "square", 2400); this.tune([1047, 1568, 2093], 0.04, 0.045); }
  tip() { this.tune([988, 1319], 0.05, 0.035); }
  guest() { this.tune([659, 880, 1109, 1319], 0.06); }
  hen() { this.tune([1047, 880, 1047, 880, 1047], 0.05); }
  peck(n: number) { this.note(700 + n * 120, 0, 0.07, 0.05, "square", 1000 + n * 160); }
  fever() { this.tune([523, 659, 784, 1047, 784, 1047, 1319, 1568], 0.045, 0.06); }
  count(last: boolean) { this.note(last ? 1047 : 523, 0, last ? 0.35 : 0.14, 0.06); }
  lose() { this.tune([440, 392, 330, 262], 0.13, 0.05); }
  big() { this.tune([392, 523, 659, 784, 1047, 1319], 0.055, 0.06); }
}
