/**
 * Kollisjonene i Klemløpet, uten noe tegning. Brukes både av spillmotoren og av løseren som sjekker at hver bane
 * kan klares (`scripts/klemlopet-loser.mts`), så de to alltid er enige om hva som er i veien.
 */
import { BREDDE as W, HOYDE as H, R_BARN as R, type Bane, type Bevegelig, type Punkt } from "./baner";

/** Hvor noe som beveger seg er ved et tidspunkt: fram og tilbake langs en linje, rundt i en sirkel eller rundt en rute. */
export function plass(b: Bevegelig, tid: number): Punkt {
  if (b.type === "sirkel") {
    const v = tid * b.fart * (b.retning ?? 1) + (b.fase ?? 0);
    return { x: b.senter.x + Math.cos(v) * b.radius, y: b.senter.y + Math.sin(v) * b.radius };
  }
  if (b.type === "linje") {
    const lengde = Math.hypot(b.til.x - b.fra.x, b.til.y - b.fra.y) || 1;
    const fase = ((tid * b.fart) / lengde + (b.fase ?? 0)) % 2;
    const t = fase < 1 ? fase : 2 - fase;
    return { x: b.fra.x + (b.til.x - b.fra.x) * t, y: b.fra.y + (b.til.y - b.fra.y) * t };
  }
  // Rute: rundt og rundt gjennom punktene, med jevn fart.
  const deler = b.punkter.map((p, i) => {
    const q = b.punkter[(i + 1) % b.punkter.length]!;
    return { p, q, l: Math.hypot(q.x - p.x, q.y - p.y) };
  });
  const omkrets = deler.reduce((sum, d) => sum + d.l, 0) || 1;
  let igjen = (((tid * b.fart + (b.fase ?? 0) * omkrets) % omkrets) + omkrets) % omkrets;
  for (const d of deler) {
    if (igjen <= d.l) return { x: d.p.x + ((d.q.x - d.p.x) * igjen) / (d.l || 1), y: d.p.y + ((d.q.y - d.p.y) * igjen) / (d.l || 1) };
    igjen -= d.l;
  }
  return b.punkter[0]!;
}

/** Treffer barnet noe som står stille (vegger, møbler, steiner)? `ekstra` gjør barnet litt større, for løseren. */
export function trefferFast(bane: Bane, p: Punkt, ekstra = 0) {
  const r = R + ekstra;
  if (p.x < r || p.y < r || p.x > W - r || p.y > H - r) return true;
  for (const v of bane.rektangler) {
    const nx = Math.max(v.x, Math.min(p.x, v.x + v.b));
    const ny = Math.max(v.y, Math.min(p.y, v.y + v.h));
    if (Math.hypot(p.x - nx, p.y - ny) < r) return true;
  }
  for (const c of bane.runde) if (Math.hypot(p.x - c.x, p.y - c.y) < r + c.r) return true;
  return false;
}

/** Treffer barnet noe som beveger seg, ved tidspunktet `tid`? */
export function trefferBevegelig(bane: Bane, p: Punkt, tid: number, ekstra = 0) {
  for (const b of bane.bevegelige) {
    const m = plass(b, tid);
    if (Math.hypot(p.x - m.x, p.y - m.y) < R + b.r + ekstra) return true;
  }
  return false;
}
