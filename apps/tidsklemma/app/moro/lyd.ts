/** Små lyder laget i nettleseren (Web Audio), så det trengs ingen lydfiler. Felles for spillene i Moro. */

let ctx: AudioContext | null = null;
let pa = true;

export function settLyd(paa: boolean) {
  pa = paa;
  if (!paa && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
}

export const erLydPa = () => pa;

/** Må kalles fra et trykk: nettleseren tillater lyd først da. */
export function vekk() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

const klar = () => (pa && ctx && ctx.state === "running" ? ctx : null);

function tone(fra: number, til: number, varighet: number, type: OscillatorType = "sine", styrke = 0.18, forsinkelse = 0) {
  const c = klar();
  if (!c) return;
  const t0 = c.currentTime + forsinkelse;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(fra, t0);
  o.frequency.exponentialRampToValueAtTime(til, t0 + varighet);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(styrke, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + varighet);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + varighet + 0.02);
}

/**
 * En prompelyd: en dyp, skurrende tone som synker og blafrer, gjennom et filter så den blir myk og rund.
 * Litt tilfeldig hver gang, så ingen promper er like. `styrke` 1 er full, mindre er en liten en.
 */
function prompe(styrke = 1) {
  const c = klar();
  if (!c) return;
  const t0 = c.currentTime;
  const varighet = (0.35 + Math.random() * 0.5) * (0.6 + 0.4 * styrke);
  const grunn = 65 + Math.random() * 55;
  const o = c.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(grunn * 1.7, t0);
  o.frequency.exponentialRampToValueAtTime(grunn, t0 + varighet);
  const blafr = c.createOscillator();
  blafr.frequency.value = 14 + Math.random() * 16;
  const blafrStyrke = c.createGain();
  blafrStyrke.gain.value = grunn * 0.4;
  blafr.connect(blafrStyrke).connect(o.frequency);
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 500 + Math.random() * 300;
  filter.Q.value = 5;
  const g = c.createGain();
  const topp = 0.4 * styrke;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(topp, t0 + 0.03);
  g.gain.setValueAtTime(topp * 0.8, t0 + varighet * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + varighet);
  o.connect(filter).connect(g).connect(c.destination);
  o.start(t0);
  blafr.start(t0);
  o.stop(t0 + varighet + 0.05);
  blafr.stop(t0 + varighet + 0.05);
}

export const lyder = {
  grep: () => tone(500, 700, 0.08),
  oi: () => tone(320, 140, 0.18, "square", 0.07),
  stjerne: () => (tone(900, 1400, 0.15), tone(1300, 1800, 0.2, "sine", 0.14, 0.08)),
  klem: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.24, "triangle", 0.12, i * 0.12)),
  nam: () => (tone(340, 220, 0.09, "triangle", 0.16), tone(300, 190, 0.1, "triangle", 0.16, 0.13)),
  hurra: () => [659, 784, 988, 1318].forEach((f, i) => tone(f, f * 1.01, 0.2, "triangle", 0.11, i * 0.09)),
  tut: () => (tone(392, 392, 0.35, "square", 0.06), tone(330, 330, 0.55, "square", 0.06, 0.4)),
  prompe,
};
