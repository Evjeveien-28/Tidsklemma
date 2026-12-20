/**
 * Øyne og munn som legges på figuren, også på kruseduller som ikke har noe ansikt fra før. Øynene blunker, ser
 * etter fingeren og skifter uttrykk etter hva figuren gjør.
 */
import * as THREE from "three";
import type { Utklipp } from "./klipp";

export type Uttrykk = "vanlig" | "glad" | "lukket" | "overrasket" | "kryss";

/**
 * Beste plass til øynene (i piksler): et sted med god plass inni figuren, helst høyt oppe. På en tynn krusedull er
 * det lite plass, så da får øynene en minstestørrelse og stikker litt utenfor streken, som vippeøyne.
 */
export function finnOyeplass(u: Utklipp): { x: number; y: number; r: number } {
  const { bredde: w, hoyde: h, maske } = u;
  // Avstand til nærmeste punkt utenfor figuren (avstandskart med to passeringer, 3-4-avstand).
  const d = new Float32Array(w * h);
  const stor = 1e9;
  for (let i = 0; i < w * h; i++) d[i] = maske[i] ? stor : 0;
  const se = (i: number, j: number, k: number) => {
    if (d[j]! + k < d[i]!) d[i] = d[j]! + k;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (!d[i]) continue;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) d[i] = 3;
      else (se(i, i - 1, 3), se(i, i - w, 3), se(i, i - w - 1, 4), se(i, i - w + 1, 4));
    }
  for (let y = h - 2; y > 0; y--)
    for (let x = w - 2; x > 0; x--) {
      const i = y * w + x;
      if (d[i]) (se(i, i + 1, 3), se(i, i + w, 3), se(i, i + w + 1, 4), se(i, i + w - 1, 4));
    }

  let [minX, maxX, minY, maxY] = [w, 0, h, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (maske[y * w + x]) [minX, maxX, minY, maxY] = [Math.min(minX, x), Math.max(maxX, x), Math.min(minY, y), Math.max(maxY, y)];
  const storrelse = Math.max(maxX - minX, maxY - minY, 1);

  // Mye plass teller mest, men høyt oppe og nær midten gir et ansikt som ser riktig ut.
  let best = { x: (minX + maxX) / 2, y: minY + (maxY - minY) * 0.35, poeng: -1, r: 0 };
  for (let y = minY; y <= maxY; y += 2)
    for (let x = minX; x <= maxX; x += 2) {
      const r = d[y * w + x]! / 3;
      if (!r) continue;
      const opp = 1 - (y - minY) / (maxY - minY || 1);
      const midt = 1 - Math.abs(x - (minX + maxX) / 2) / (maxX - minX || 1);
      const poeng = Math.min(r, storrelse * 0.25) * (0.55 + 0.45 * opp) * (0.7 + 0.3 * midt);
      if (poeng > best.poeng) best = { x, y, poeng, r };
    }
  // Rett over midten av den store plassen, så munnen også får plass under.
  const r = Math.min(Math.max(best.r * 0.38, storrelse * 0.065), storrelse * 0.13);
  return { x: best.x, y: best.y - r * 0.5, r };
}

type Side = {
  gruppe: THREE.Group;
  oyne: { hvitt: THREE.Group; pupill: THREE.Group; glad: THREE.Mesh; kryss: THREE.Group }[];
  smil: THREE.Mesh;
  o: THREE.Mesh;
};

/** Ansiktet: to øyne og en munn, både foran og bak (så det synes når figuren snur seg). */
export class Ansikt {
  readonly gruppe = new THREE.Group();
  private sider: Side[];
  private materialer: THREE.Material[];
  private geometrier: THREE.BufferGeometry[] = [];
  private blikk = new THREE.Vector2();
  private storHet = 1;
  private lukk = 0;
  private nesteBlunk = 1.5;
  private blunkStart = -1;

  constructor(private r: number, z: number) {
    const hvit = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mork = new THREE.MeshBasicMaterial({ color: 0x1d1b19 });
    this.materialer = [hvit, mork];
    const geo = <T extends THREE.BufferGeometry>(g: T) => (this.geometrier.push(g), g);
    const sirkel = geo(new THREE.CircleGeometry(1, 32));
    const ring = geo(new THREE.RingGeometry(0.86, 1.06, 32));
    const bue = geo(new THREE.TorusGeometry(0.55, 0.11, 6, 20, Math.PI));
    const strek = geo(new THREE.PlaneGeometry(1.3, 0.22));
    const oRing = geo(new THREE.RingGeometry(0.2, 0.34, 24));
    const lag = (g: THREE.BufferGeometry, m: THREE.Material, s: number, zz: number, x = 0, y = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.scale.setScalar(s);
      mesh.position.set(x, y, zz);
      return mesh;
    };

    const lagSide = (): Side => {
      const gruppe = new THREE.Group();
      const oyne = [-1, 1].map((side) => {
        const oye = new THREE.Group();
        oye.position.x = side * r * 1.08;
        const hvitt = new THREE.Group();
        hvitt.add(lag(sirkel, hvit, r, 0), lag(ring, mork, r, 0.002));
        const pupill = new THREE.Group();
        pupill.add(lag(sirkel, mork, r * 0.46, 0.004), lag(sirkel, hvit, r * 0.14, 0.006, r * 0.15, r * 0.16));
        hvitt.add(pupill);
        // Glade, lukkede øyne (^ ^) og kryssøyne (x x).
        const glad = lag(bue, mork, r, 0.004, 0, -r * 0.2);
        const kryss = new THREE.Group();
        for (const v of [1, -1]) {
          const s = lag(strek, mork, r, 0.004);
          s.rotation.z = (v * Math.PI) / 4;
          kryss.add(s);
        }
        oye.add(hvitt, glad, kryss);
        gruppe.add(oye);
        return { hvitt, pupill, glad, kryss };
      });
      const smil = lag(bue, mork, r * 0.9, 0.003, 0, -r * 1.45);
      smil.rotation.z = Math.PI;
      const o = lag(oRing, mork, r * 1.4, 0.003, 0, -r * 1.75);
      gruppe.add(smil, o);
      return { gruppe, oyne, smil, o };
    };

    const foran = lagSide();
    foran.gruppe.position.z = z;
    const bak = lagSide();
    bak.gruppe.position.z = -z;
    bak.gruppe.rotation.y = Math.PI;
    this.sider = [foran, bak];
    this.gruppe.add(foran.gruppe, bak.gruppe);
  }

  /** `blikk` er hvor øynene ser, fra -1 til 1 i hver retning (sett forfra). */
  oppdater(t: number, dt: number, uttrykk: Uttrykk, blikk: THREE.Vector2) {
    // Blunk innimellom, av og til to ganger på rad.
    if (t > this.nesteBlunk && this.blunkStart < 0) this.blunkStart = t;
    let blunk = 0;
    if (this.blunkStart >= 0) {
      const b = (t - this.blunkStart) / 0.16;
      blunk = b < 1 ? Math.sin(b * Math.PI) : 0;
      if (b >= 1) {
        this.blunkStart = -1;
        this.nesteBlunk = t + (Math.random() < 0.2 ? 0.25 : 2 + Math.random() * 3);
      }
    }
    const fart = Math.min(1, dt * 12);
    this.blikk.lerp(blikk.clone().clampLength(0, 1), fart);
    this.storHet += ((uttrykk === "overrasket" ? 1.25 : 1) - this.storHet) * fart;
    this.lukk += ((uttrykk === "lukket" ? 1 : 0) - this.lukk) * fart;
    const apen = uttrykk === "lukket" || uttrykk === "kryss" ? 0 : Math.max(0.06, 1 - blunk);

    for (const side of this.sider) {
      const speil = side === this.sider[1] ? -1 : 1;
      for (const oye of side.oyne) {
        oye.hvitt.visible = apen > 0;
        oye.hvitt.scale.set(this.storHet, this.storHet * apen, 1);
        oye.pupill.position.set(this.blikk.x * speil * this.r * 0.42, this.blikk.y * this.r * 0.38, 0);
        oye.pupill.scale.setScalar(uttrykk === "overrasket" ? 0.7 : 1);
        oye.glad.visible = uttrykk === "lukket";
        oye.kryss.visible = uttrykk === "kryss";
      }
      const munnO = uttrykk === "overrasket" || uttrykk === "kryss";
      side.o.visible = munnO;
      side.smil.visible = !munnO;
      side.smil.scale.set(this.r * (uttrykk === "glad" || uttrykk === "lukket" ? 1.15 : 0.8), this.r * (uttrykk === "glad" || uttrykk === "lukket" ? 1.25 : 0.7), 1);
    }
  }

  dispose() {
    for (const g of this.geometrier) g.dispose();
    for (const m of this.materialer) m.dispose();
  }
}
