/**
 * Finner tegningen på et bilde av et ark og klipper den ut: en maske for tegningen og omrisset som et polygon.
 * Først finnes arket (bordet rundt skal ikke med). Inni arket er det som skiller seg fra papiret (streker og farger)
 * tegningen, og alt som er omsluttet av streker (f.eks. det hvite inni en tegnet sirkel) regnes med, så figuren blir
 * hel.
 */

export type Piksler = { data: Uint8ClampedArray; width: number; height: number };
/** `deler`: ett omriss per del av tegningen (f.eks. en sol og strålene rundt). */
export type Utklipp = { bredde: number; hoyde: number; maske: Uint8Array; deler: [number, number][][] };

/** Medianen av en liste tall. */
function median(t: number[]): number {
  const s = [...t].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 255;
}

/** Gjennomsnittlig lysstyrke på arket i et vindu rundt hver piksel (for ujevnt lys). Bordet utenfor teller ikke. */
function lokaltSnitt(lys: Float32Array, ark: Uint8Array, w: number, h: number, r: number): Float32Array {
  // Integralbilder (sum av lys og antall arkpiksler), så hvert vindu er fire oppslag.
  const sum = new Float64Array((w + 1) * (h + 1));
  const ant = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rad = 0, radAnt = 0;
    for (let x = 0; x < w; x++) {
      if (ark[y * w + x]) (rad += lys[y * w + x]!), radAnt++;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + rad;
      ant[(y + 1) * (w + 1) + x + 1] = ant[y * (w + 1) + x + 1]! + radAnt;
    }
  }
  const vindu = (t: Float64Array, x0: number, y0: number, x1: number, y1: number) =>
    t[y1 * (w + 1) + x1]! - t[y0 * (w + 1) + x1]! - t[y1 * (w + 1) + x0]! + t[y0 * (w + 1) + x0]!;
  const ut = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const n = vindu(ant, x0, y0, x1, y1);
      ut[y * w + x] = n ? vindu(sum, x0, y0, x1, y1) / n : lys[y * w + x]!;
    }
  }
  return ut;
}

/** Gjør masken tynnere med `r` piksler. */
function krymp(m: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const inv = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) inv[i] = m[i] ? 0 : 1;
  const ut = utvid(inv, w, h, r);
  for (let i = 0; i < w * h; i++) ut[i] = ut[i] ? 0 : 1;
  return ut;
}

/** Det lyseste i et kvadrat rundt hver piksel (først bortover, så nedover). */
function lokaltMaks(lys: Float32Array, w: number, h: number, r: number): Float32Array {
  const rad = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, lys[y * w + k]!);
      rad[y * w + x] = m;
    }
  const ut = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, rad[k * w + x]!);
      ut[y * w + x] = m;
    }
  return ut;
}

/** Lysstyrken til papiret: blant de gråaktige pikslene, nesten de lyseste (det lyseste kan være gjenskinn). */
function papirniva(lys: Float32Array, metning: Float32Array): number {
  const t: number[] = [];
  for (let i = 0; i < lys.length; i += 3) if (metning[i]! < 40) t.push(lys[i]!);
  if (t.length < 50) return 255;
  t.sort((a, b) => a - b);
  return t[Math.floor(t.length * 0.9)]!;
}

/**
 * Finn arket: det største lyse, gråaktige området som henger sammen uten brå skifter. Lyset kan endre seg jevnt over
 * arket, men fra bordet til arket (og ved strekene) er det et brått skifte. Hullene (tegningen) fylles. Null hvis
 * det ikke finnes noe stort ark, f.eks. når arket er farget.
 */
function finnArk(lys: Float32Array, metning: Float32Array, w: number, h: number, niva: number): Uint8Array | null {
  // Papir er omtrent like lyst som det lyseste rundt seg. Bordet like ved arkkanten er mørkere enn arket ved siden av,
  // og blir en sperre, så området ikke kan snike seg ut langs en uskarp, skrå kant.
  const maks = lokaltMaks(lys, w, h, Math.max(6, Math.round(Math.min(w, h) / 40)));
  const kan = (i: number) => metning[i]! < 45 && lys[i]! > niva - 70 && lys[i]! > maks[i]! - 8;
  const merke = new Int32Array(w * h);
  const ko = new Int32Array(w * h);
  let best = 0, bestStorrelse = 0;
  // Start fra lyse punkter, og la hvert område vokse så lenge nabopunktene er nesten like lyse.
  for (let s = 0, nr = 1; s < w * h; s += 7) {
    if (merke[s] || !kan(s) || lys[s]! < niva - 12) continue;
    let inn = 0, ut = 0;
    merke[s] = nr;
    ko[inn++] = s;
    while (ut < inn) {
      const i = ko[ut++]!;
      const x = i % w;
      for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n < 0 || n >= w * h || merke[n] || !kan(n) || Math.abs(lys[n]! - lys[i]!) > 4) continue;
        // Også over to piksler, så en uskarp kant (som skifter litt i hvert steg) stopper veksten.
        const forrige = 2 * i - n;
        if (forrige >= 0 && forrige < w * h && Math.abs(lys[n]! - lys[forrige]!) > 7) continue;
        merke[n] = nr;
        ko[inn++] = n;
      }
    }
    if (inn > bestStorrelse) (best = nr), (bestStorrelse = inn);
    nr++;
  }
  if (bestStorrelse < w * h * 0.12) return null;
  // Fyll hullene: alt som ikke kan nås fra kanten av bildet uten å gå over arket.
  const kant: number[] = [];
  for (let x = 0; x < w; x++) kant.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) kant.push(y * w, y * w + w - 1);
  const utenfor = fyll(w, h, kant, (i) => merke[i] !== best);
  const ark = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (!utenfor[i]) ark[i] = 1;
  // Litt inn fra kanten, så skyggen langs arkkanten ikke blir med.
  return krymp(ark, w, h, 3);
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
  const lys = new Float32Array(w * h);
  const metning = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!;
    lys[i] = 0.3 * r + 0.59 * g + 0.11 * b;
    metning[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  // Arket. Finner vi det ikke (arket fyller hele bildet, eller er farget), brukes hele bildet.
  const niva = papirniva(lys, metning);
  const ark = finnArk(lys, metning, w, h, niva) ?? new Uint8Array(w * h).fill(1);
  let arkAreal = 0;
  for (let i = 0; i < w * h; i++) arkAreal += ark[i]!;

  // Papirfargen: medianen av de lyse, gråaktige pikslene på arket.
  const pr: number[] = [], pg: number[] = [], pb: number[] = [];
  for (let i = 0; i < w * h; i += 5)
    if (ark[i] && metning[i]! < 40 && lys[i]! > niva - 40) pr.push(data[i * 4]!), pg.push(data[i * 4 + 1]!), pb.push(data[i * 4 + 2]!);
  const [papirR, papirG, papirB] = [median(pr), median(pg), median(pb)];
  const snitt = lokaltSnitt(lys, ark, w, h, Math.max(8, Math.round(Math.min(w, h) / 12)));

  // Blekk: tydelig annen farge enn arket, eller mørkere enn arket rundt (skygger og ujevnt lys teller ikke).
  const blekk = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!ark[i]) continue;
    const r = data[i * 4]!, g = data[i * 4 + 1]!, b = data[i * 4 + 2]!;
    const fargeforskjell = Math.max(Math.abs(r - papirR), Math.abs(g - papirG), Math.abs(b - papirB));
    const morkere = snitt[i]! - lys[i]!;
    if (morkere > 28 || (fargeforskjell > 70 && metning[i]! > 40) || fargeforskjell > 110) blekk[i] = 1;
  }
  const tykk = utvid(blekk, w, h, 3);

  // Alt papiret kan nås fra utenfor arket uten å krysse en strek. Resten er figuren, også det hvite inni omrisset.
  const start: number[] = [];
  for (let x = 0; x < w; x++) start.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) start.push(y * w, y * w + w - 1);
  for (let i = 0; i < w * h; i++) if (!ark[i]) start.push(i);
  const ute = fyll(w, h, start, (i) => !ark[i] || !tykk[i]);
  const figur = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (!ute[i] && ark[i]) figur[i] = 1;

  // Alle deler av tegningen som ikke er støy: en sol og strålene rundt er flere deler, og alle skal med.
  const alle = deler(figur, w, h);
  const storst = alle[0]?.antall ?? 0;
  // For lite (bare støy) eller nesten hele arket (fant ikke papiret): ikke en tegning.
  if (storst < w * h * 0.01 || storst > arkAreal * 0.9) return null;
  const med = alle.filter((d) => d.antall >= Math.max(storst * 0.02, w * h * 0.0004)).slice(0, 40);
  const maske = new Uint8Array(w * h);
  for (const d of med) for (let i = 0; i < w * h; i++) if (d.maske[i]) maske[i] = 1;
  const konturer = med.map((d) => forenkle(sporKant(d.maske, w, h), 1.2)).filter((k) => k.length >= 3);
  if (konturer.length === 0) return null;
  return { bredde: w, hoyde: h, maske, deler: konturer };
}
