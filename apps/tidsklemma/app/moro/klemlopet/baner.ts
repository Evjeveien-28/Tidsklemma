/**
 * Banene i Klemløpet, som data. Gulvet er 360 × 560 enheter, sett ovenfra. Barnet er en sirkel med radius 26 som
 * dras fra `start` til forelderen i `mal`. Hindringene er rektangler og sirkler, og noen beveger seg.
 * Hold veiene minst 60 enheter brede, så små fingre kommer gjennom.
 */

export type Punkt = { x: number; y: number };
export type Rektangel = { x: number; y: number; b: number; h: number; tegning: "hylle" | "sofa" | "klosser" | "seng" };
export type Rund = { x: number; y: number; r: number; tegning: "bord" | "plante" | "puff" };
/** Noe som beveger seg: fram og tilbake mellom to punkter, eller rundt i en sirkel. */
export type Bevegelig =
  | { type: "linje"; fra: Punkt; til: Punkt; fart: number; r: number; tegning: "robot" | "bil" }
  | { type: "sirkel"; senter: Punkt; radius: number; fart: number; r: number; tegning: "ball" };
export type Teppe = { x: number; y: number; b: number; h: number; farge: string };

export type Bane = {
  id: string;
  navn: string;
  beskrivelse: string;
  start: Punkt;
  mal: Punkt;
  stjerner: [Punkt, Punkt, Punkt];
  tepper: Teppe[];
  rektangler: Rektangel[];
  runde: Rund[];
  bevegelige: Bevegelig[];
};

export const BREDDE = 360;
export const HOYDE = 560;
export const R_BARN = 26;
export const R_FORELDER = 34;

export const baner: Bane[] = [
  {
    id: "stuegulvet",
    navn: "Stuegulvet",
    beskrivelse: "Sofa, bord og en plante i veien",
    start: { x: 60, y: 500 },
    mal: { x: 300, y: 70 },
    stjerner: [{ x: 55, y: 345 }, { x: 235, y: 235 }, { x: 190, y: 85 }],
    tepper: [{ x: 205, y: 20, b: 140, h: 100, farge: "#9fd8c9" }, { x: 30, y: 150, b: 170, h: 110, farge: "#f4b9a8" }],
    rektangler: [{ x: 110, y: 330, b: 250, h: 30, tegning: "sofa" }],
    runde: [{ x: 115, y: 200, r: 32, tegning: "bord" }, { x: 325, y: 250, r: 24, tegning: "plante" }],
    bevegelige: [],
  },
  {
    id: "robotstovsugeren",
    navn: "Robotstøvsugeren",
    beskrivelse: "Den kjører fram og tilbake. Vent til den er borte",
    start: { x: 60, y: 500 },
    mal: { x: 300, y: 64 },
    stjerner: [{ x: 300, y: 395 }, { x: 45, y: 230 }, { x: 160, y: 90 }],
    tepper: [{ x: 205, y: 15, b: 140, h: 100, farge: "#9fd8c9" }],
    rektangler: [
      { x: 0, y: 140, b: 210, h: 26, tegning: "hylle" },
      { x: 96, y: 290, b: 264, h: 28, tegning: "sofa" },
      { x: 0, y: 410, b: 90, h: 24, tegning: "klosser" },
    ],
    runde: [{ x: 288, y: 228, r: 30, tegning: "bord" }, { x: 60, y: 60, r: 26, tegning: "plante" }],
    bevegelige: [{ type: "linje", fra: { x: 190, y: 360 }, til: { x: 330, y: 360 }, fart: 70, r: 24, tegning: "robot" }],
  },
  {
    id: "lekerotet",
    navn: "Lekerotet",
    beskrivelse: "Vent til ballen og lekebilen er borte",
    start: { x: 60, y: 510 },
    mal: { x: 300, y: 58 },
    stjerner: [{ x: 305, y: 480 }, { x: 180, y: 320 }, { x: 45, y: 172 }],
    tepper: [{ x: 100, y: 240, b: 160, h: 160, farge: "#c7d4f7" }],
    rektangler: [
      { x: 0, y: 410, b: 200, h: 24, tegning: "klosser" },
      { x: 160, y: 180, b: 200, h: 24, tegning: "klosser" },
    ],
    runde: [{ x: 40, y: 330, r: 22, tegning: "puff" }],
    bevegelige: [
      { type: "sirkel", senter: { x: 180, y: 320 }, radius: 60, fart: 1.4, r: 18, tegning: "ball" },
      { type: "linje", fra: { x: 70, y: 112 }, til: { x: 250, y: 112 }, fart: 60, r: 20, tegning: "bil" },
    ],
  },
];
