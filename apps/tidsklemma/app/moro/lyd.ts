/** Små lyder laget i nettleseren (Web Audio), så det trengs ingen lydfiler. Felles for spillene i Moro. */

let ctx: AudioContext | null = null;
let pa = true;

export function settLyd(paa: boolean) {
  pa = paa;
  if (!paa && typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (!paa) musikk.stopp();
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
  /** «Boing»: en tone som glir oppover, til hopp. */
  hopp: () => (tone(260, 620, 0.16, "square", 0.06), tone(390, 930, 0.14, "sine", 0.1)),
  prompe,
};

/*
 * Eventyrmusikk, laget mens den spilles: melodi, bass og trommer over d-moll, B, F, C, i 132 slag i minuttet.
 * Åtte takter med åttendedeler som går i ring. Tonene legges i kø litt fram i tid, så den ikke hakker.
 */
const MELODI = [
  [74, 0, 69, 74, 77, 0, 76, 74], [70, 0, 74, 77, 82, 0, 81, 77], [77, 0, 72, 77, 81, 0, 79, 77], [76, 0, 72, 76, 79, 77, 76, 72],
  [74, 0, 69, 74, 77, 0, 81, 0], [82, 0, 81, 77, 74, 0, 77, 0], [81, 0, 79, 77, 76, 0, 77, 79], [76, 0, 0, 0, 73, 0, 76, 0],
];
const BASS = [50, 46, 53, 48, 50, 46, 53, 45];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
let musikkTimer: ReturnType<typeof setInterval> | null = null;
let musikkUt: GainNode | null = null;
let stoy: AudioBuffer | null = null;

function spillNote(c: AudioContext, ut: AudioNode, f: number, t: number, varighet: number, type: OscillatorType, styrke: number, filter?: number) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(styrke, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + varighet);
  let inn: AudioNode = g;
  if (filter) {
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = filter;
    g.connect(lp);
    inn = lp;
  }
  o.connect(g);
  inn.connect(ut);
  o.start(t);
  o.stop(t + varighet + 0.02);
}

function tromme(c: AudioContext, ut: AudioNode, t: number, slag: "kick" | "skarp" | "hatt") {
  if (slag === "kick") {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(ut);
    o.start(t);
    o.stop(t + 0.18);
    return;
  }
  if (!stoy) {
    stoy = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate);
    const d = stoy.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const k = c.createBufferSource();
  k.buffer = stoy;
  const f = c.createBiquadFilter();
  f.type = slag === "hatt" ? "highpass" : "bandpass";
  f.frequency.value = slag === "hatt" ? 7000 : 1800;
  const g = c.createGain();
  const lengde = slag === "hatt" ? 0.04 : 0.14;
  g.gain.setValueAtTime(slag === "hatt" ? 0.18 : 0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + lengde);
  k.connect(f).connect(g).connect(ut);
  k.start(t);
  k.stop(t + lengde + 0.02);
}

export const musikk = {
  start() {
    const c = klar();
    if (!c || musikkTimer) return;
    musikkUt = c.createGain();
    musikkUt.gain.value = 0.09;
    musikkUt.connect(c.destination);
    const ut = musikkUt;
    const steg = 60 / 132 / 2;
    let neste = c.currentTime + 0.1;
    let i = 0;
    musikkTimer = setInterval(() => {
      while (neste < c.currentTime + 0.15) {
        const takt = Math.floor(i / 8) % 8, slag = i % 8;
        const m = MELODI[takt]![slag]!;
        if (m) spillNote(c, ut, hz(m), neste, steg * 1.6, "square", 0.32, 2400);
        const b = BASS[takt]!;
        if (slag !== 1 && slag !== 5) spillNote(c, ut, hz(slag === 3 || slag === 7 ? b + 12 : b), neste, steg * 0.9, "triangle", 0.9);
        if (slag === 0 || slag === 4) tromme(c, ut, neste, "kick");
        if (slag === 2 || slag === 6) tromme(c, ut, neste, "skarp");
        tromme(c, ut, neste, "hatt");
        neste += steg;
        i++;
      }
    }, 30);
  },
  stopp() {
    if (musikkTimer) clearInterval(musikkTimer);
    musikkTimer = null;
    if (musikkUt && ctx) {
      musikkUt.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      const ut = musikkUt;
      setTimeout(() => ut.disconnect(), 400);
    }
    musikkUt = null;
  },
};
