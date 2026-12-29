// Sjekker at alle banene i Klemløpet kan klares: at barnet kan nå forelderen, og hente alle tre stjernene på veien,
// uten å dunke borti noe. Bruker de samme kollisjonene som spillet (app/moro/klemlopet/fysikk.ts).
//
// Kjør fra apps/tidsklemma:  node scripts/klemlopet-loser.mjs  (eller med en banes id til slutt)
//
// Søket går over et rutenett og over tid (20 steg i sekundet): i hvert steg kan barnet stå stille eller flytte seg
// én rute i åtte retninger. Det sjekkes med to farter: en vanlig og en sakte barnefinger. Barnet regnes som litt
// større enn det er, så det er litt slingringsmonn.
import { registerHooks } from "node:module";

registerHooks({
  resolve(spesifikator, kontekst, neste) {
    try {
      return neste(spesifikator, kontekst);
    } catch (feil) {
      if (spesifikator.startsWith(".")) return neste(`${spesifikator}.ts`, kontekst);
      throw feil;
    }
  },
});

const { verdener, BREDDE: W, HOYDE: H, R_BARN: R, R_FORELDER: RF } = await import("../app/moro/klemlopet/baner.ts");
const { trefferFast, trefferBevegelig } = await import("../app/moro/klemlopet/fysikk.ts");

const DT = 0.05;
const MAKS_TID = 120;
const EKSTRA = 3;
const RETNINGER = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function los(bane, fart, ekstra = EKSTRA, bareMal = false) {
  const g = fart * DT;
  const kol = Math.floor(W / g) + 1;
  const rad = Math.floor(H / g) + 1;
  const n = kol * rad;
  const pkt = (i) => ({ x: (i % kol) * g, y: Math.floor(i / kol) * g });
  const fri = new Uint8Array(n);
  const stjerne = new Uint8Array(n);
  const mal = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = pkt(i);
    fri[i] = trefferFast(bane, p, ekstra) ? 0 : 1;
    bane.stjerner.forEach((s, k) => {
      if (Math.hypot(p.x - s.x, p.y - s.y) < R + 12 - 4) stjerne[i] |= 1 << k;
    });
    if (Math.hypot(p.x - bane.mal.x, p.y - bane.mal.y) < R + RF - 6 - 4) mal[i] = 1;
  }
  const naermest = (p) => {
    let best = -1, d = Infinity;
    for (let i = 0; i < n; i++) {
      if (!fri[i]) continue;
      const q = pkt(i), e = Math.hypot(q.x - p.x, q.y - p.y);
      if (e < d) (d = e), (best = i);
    }
    return best;
  };
  // Tilstand: rute × hvilke stjerner som er tatt (8 mulige). En bit per tilstand, oppdatert steg for steg.
  let naa = new Uint8Array(n * 8);
  const s0 = naermest(bane.start);
  naa[s0 * 8 + stjerne[s0]] = 1;
  const resultat = { mal: null, alle: null, stjerner: [null, null, null] };
  for (let t = 1; t * DT <= MAKS_TID; t++) {
    const tid = t * DT;
    const neste = new Uint8Array(n * 8);
    const trygg = new Int8Array(n).fill(-1);
    let noe = false;
    for (let i = 0; i < n; i++) {
      for (let m = 0; m < 8; m++) {
        if (!naa[i * 8 + m]) continue;
        const x = i % kol, y = Math.floor(i / kol);
        for (const [dx, dy] of RETNINGER) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= kol || ny >= rad) continue;
          const j = ny * kol + nx;
          if (!fri[j]) continue;
          if (trygg[j] === -1) trygg[j] = trefferBevegelig(bane, pkt(j), tid, ekstra) || trefferBevegelig(bane, pkt(j), tid - DT / 2, ekstra) ? 0 : 1;
          if (!trygg[j]) continue;
          const nm = m | stjerne[j];
          if (!neste[j * 8 + nm]) {
            neste[j * 8 + nm] = 1;
            noe = true;
            for (let k = 0; k < 3; k++) if (nm & (1 << k) && resultat.stjerner[k] === null) resultat.stjerner[k] = tid;
            if (mal[j]) {
              resultat.mal ??= tid;
              if (nm === 7) resultat.alle ??= tid;
            }
          }
        }
      }
    }
    if (resultat.alle !== null || (bareMal && resultat.mal !== null) || !noe) break;
    naa = neste;
  }
  return resultat;
}

// Gi en banes id for å sjekke bare den, f.eks.  node scripts/klemlopet-loser.mjs vulkanen
const kun = process.argv[2];
let feil = 0;
/** Hvor mye større barnet kunne vært og fortsatt kommet fram: et mål på hvor trangt det er. Mindre er vanskeligere. */
function slingring(bane) {
  let best = 0;
  for (let e = 4; e <= 32; e += 4) {
    if (los(bane, 140, e, true).mal === null) break;
    best = e;
  }
  return best;
}

const tekst = (t) => (t === null ? "UMULIG" : `${t.toFixed(1)} s`);
for (const verden of verdener) {
  console.log(`\n${verden.navn}`);
  for (const bane of verden.baner.filter((b) => !kun || b.id === kun)) {
    const vanlig = los(bane, 140);
    const sakte = los(bane, 70);
    const ok = vanlig.mal !== null && vanlig.alle !== null && sakte.mal !== null;
    if (!ok) feil++;
    console.log(
      `  ${ok ? "ok " : "FEIL"} ${bane.navn.padEnd(18)} nivå ${bane.niva}` +
        `  | til mål: ${tekst(vanlig.mal)}, alle stjerner: ${tekst(vanlig.alle)}` +
        `  | sakte: ${tekst(sakte.mal)}, alle stjerner: ${tekst(sakte.alle)}` +
        `  | slingring: ${slingring(bane)}`,
    );
  }
}
if (feil) {
  console.log(`\n${feil} bane(r) kan ikke klares.`);
  process.exit(1);
}
console.log("\nAlle banene kan klares.");
