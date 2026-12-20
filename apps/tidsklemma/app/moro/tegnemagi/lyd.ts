/**
 * Små tegneserielyder laget i nettleseren (Web Audio), så det trengs ingen lydfiler: boing, pop, sus og pling.
 * Nettleseren tillater lyd først etter et trykk, så `vekk()` kalles fra knappene.
 */

let ctx: AudioContext | null = null;
let pa = true;

export function settLyd(paa: boolean) {
  pa = paa;
}

/** Start lyden etter et trykk (kreves av nettleseren). */
export function vekk() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(type: OscillatorType, fra: number, til: number, varighet: number, styrke = 0.25, forsinkelse = 0) {
  if (!pa || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime + forsinkelse;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fra, t0);
  osc.frequency.exponentialRampToValueAtTime(til, t0 + varighet);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(styrke, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + varighet);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + varighet + 0.02);
}

/** Fjærende «boing» når figuren lander eller blir trykket på. */
export function boing() {
  if (!pa || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const vibrato = ctx.createOscillator();
  const dybde = ctx.createGain();
  const g = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(520, t0);
  osc.frequency.exponentialRampToValueAtTime(140, t0 + 0.35);
  vibrato.frequency.value = 22;
  dybde.gain.value = 40;
  vibrato.connect(dybde).connect(osc.frequency);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  vibrato.start(t0);
  osc.stop(t0 + 0.42);
  vibrato.stop(t0 + 0.42);
}

/** Kort «pop» når figuren sprekker eller kommer fram. */
export function pop() {
  tone("sine", 900, 180, 0.12, 0.35);
}

/** «Sus» når figuren flyr av gårde. */
export function sus() {
  if (!pa || !ctx || ctx.state !== "running") return;
  const t0 = ctx.currentTime;
  const lengde = 0.6;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * lengde), ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const kilde = ctx.createBufferSource();
  kilde.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(300, t0);
  filter.frequency.exponentialRampToValueAtTime(2400, t0 + lengde);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.2);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + lengde);
  kilde.connect(filter).connect(g).connect(ctx.destination);
  kilde.start(t0);
}

/** Lyst «pling-pling» til konfetti. */
export function pling() {
  tone("sine", 1320, 1320, 0.18, 0.15);
  tone("sine", 1760, 1760, 0.22, 0.12, 0.09);
}
