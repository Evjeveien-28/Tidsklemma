/**
 * Bokstavdyrene: hver bokstav er et dyr som begynner på bokstaven, er formet som den og sier lyden sin.
 * Tegningene er SVG-biter i en 116 × 116-boks (viewBox -8 -10 116 116), med bokstaven som en tykk strek.
 * Foreløpig finnes dyr for bokstavene i navnene i familien: A D E H K N P R S. Nye bokstaver legges til her.
 */
const sv = (d: string, c: string, w = 16) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const oye = (x: number, y: number, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + .6}" cy="${y + .4}" r="${r * .55}" fill="#1d1a22"/><circle cx="${x + 1.3}" cy="${y - .7}" r="${r * .18}" fill="#fff"/>`;
const smil = (x: number, y: number, w = 8, c = "#3a2414") => `<path d="M${x - w / 2} ${y} q${w / 2} ${w * .45} ${w} 0" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`;
const tenner = (x1: number, y1: number, x2: number, y2: number, ts: number[]) => {
  const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, nx = uy, ny = -ux;
  return ts.map((t) => {
    const px = x1 + dx * t + nx * 7, py = y1 + dy * t + ny * 7;
    return `<path d="M${px - ux * 3} ${py - uy * 3} L${px + nx * 6} ${py + ny * 6} L${px + ux * 3} ${py + uy * 3}Z" fill="#fff"/>`;
  }).join("");
};

export type Dyr = { navn: string; ub: string; farge: string; lyd: string; svg: (c: string) => string };

/** Hvert dyr har formen til bokstaven sin, og sier lyden den lager. `ub` er med ubestemt artikkel. */
export const DYR: Record<string, Dyr> = {
  A: { navn: "Ape", ub: "en ape", farge: "#9a6a3f", lyd: "Aaa-aaa", svg: (c: string) =>
    sv("M24 90 L50 18 L76 90 M36 62 H64", c) +
    `<path d="M76 90 q14 2 12 -12 q-2 -9 -9 -4" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>` +
    `<circle cx="36" cy="16" r="6" fill="${c}"/><circle cx="64" cy="16" r="6" fill="${c}"/><circle cx="36" cy="16" r="3" fill="#ecc89c"/><circle cx="64" cy="16" r="3" fill="#ecc89c"/>` +
    `<circle cx="50" cy="18" r="14" fill="${c}"/><ellipse cx="50" cy="21" rx="10" ry="9" fill="#ecc89c"/>` + oye(45.5, 18, 3.4) + oye(54.5, 18, 3.4) + smil(50, 25, 7) },
  D: { navn: "Delfin", ub: "en delfin", farge: "#3d8fd1", lyd: "D-d-d", svg: (c: string) =>
    `<path d="M30 16 Q86 16 86 50 Q86 84 30 84 Z" fill="#cfe9fb"/>` +
    sv("M30 16 V84 M30 16 Q86 16 86 50 Q86 84 30 84", c) +
    `<path d="M48 10 Q58 -6 70 -1 Q62 5 64 12 Z" fill="${c}"/><ellipse cx="93" cy="52" rx="9" ry="5" fill="${c}"/><path d="M30 84 L12 95 L17 76 Z" fill="${c}"/>` +
    `<circle cx="10" cy="24" r="3.5" fill="#8fd0f5"/><circle cx="16" cy="13" r="2.5" fill="#8fd0f5"/>` + oye(60, 38, 5) + smil(64, 54, 12, "#1d3d5c") },
  E: { navn: "Elg", ub: "en elg", farge: "#7a5230", lyd: "Eeee", svg: (c: string) =>
    sv("M72 16 H32 V84 H72 M32 50 H64", c) +
    `<path d="M72 16 l6 -10 M72 16 l11 -2 M64 50 l6 -9 M64 50 l10 0" stroke="${c}" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M42 86 v10 M66 86 v10" stroke="${c}" stroke-width="6" stroke-linecap="round"/>` +
    `<ellipse cx="24" cy="12" rx="4" ry="8" fill="${c}" transform="rotate(-35 24 12)"/><ellipse cx="19" cy="36" rx="11" ry="8" fill="#b08458"/><circle cx="12" cy="35" r="1.8" fill="#3a2414"/>` + oye(34, 26, 4) + smil(21, 41, 6) },
  H: { navn: "Hest", ub: "en hest", farge: "#b5651d", lyd: "Hhhh", svg: (c: string) =>
    sv("M28 24 V86 M72 24 V86 M28 54 H72", c) +
    `<path d="M72 30 q18 4 12 28" fill="none" stroke="#5a2e0a" stroke-width="6" stroke-linecap="round"/>` +
    `<ellipse cx="20" cy="18" rx="15" ry="9" fill="${c}" transform="rotate(-35 20 18)"/><circle cx="9" cy="27" r="5" fill="#8a4a12"/>` +
    `<path d="M28 4 l4 -9 l4 10 z" fill="${c}"/><path d="M35 8 q8 10 0 26" fill="none" stroke="#5a2e0a" stroke-width="5" stroke-linecap="round"/>` +
    `<rect x="20" y="86" width="16" height="8" rx="2" fill="#3a2414"/><rect x="64" y="86" width="16" height="8" rx="2" fill="#3a2414"/>` + oye(22, 14, 3.6) },
  K: { navn: "Krokodille", ub: "en krokodille", farge: "#2f8f46", lyd: "K-k-k", svg: (c: string) =>
    sv("M30 12 V88 M76 14 L36 52 L76 90", c) +
    tenner(76, 14, 36, 52, [.15, .4, .62]) + tenner(36, 52, 76, 90, [.4, .62, .85]) +
    `<circle cx="22" cy="30" r="3.5" fill="#1f6b33"/><circle cx="22" cy="50" r="3.5" fill="#1f6b33"/><circle cx="22" cy="70" r="3.5" fill="#1f6b33"/>` +
    `<path d="M30 88 q-2 8 -16 6" fill="none" stroke="${c}" stroke-width="10" stroke-linecap="round"/>` +
    `<circle cx="44" cy="40" r="8" fill="${c}"/>` + oye(44, 38, 4.5) + `<circle cx="74" cy="12" r="2" fill="#15502a"/>` },
  N: { navn: "Neshorn", ub: "et neshorn", farge: "#8c8f99", lyd: "Nnnnn", svg: (c: string) =>
    sv("M24 88 V20 L76 82 V20", c) +
    `<path d="M70 12 L80 -8 L85 14 Z" fill="#efe6cf" stroke="#cbbf9f" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<ellipse cx="66" cy="16" rx="3.5" ry="7" fill="${c}" transform="rotate(-25 66 16)"/>` +
    `<path d="M24 20 q-8 -8 0 -16" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>` +
    `<rect x="16" y="86" width="16" height="7" rx="3" fill="#6b6e78"/><rect x="68" y="86" width="16" height="7" rx="3" fill="#6b6e78"/>` + oye(76, 30, 4) + smil(77, 40, 7) },
  P: { navn: "Pingvin", ub: "en pingvin", farge: "#2b2f3a", lyd: "P-p-p", svg: (c: string) =>
    `<path d="M32 14 H52 Q76 14 76 34 Q76 54 52 54 H32 Z" fill="#fff"/>` +
    sv("M32 92 V14 M32 14 H52 Q76 14 76 34 Q76 54 52 54 H32", c) +
    `<path d="M24 60 q-10 10 -6 22" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M22 96 h20" stroke="#f2a33a" stroke-width="6" stroke-linecap="round"/>` +
    `<circle cx="48" cy="30" r="3.2" fill="#1d1a22"/><circle cx="60" cy="30" r="3.2" fill="#1d1a22"/><circle cx="49" cy="29" r="1" fill="#fff"/><circle cx="61" cy="29" r="1" fill="#fff"/>` +
    `<path d="M49 36 L54 43 L59 36 Z" fill="#f2a33a"/><circle cx="44" cy="40" r="3" fill="#ffb3b3"/><circle cx="64" cy="40" r="3" fill="#ffb3b3"/>` },
  R: { navn: "Rev", ub: "en rev", farge: "#e07b2e", lyd: "Rrrrr", svg: (c: string) =>
    `<path d="M30 14 H54 Q76 14 76 34 Q76 54 54 54 H30 Z" fill="#ffe8d1"/>` +
    sv("M30 90 V14 H54 Q76 14 76 34 Q76 54 54 54 H30", c) + sv("M52 56 L74 86", c, 22) +
    `<circle cx="77" cy="90" r="9" fill="#fff"/><path d="M46 10 L52 -6 L60 10Z" fill="${c}"/><path d="M62 12 L72 -2 L74 16Z" fill="${c}"/>` +
    oye(46, 30, 3.6) + oye(58, 30, 3.6) + `<ellipse cx="66" cy="38" rx="3.2" ry="2.4" fill="#2a1a10"/>` + smil(57, 44, 8) },
  S: { navn: "Slange", ub: "en slange", farge: "#8cbf2f", lyd: "Sssss", svg: (c: string) => {
    const d = "M72 24 Q72 10 50 10 Q28 10 28 30 Q28 48 50 50 Q72 52 72 70 Q72 90 50 90 Q28 90 26 78";
    return sv(d, c) + `<path d="${d}" fill="none" stroke="#5d8a1a" stroke-width="4" stroke-dasharray="1 11" stroke-linecap="round"/>` +
      `<ellipse cx="72" cy="22" rx="11" ry="10" fill="${c}"/>` + oye(67, 18, 3.6) + oye(77, 18, 3.6) +
      `<path d="M74 31 l5 7 m0 0 l4 -1 m-4 1 l0 5" fill="none" stroke="#e2373f" stroke-width="2" stroke-linecap="round"/>`; } },
};

export const tegning = (l: string) => DYR[l]!.svg(DYR[l]!.farge);
