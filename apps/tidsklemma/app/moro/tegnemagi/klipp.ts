/**
 * Finner tegningen på et bilde av et ark og klipper den ut: en maske for tegningen og omrisset som et polygon.
 * Arket antas å være lyst og jevnt. Det som skiller seg fra arket (streker og farger) er tegningen, og alt som er
 * omsluttet av streker (f.eks. det hvite inni en tegnet sirkel) regnes med, så figuren blir hel.
 */

export type Piksler = { data: Uint8ClampedArray; width: number; height: number };
/** `deler`: ett omriss per del av tegningen (f.eks. en sol og strålene rundt). */
export type Utklipp = { bredde: number; hoyde: number; maske: Uint8Array; deler: [number, number][][] };

/** Medianen av en liste tall. */
function median(t: number[]): number {
  const s = [...t].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 255;
}

/** Fargen på arket: medianen langs kanten av bildet. */
function arkfarge(p: Piksler): [number, number, number] {
  const r: number[] = [], g: number[] = [], b: number[] = [];
  const { width: w, height: h, data } = p;
  const ta = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    r.push(data[i]!); g.push(data[i + 1]!); b.push(data[i + 2]!);
  };
  for (let x = 0; x < w; x += 2) { ta(x, 1); ta(x, h - 2); }
  for (let y = 0; y < h; y += 2) { ta(1, y); ta(w - 2, y); }
  return [median(r), median(g), median(b)];
}

/** Gjennomsnittlig lysstyrke i et vindu rundt hver piksel (for ujevnt lys over arket). */
function lokaltSnitt(lys: Float32Array, w: number, h: number, r: number): Float32Array {
  // Integralbilde, så hvert vindu er fire oppslag.
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rad = 0;
    for (let x = 0; x < w; x++) {
      rad += lys[y * w + x]!;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + rad;
    }
  }
  const ut = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const s = sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!;
      ut[y * w + x] = s / ((y1 - y0) * (x1 - x0));
    }
  }
  return ut;
}

/** Gjør masken tykkere med `r` piksler, så små hull i strekene lukkes. */
function utvid(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  let a = m;
  for (let n = 0; n < r; n++) {
    const b = new Uint8Array(a);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (a[y * w + x]) continue;
        if ((x > 0 && a[y * w + x - 1]) || (x < w - 1 && a[y * w + x + 1]) || (y > 0 && a[(y - 1) * w + x]) || (y < h - 1 && a[(y + 1) * w + x])) b[y * w + x] = 1;
      }
    a = b;
  }
  return a;
}

/** Fyll fra `start`-pikslene over alt der `kan(i)` er sant. Gir 1 for det som ble nådd. */
function fyll(w: number, h: number, start: number[], kan: (i: number) => boolean): Uint8Array {
  const naadd = new Uint8Array(w * h);
  const ko = new Int32Array(w * h);
  let inn = 0, ut = 0;
  for (const s of start) if (kan(s) && !naadd[s]) { naadd[s] = 1; ko[inn++] = s; }
  while (ut < inn) {
    const i = ko[ut++]!;
    const x = i % w, y = (i - x) / w;
    const naboer = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1];
    for (const n of naboer) if (n >= 0 && !naadd[n] && kan(n)) { naadd[n] = 1; ko[inn++] = n; }
  }
  return naadd;
}

/** De sammenhengende delene av masken, største først. */
function deler(m: Uint8Array, w: number, h: number): { maske: Uint8Array; antall: number }[] {
  const merke = new Uint8Array(w * h);
  const ut: { maske: Uint8Array; antall: number }[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || merke[i]) continue;
    const del = fyll(w, h, [i], (j) => Boolean(m[j]) && !merke[j]);
    let antall = 0;
    for (let j = 0; j < w * h; j++) if (del[j]) { merke[j] = 1; antall++; }
    ut.push({ maske: del, antall });
  }
  return ut.sort((x, y) => y.antall - x.antall);
}

/** Omrisset av masken, som punkter rundt kanten (Moore-nabosporing). */
function sporKant(m: Uint8Array, w: number, h: number): [number, number][] {
  const er = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  let start = -1;
  for (let i = 0; i < w * h; i++) if (m[i]) { start = i; break; }
  if (start < 0) return [];
  const sx = start % w, sy = (start - sx) / w;
  // Naboer med klokka, fra vest.
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1], dy = [0, -1, -1, -1, 0, 1, 1, 1];
  const punkter: [number, number][] = [[sx, sy]];
  let x = sx, y = sy, fra = 0;
  for (let steg = 0; steg < w * h * 2; steg++) {
    let funnet = false;
    for (let k = 0; k < 8; k++) {
      const d = (fra + k) % 8;
      const nx = x + dx[d]!, ny = y + dy[d]!;
      if (er(nx, ny)) {
        x = nx; y = ny;
        fra = (d + 6) % 8;
        funnet = true;
        break;
      }
    }
    if (!funnet || (x === sx && y === sy)) break;
    punkter.push([x, y]);
  }
  return punkter;
}

/** Færre punkter langs omrisset (Douglas–Peucker), så 3D-figuren blir lett. */
function forenkle(p: [number, number][], toleranse: number): [number, number][] {
  if (p.length < 3) return p;
  const avstand = (q: [number, number], a: [number, number], b: [number, number]) => {
    const [x, y] = q, [x1, y1] = a, [x2, y2] = b;
    const l = Math.hypot(x2 - x1, y2 - y1) || 1;
    return Math.abs((y2 - y1) * x - (x2 - x1) * y + x2 * y1 - y2 * x1) / l;
  };
  const dp = (a: number, b: number, ut: number[]) => {
    let maks = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = avstand(p[i]!, p[a]!, p[b]!);
      if (d > maks) { maks = d; idx = i; }
    }
    if (maks > toleranse && idx > 0) { dp(a, idx, ut); ut.push(idx); dp(idx, b, ut); }
  };
  const ut = [0];
  dp(0, p.length - 1, ut);
  ut.push(p.length - 1);
  return ut.map((i) => p[i]!);
}

/** Klipp ut tegningen. Null hvis vi ikke finner noe som ligner en tegning. */
export function klippUt(p: Piksler): Utklipp | null {
  const { width: w, height: h, data } = p;
  const [pr, pg, pb] = arkfarge(p);
  const lys = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) lys[i] = 0.3 * data[i * 4]! + 0.59 * data[i * 4 + 1]! + 0.11 * data[i * 4 + 2]!;
  const snitt = lokaltSnitt(lys, w, h, Math.max(8, Math.round(Math.min(w, h) / 12)));

  // Blekk: tydelig annen farge enn arket, eller mørkere enn arket rundt (skygger og ujevnt lys teller ikke).
  const blekk = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!;
    const fargeforskjell = Math.max(Math.abs(r - pr), Math.abs(g - pg), Math.abs(b - pb));
    const metning = Math.max(r, g, b) - Math.min(r, g, b);
    const morkere = snitt[i]! - lys[i]!;
    if (morkere > 28 || (fargeforskjell > 70 && metning > 40) || (fargeforskjell > 110)) blekk[i] = 1;
  }
  const tykk = utvid(blekk, w, h, 3);

  // Alt arket kan nås fra kanten uten å krysse en strek. Resten er figuren, også det hvite inni omrisset.
  const kant: number[] = [];
  for (let x = 0; x < w; x++) kant.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) kant.push(y * w, y * w + w - 1);
  const ute = fyll(w, h, kant, (i) => !tykk[i]);
  const figur = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (!ute[i]) figur[i] = 1;

  // Alle deler av tegningen som ikke er støy: en sol og strålene rundt er flere deler, og alle skal med.
  const alle = deler(figur, w, h);
  const storst = alle[0]?.antall ?? 0;
  // For lite (bare støy) eller nesten hele bildet (fant ikke arket): ikke en tegning.
  if (storst < w * h * 0.01 || storst > w * h * 0.9) return null;
  const med = alle.filter((d) => d.antall >= Math.max(storst * 0.02, w * h * 0.0004)).slice(0, 40);
  const maske = new Uint8Array(w * h);
  for (const d of med) for (let i = 0; i < w * h; i++) if (d.maske[i]) maske[i] = 1;
  const konturer = med.map((d) => forenkle(sporKant(d.maske, w, h), 1.2)).filter((k) => k.length >= 3);
  if (konturer.length === 0) return null;
  return { bredde: w, hoyde: h, maske, deler: konturer };
}
