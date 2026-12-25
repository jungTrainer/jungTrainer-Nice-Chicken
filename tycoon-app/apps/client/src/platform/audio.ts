// 8비트 효과음. 소리 파일 없이 그 자리에서 만든다.
export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private lastTap = 0;
  /** 브라우저는 손가락이 닿은 뒤에만 소리를 허용한다. */
  unlock() {
    if (!this.enabled) return;
    try { this.ctx ??= new AudioContext(); if (this.ctx.state === "suspended") void this.ctx.resume(); } catch { this.enabled = false; }
  }
  pause() { void this.ctx?.suspend().catch(() => {}); }
  private note(freq: number, at: number, len: number, vol = 0.05, type: OscillatorType = "square", to = freq) {
    const c = this.ctx; if (!c || !this.enabled || c.state !== "running") return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + 0.02);
  }
  private tune(notes: number[], step = 0.07, vol = 0.05) { notes.forEach((f, i) => this.note(f, i * step, step * 1.6, vol)); }
  tap(combo: number) { const n = performance.now(); if (n - this.lastTap < 45) return; this.lastTap = n; const f = 330 + Math.min(combo, 100) * 3; this.note(f, 0, 0.05, 0.028, "triangle", f * 1.5); }
  buy() { this.tune([523, 784], 0.05); }
  open() { this.tune([523, 659, 784, 1047]); }
  milestone() { this.tune([659, 784, 988, 1319], 0.06); }
  group() { this.tune([784, 784, 1047], 0.09); }
  right() { this.tune([880, 1175], 0.045); }
  wrong() { this.note(180, 0, 0.18, 0.06, "sawtooth", 90); }
  big() { this.tune([392, 523, 659, 784, 1047, 1319], 0.055, 0.06); }
}
