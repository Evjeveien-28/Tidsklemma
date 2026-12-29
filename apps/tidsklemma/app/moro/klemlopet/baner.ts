/**
 * Banene i Klemløpet, som data. Gulvet er 360 × 560 enheter, sett ovenfra. Barnet er en sirkel med radius 26 som
 * dras fra `start` til forelderen i `mal`. Hindringene er rektangler og sirkler, og noen beveger seg.
 * Hold veiene minst 64 enheter brede, så små fingre kommer gjennom. Løseren (`scripts/klemlopet-loser.mts`)
 * sjekker at hver bane og hver stjerne kan nås, også med sakte barnefingre.
 */

export type Punkt = { x: number; y: number };
export type Rektangel = {
  x: number;
  y: number;
  b: number;
  h: number;
  tegning: "hylle" | "sofa" | "klosser" | "seng" | "lava" | "elv" | "steinvegg" | "stokk";
};
export type Rund = { x: number; y: number; r: number; tegning: "bord" | "plante" | "puff" | "stein" | "bregne" | "reir" | "vulkan" | "palme" };
export type Figur = "robot" | "bil" | "ball" | "trex" | "triceratops" | "babydino" | "ptero";
/**
 * Noe som beveger seg: fram og tilbake mellom to punkter, rundt i en sirkel, eller rundt og rundt en rute.
 * `fase` flytter startpunktet: for linje og rute er det en andel av veien (0 til 1), for sirkel en vinkel.
 * Farten er enheter per sekund, men radianer per sekund for sirkel.
 */
export type Bevegelig = { r: number; tegning: Figur; fase?: number } & (
  | { type: "linje"; fra: Punkt; til: Punkt; fart: number }
  | { type: "sirkel"; senter: Punkt; radius: number; fart: number; retning?: 1 | -1 }
  | { type: "rute"; punkter: Punkt[]; fart: number }
);
export type Teppe = { x: number; y: number; b: number; h: number; farge: string };

export type Bane = {
  id: string;
  /** Stue har tregulv og tepper, dino har gress og sandflekker. */
  tema: "stue" | "dino";
  /** 1 er lett, 2 middels og 3 vanskelig. */
  niva: 1 | 2 | 3;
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

export const NIVA = { 1: "Lett", 2: "Middels", 3: "Vanskelig" } as const;

const SAND = "#e9d79a";
const MOSE = "#8fc45a";

const stua: Bane[] = [
  {
    id: "stuegulvet",
    tema: "stue",
    niva: 1,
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
    tema: "stue",
    niva: 2,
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
    tema: "stue",
    niva: 3,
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

const dinodalen: Bane[] = [
  {
    id: "dinoeggene",
    tema: "dino",
    niva: 1,
    navn: "Dinoeggene",
    beskrivelse: "Gå rundt reiret, så ikke eggene knuser",
    start: { x: 60, y: 505 },
    mal: { x: 300, y: 70 },
    stjerner: [{ x: 300, y: 480 }, { x: 180, y: 300 }, { x: 110, y: 60 }],
    tepper: [{ x: 15, y: 445, b: 120, h: 100, farge: SAND }, { x: 220, y: 20, b: 130, h: 110, farge: SAND }],
    rektangler: [],
    runde: [
      { x: 190, y: 410, r: 34, tegning: "reir" },
      { x: 90, y: 290, r: 30, tegning: "stein" },
      { x: 275, y: 300, r: 30, tegning: "bregne" },
      { x: 205, y: 185, r: 26, tegning: "stein" },
      { x: 50, y: 150, r: 26, tegning: "palme" },
    ],
    bevegelige: [],
  },
  {
    id: "bregneskogen",
    tema: "dino",
    niva: 1,
    navn: "Bregneskogen",
    beskrivelse: "En liten dinosaur rusler forbi. Vent på den",
    start: { x: 180, y: 510 },
    mal: { x: 180, y: 64 },
    stjerner: [{ x: 50, y: 345 }, { x: 310, y: 345 }, { x: 180, y: 220 }],
    tepper: [{ x: 120, y: 455, b: 120, h: 95, farge: SAND }, { x: 120, y: 15, b: 120, h: 95, farge: SAND }],
    rektangler: [],
    runde: [
      { x: 70, y: 430, r: 30, tegning: "bregne" },
      { x: 290, y: 430, r: 30, tegning: "bregne" },
      { x: 180, y: 345, r: 30, tegning: "bregne" },
      { x: 60, y: 200, r: 30, tegning: "bregne" },
      { x: 300, y: 200, r: 30, tegning: "bregne" },
      { x: 180, y: 140, r: 22, tegning: "stein" },
    ],
    bevegelige: [{ type: "linje", fra: { x: 40, y: 275 }, til: { x: 320, y: 275 }, fart: 40, r: 18, tegning: "babydino" }],
  },
  {
    id: "triceratopsene",
    tema: "dino",
    niva: 2,
    navn: "Triceratopsene",
    beskrivelse: "To triceratopser tramper fram og tilbake",
    start: { x: 60, y: 510 },
    mal: { x: 300, y: 64 },
    stjerner: [{ x: 180, y: 475 }, { x: 60, y: 325 }, { x: 95, y: 80 }],
    tepper: [{ x: 0, y: 365, b: 360, h: 70, farge: SAND }, { x: 0, y: 215, b: 360, h: 70, farge: SAND }],
    rektangler: [{ x: 0, y: 145, b: 200, h: 24, tegning: "stokk" }],
    runde: [{ x: 200, y: 325, r: 22, tegning: "stein" }, { x: 320, y: 500, r: 24, tegning: "bregne" }],
    bevegelige: [
      { type: "linje", fra: { x: 40, y: 400 }, til: { x: 320, y: 400 }, fart: 55, r: 28, tegning: "triceratops" },
      { type: "linje", fra: { x: 320, y: 250 }, til: { x: 40, y: 250 }, fart: 70, r: 28, tegning: "triceratops", fase: 0.5 },
    ],
  },
  {
    id: "elva",
    tema: "dino",
    niva: 2,
    navn: "Elva",
    beskrivelse: "Over brua mens flygeøglen sirkler",
    start: { x: 60, y: 510 },
    mal: { x: 300, y: 64 },
    stjerner: [{ x: 300, y: 495 }, { x: 190, y: 280 }, { x: 55, y: 150 }],
    tepper: [{ x: 150, y: 245, b: 80, h: 70, farge: "#b98a5a" }],
    rektangler: [
      { x: 0, y: 255, b: 150, h: 50, tegning: "elv" },
      { x: 230, y: 255, b: 130, h: 50, tegning: "elv" },
      { x: 120, y: 420, b: 240, h: 40, tegning: "elv" },
    ],
    runde: [{ x: 300, y: 170, r: 26, tegning: "palme" }, { x: 310, y: 365, r: 22, tegning: "stein" }],
    bevegelige: [{ type: "sirkel", senter: { x: 190, y: 280 }, radius: 88, fart: 1.2, r: 20, tegning: "ptero" }],
  },
  {
    id: "vulkanen",
    tema: "dino",
    niva: 3,
    navn: "Vulkanen",
    beskrivelse: "Rundt vulkanen, forbi lava og to flygeøgler",
    start: { x: 60, y: 510 },
    mal: { x: 300, y: 64 },
    stjerner: [{ x: 310, y: 490 }, { x: 40, y: 290 }, { x: 320, y: 230 }],
    tepper: [{ x: 95, y: 205, b: 170, h: 170, farge: "#c9a27a" }],
    rektangler: [
      { x: 0, y: 160, b: 110, h: 28, tegning: "lava" },
      { x: 250, y: 410, b: 110, h: 28, tegning: "lava" },
    ],
    runde: [{ x: 180, y: 290, r: 58, tegning: "vulkan" }],
    bevegelige: [
      { type: "sirkel", senter: { x: 180, y: 290 }, radius: 120, fart: 0.9, r: 20, tegning: "ptero" },
      { type: "sirkel", senter: { x: 180, y: 290 }, radius: 120, fart: 0.9, r: 20, tegning: "ptero", fase: Math.PI },
    ],
  },
  {
    id: "trexdalen",
    tema: "dino",
    niva: 3,
    navn: "T-rex-dalen",
    beskrivelse: "T-rexen går runden sin, og ungen dens passer porten",
    start: { x: 180, y: 515 },
    mal: { x: 180, y: 60 },
    stjerner: [{ x: 110, y: 295 }, { x: 250, y: 295 }, { x: 55, y: 50 }],
    tepper: [{ x: 70, y: 170, b: 220, h: 250, farge: MOSE }],
    rektangler: [
      { x: 0, y: 100, b: 130, h: 24, tegning: "steinvegg" },
      { x: 230, y: 100, b: 130, h: 24, tegning: "steinvegg" },
    ],
    runde: [{ x: 180, y: 295, r: 30, tegning: "stein" }, { x: 320, y: 505, r: 26, tegning: "reir" }],
    bevegelige: [
      { type: "rute", punkter: [{ x: 70, y: 420 }, { x: 290, y: 420 }, { x: 290, y: 170 }, { x: 70, y: 170 }], fart: 100, r: 30, tegning: "trex" },
      { type: "linje", fra: { x: 40, y: 150 }, til: { x: 320, y: 150 }, fart: 55, r: 18, tegning: "babydino", fase: 0.3 },
    ],
  },
];

export type Verden = { id: string; navn: string; baner: Bane[] };

/** Banene i verdener. Hver verden låses opp bane for bane, men alle verdener er åpne fra start. */
export const verdener: Verden[] = [
  { id: "dino", navn: "Dinodalen", baner: dinodalen },
  { id: "stua", navn: "Stua", baner: stua },
];

export const baner: Bane[] = verdener.flatMap((v) => v.baner);
