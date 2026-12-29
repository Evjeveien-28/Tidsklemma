/** Små lyder laget i nettleseren (Web Audio), så det trengs ingen lydfiler. Starter etter første trykk. */

let ctx: AudioContext | null = null;
let pa = true;

export function settLyd(paa: boolean) {
  pa = paa;
}

/** Må kalles fra et trykk: nettleseren tillater lyd først da. */
export function vekk() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(fra: number, til: number, varighet: number, type: OscillatorType = "sine", styrke = 0.18, forsinkelse = 0) {
  if (!pa || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + forsinkelse;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(fra, t0);
  o.frequency.exponentialRampToValueAtTime(til, t0 + varighet);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(styrke, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + varighet);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + varighet + 0.02);
}

export const lyder = {
  grep: () => tone(500, 700, 0.08),
  oi: () => tone(320, 140, 0.18, "square", 0.07),
  stjerne: () => (tone(900, 1400, 0.15), tone(1300, 1800, 0.2, "sine", 0.14, 0.08)),
  klem: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.24, "triangle", 0.12, i * 0.12)),
};
