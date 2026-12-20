/**
 * 3D-figuren: omrisset av hver del av tegningen blir et tynt klistremerke med hvit kant, med tegningen på
 * forsiden og baksiden. Figuren er myk: den bøyes, bølger og dirrer (punktene flyttes hver ramme), og delene kan fly
 * hver for seg. Rundt den er det konfetti, stjerner, støv, diskolys og lyder.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Ansikt, finnOyeplass, type Uttrykk } from "./ansikt";
import type { Utklipp } from "./klipp";
import { boing, pling, pop, sus } from "./lyd";

export type Animasjon = "hopp" | "gele" | "dans" | "ga" | "fly" | "puff";

export type Scene = { animer: (a: Animasjon) => void; visAnsikt: (pa: boolean) => void; stopp: () => void };

/** Ligger punktet inni omrisset? */
function inni([x, y]: [number, number], kontur: [number, number][]): boolean {
  let inne = false;
  for (let i = 0, j = kontur.length - 1; i < kontur.length; j = i++) {
    const [xi, yi] = kontur[i]!, [xj, yj] = kontur[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inne = !inne;
  }
  return inne;
}

/**
 * Hvor lyst papiret er rundt hvert punkt, så skygger og gulstikk kan tas bort: bildet deles i ruter, og i hver rute
 * er papiret omtrent de lyseste punktene (strekene er mørkere). Mellom rutene glattes det ut.
 */
function papirFarge(d: Uint8ClampedArray, w: number, h: number) {
  const rute = 24;
  const [rw, rh] = [Math.ceil(w / rute), Math.ceil(h / rute)];
  const ruter = new Float32Array(rw * rh * 3);
  for (let ry = 0; ry < rh; ry++)
    for (let rx = 0; rx < rw; rx++) {
      const lyse: number[] = [];
      for (let y = ry * rute; y < Math.min(h, (ry + 1) * rute); y += 2)
        for (let x = rx * rute; x < Math.min(w, (rx + 1) * rute); x += 2) lyse.push((y * w + x) * 4);
      lyse.sort((a, b) => d[b]! + d[b + 1]! + d[b + 2]! - (d[a]! + d[a + 1]! + d[a + 2]!));
      // Snittet av de 10 % lyseste.
      const n = Math.max(1, Math.floor(lyse.length * 0.1));
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (let i = 0; i < n; i++) sum += d[lyse[i]! + k]!;
        ruter[(ry * rw + rx) * 3 + k] = Math.max(60, sum / n);
      }
    }
  return (x: number, y: number, k: number) => {
    const fx = Math.min(rw - 1, Math.max(0, x / rute - 0.5)), fy = Math.min(rh - 1, Math.max(0, y / rute - 0.5));
    const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
    const [x1, y1] = [Math.min(rw - 1, x0 + 1), Math.min(rh - 1, y0 + 1)];
    const [ax, ay] = [fx - x0, fy - y0];
    const v = (xx: number, yy: number) => ruter[(yy * rw + xx) * 3 + k]!;
    return (v(x0, y0) * (1 - ax) + v(x1, y0) * ax) * (1 - ay) + (v(x0, y1) * (1 - ax) + v(x1, y1) * ax) * ay;
  };
}

/** Tegningen som tekstur: hvitt papir (uten skygger) inni figuren, gjennomsiktig utenfor. */
function lagTekstur(bilde: HTMLCanvasElement, u: Utklipp): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = u.bredde;
  c.height = u.hoyde;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bilde, 0, 0);
  const px = ctx.getImageData(0, 0, u.bredde, u.hoyde);
  const papir = papirFarge(px.data, u.bredde, u.hoyde);
  for (let y = 0; y < u.hoyde; y++)
    for (let x = 0; x < u.bredde; x++) {
      const i = y * u.bredde + x;
      if (!u.maske[i]) {
        px.data[i * 4 + 3] = 0;
        continue;
      }
      // Del på papirfargen, så papiret blir hvitt og strekene beholder fargen sin.
      for (let k = 0; k < 3; k++) px.data[i * 4 + k] = Math.min(255, (px.data[i * 4 + k]! / papir(x, y, k)) * 262);
    }
  ctx.putImageData(px, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const glatt = (x: number) => x * x * (3 - 2 * x);
const KONFETTI = [0xff5470, 0xffc23d, 0x43c6ac, 0x5b8cff, 0xb26bff, 0xff8a3d];

/** Enkle partikler (konfetti, stjerner, støv): små firkanter som faller, med tyngdekraft og levetid. */
class Partikler {
  readonly punkter: THREE.Points;
  private pos: Float32Array;
  private farge: Float32Array;
  private fart: Float32Array;
  private liv: Float32Array;
  private tyngde: Float32Array;
  private neste = 0;
  constructor(private antall: number, storrelse: number) {
    this.pos = new Float32Array(antall * 3).fill(999);
    this.farge = new Float32Array(antall * 3);
    this.fart = new Float32Array(antall * 3);
    this.liv = new Float32Array(antall);
    this.tyngde = new Float32Array(antall);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(this.farge, 3));
    this.punkter = new THREE.Points(g, new THREE.PointsMaterial({ size: storrelse, vertexColors: true, sizeAttenuation: true }));
    this.punkter.frustumCulled = false;
  }
  /** Slipp `n` partikler fra `fra`, med fart ut i alle retninger. */
  slipp(n: number, fra: THREE.Vector3, o: { fart: number; opp?: number; farger: number[]; liv?: number; tyngde?: number }) {
    const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const i = this.neste;
      this.neste = (this.neste + 1) % this.antall;
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(o.fart * (0.4 + Math.random()));
      this.pos.set([fra.x, fra.y, fra.z], i * 3);
      this.fart.set([v.x, v.y + (o.opp ?? 0), v.z], i * 3);
      c.setHex(o.farger[Math.floor(Math.random() * o.farger.length)]!);
      this.farge.set([c.r, c.g, c.b], i * 3);
      this.liv[i] = (o.liv ?? 2) * (0.6 + Math.random() * 0.6);
      this.tyngde[i] = o.tyngde ?? 4;
    }
  }
  oppdater(dt: number, bakke: number) {
    for (let i = 0; i < this.antall; i++) {
      if (this.liv[i]! <= 0) continue;
      this.liv[i]! -= dt;
      if (this.liv[i]! <= 0) {
        this.pos[i * 3 + 1] = 999;
        continue;
      }
      this.fart[i * 3 + 1]! -= this.tyngde[i]! * dt;
      // Litt luftmotstand, så konfettien daler.
      for (let a = 0; a < 3; a++) {
        this.fart[i * 3 + a]! *= 1 - 1.2 * dt;
        this.pos[i * 3 + a]! += this.fart[i * 3 + a]! * dt;
      }
      if (this.pos[i * 3 + 1]! < bakke) {
        this.pos[i * 3 + 1] = bakke;
        this.fart.fill(0, i * 3, i * 3 + 3);
      }
    }
    this.punkter.geometry.attributes.position!.needsUpdate = true;
    this.punkter.geometry.attributes.color!.needsUpdate = true;
  }
  dispose() {
    this.punkter.geometry.dispose();
    (this.punkter.material as THREE.Material).dispose();
  }
}

export function lagScene(lerret: HTMLCanvasElement, bilde: HTMLCanvasElement, u: Utklipp): Scene {
  const renderer = new THREE.WebGLRenderer({ canvas: lerret, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  kamera.position.set(0, 1.2, 7);

  const himmel = new THREE.HemisphereLight(0xffffff, 0xd9c9b0, 1.6);
  scene.add(himmel);
  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(3, 6, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  scene.add(sol);
  // Diskolys til dansen: farget lys som går rundt figuren.
  const disko = [0xff3d7f, 0x3dd6ff, 0xffd23d].map((farge) => {
    const l = new THREE.PointLight(farge, 0, 8, 1.2);
    scene.add(l);
    return l;
  });

  // Omrisset, skalert så figuren er ca. 2,4 stor, med y opp (bildet har y ned).
  const alle = u.deler.flat();
  const xs = alle.map((p) => p[0]), ys = alle.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const skala = 2.4 / Math.max(maxX - minX, maxY - minY);
  const [cx, cy] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const bunn = -((maxY - cy) * skala);
  const topp = (cy - minY) * skala;
  const hoyde = topp - bunn;

  const bakke = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.18 }));
  bakke.rotation.x = -Math.PI / 2;
  bakke.position.y = bunn - 0.02;
  bakke.receiveShadow = true;
  scene.add(bakke);

  const tekstur = lagTekstur(bilde, u);
  // Lyser litt av seg selv, så hvitt papir ser hvitt ut også når figuren står rett mot kameraet.
  const forside = new THREE.MeshStandardMaterial({ map: tekstur, alphaTest: 0.5, roughness: 0.85, emissive: 0xffffff, emissiveMap: tekstur, emissiveIntensity: 0.4 });
  // Tynn som et klistremerke, med hvit kant rundt.
  const kantMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const tykkelse = 0.06;
  const uv = (x: number, y: number) => new THREE.Vector2((x / skala + cx) / u.bredde, 1 - (-y / skala + cy) / u.hoyde);

  const holder = new THREE.Group();
  scene.add(holder);
  // Én mesh per del, med punktene slik de var (for bøying) og midtpunktet (for Puff, der delene flyr hver for seg).
  const deler = u.deler.map((kontur) => {
    const form = new THREE.Shape(kontur.map(([x, y]) => new THREE.Vector2((x - cx) * skala, -(y - cy) * skala)));
    const g = new THREE.ExtrudeGeometry(form, {
      depth: tykkelse,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 4,
      UVGenerator: {
        generateTopUV: (_g, v, a, b, c) => [uv(v[a * 3]!, v[a * 3 + 1]!), uv(v[b * 3]!, v[b * 3 + 1]!), uv(v[c * 3]!, v[c * 3 + 1]!)],
        generateSideWallUV: (_g, v, a, b, c, d) => [a, b, c, d].map((i) => uv(v[i * 3]!, v[i * 3 + 1]!)),
      },
    });
    g.translate(0, 0, -tykkelse / 2);
    g.computeBoundingBox();
    const midt = g.boundingBox!.getCenter(new THREE.Vector3());
    const mesh = new THREE.Mesh(g, [forside, kantMat]);
    mesh.castShadow = true;
    holder.add(mesh);
    const ut = midt.clone().setZ(0);
    if (ut.lengthSq() < 0.01) ut.set(Math.random() - 0.5, 1, 0);
    return { mesh, g, original: Float32Array.from(g.attributes.position!.array), midt, ut: ut.normalize(), spinn: (Math.random() - 0.5) * 10 };
  });

  // Øyne og munn, på delen der det er best plass. De følger med delen når den flyr i Puff.
  const plass = finnOyeplass(u);
  const ansiktPa = [(plass.x - cx) * skala, -(plass.y - cy) * skala] as const;
  const ansikt = new Ansikt(plass.r * skala, tykkelse / 2 + 0.035);
  const ansiktDel = Math.max(0, u.deler.findIndex((k) => inni([plass.x, plass.y], k)));
  deler[ansiktDel]!.mesh.add(ansikt.gruppe);

  const konfetti = new Partikler(500, 0.09);
  const stov = new Partikler(160, 0.14);
  scene.add(konfetti.punkter, stov.punkter);

  const styring = new OrbitControls(kamera, lerret);
  styring.enableDamping = true;
  styring.enablePan = false;
  styring.minDistance = 3;
  styring.target.set(0, 0.35, 0);

  // Kameraet står så langt unna at hele dansegulvet (ca. 4,4 bredt og 5,4 høyt) får plass, også på en smal telefon.
  const storrelse = () => {
    const { clientWidth: w, clientHeight: h } = lerret;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    const tan = Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2));
    const avstand = Math.max(2.7 / tan, 2.2 / (tan * kamera.aspect));
    kamera.position.sub(styring.target).setLength(avstand).add(styring.target);
    styring.maxDistance = avstand * 1.6;
  };
  storrelse();
  const observer = new ResizeObserver(storrelse);
  observer.observe(lerret);

  // Trykk på figuren: den dirrer som gelé og sier boing. Et drag (for å snu) er ikke et trykk.
  const strale = new THREE.Raycaster();
  let ned: { x: number; y: number } | null = null;
  let dirr = 0;
  const trykkNed = (e: PointerEvent) => (ned = { x: e.clientX, y: e.clientY });
  const trykkOpp = (e: PointerEvent) => {
    if (!ned || Math.hypot(e.clientX - ned.x, e.clientY - ned.y) > 8) return (ned = null);
    ned = null;
    const r = lerret.getBoundingClientRect();
    strale.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    if (strale.intersectObjects(deler.map((d) => d.mesh)).length) {
      dirr = 1;
      boing();
      konfetti.slipp(25, holder.position.clone().setY(holder.position.y + topp * 0.6), { fart: 3, opp: 2, farger: KONFETTI, liv: 1.4 });
    }
  };
  // Øynene ser etter fingeren (eller musa) en stund etter at den har vært der.
  const peker = { x: 0, y: 0, tid: -1e9 };
  const flytt = (e: PointerEvent) => {
    const r = lerret.getBoundingClientRect();
    Object.assign(peker, { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1, tid: performance.now() });
  };
  lerret.addEventListener("pointerdown", trykkNed);
  lerret.addEventListener("pointerup", trykkOpp);
  lerret.addEventListener("pointermove", flytt);

  let animasjon: Animasjon = "hopp";
  let start = performance.now();
  let forrige = start;
  let sisteHopp = -1;
  let sisteSlag = -1;
  let sistePuff = -1;
  let ramme = 0;

  /** Bøy figuren: hver del får punktene sine flyttet ut fra de opprinnelige, etter hvor høyt oppe de sitter. */
  const boy = (f: (x: number, y: number, h: number) => [number, number]) => {
    for (const d of deler) {
      const p = d.g.attributes.position!.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) {
        const x = d.original[i]!, y = d.original[i + 1]!;
        const [nx, ny] = f(x, y, (y - bunn) / hoyde);
        p[i] = nx;
        p[i + 1] = ny;
      }
      d.g.attributes.position!.needsUpdate = true;
      d.g.computeVertexNormals();
    }
  };

  const tikk = (na: number) => {
    const t = (na - start) / 1000;
    const dt = Math.min(0.05, (na - forrige) / 1000);
    forrige = na;
    // Figuren spretter fram når den kommer, eller når animasjonen byttes.
    const inn = Math.min(1, t / 0.5);
    const popp = inn < 1 ? glatt(inn) * (1 + Math.sin(inn * Math.PI) * 0.3) : 1;
    holder.position.set(0, 0, 0);
    holder.rotation.set(0, 0, 0);
    holder.scale.setScalar(popp);
    for (const d of deler) d.mesh.position.set(0, 0, 0), d.mesh.rotation.set(0, 0, 0);
    for (const l of disko) l.intensity = 0;
    himmel.intensity = 1.6;
    dirr = Math.max(0, dirr - dt * 1.2);
    let klemX = 1, klemY = 1, bolge = 0, vugg = 0;
    let uttrykk: Uttrykk = "vanlig";
    const blikk = new THREE.Vector2(Math.sin(t * 0.7) * 0.6, Math.sin(t * 0.43) * 0.35);

    switch (animasjon) {
      case "hopp": {
        // Sats (klem ned), hopp (strekk), land (klem), og salto hvert tredje hopp.
        const periode = 1.05;
        const nr = Math.floor(t / periode);
        const fase = (t % periode) / periode;
        if (fase < 0.18) {
          const k = Math.sin((fase / 0.18) * Math.PI);
          klemY = 1 - k * 0.28;
          klemX = 1 + k * 0.22;
        } else {
          const f = (fase - 0.18) / 0.82;
          holder.position.y = Math.sin(f * Math.PI) * 1.2;
          klemY = 1 + Math.sin(f * Math.PI) * 0.12;
          klemX = 1 - Math.sin(f * Math.PI) * 0.06;
          if (nr % 3 === 2) holder.rotation.x = -glatt(f) * Math.PI * 2;
          uttrykk = "glad";
          blikk.set(0, 0.8 * Math.cos(f * Math.PI));
        }
        if (nr !== sisteHopp && t > 0.3) {
          sisteHopp = nr;
          boing();
          stov.slipp(14, new THREE.Vector3(0, bunn + 0.05, 0), { fart: 1.4, opp: 0.6, farger: [0xc9b79c, 0xb3a184, 0xe0d4bf], liv: 0.7, tyngde: 1 });
        }
        break;
      }
      case "gele": {
        // Vugger og dirrer av seg selv, og kraftig når man trykker på den.
        if (Math.floor(t / 2.4) !== sisteSlag) {
          sisteSlag = Math.floor(t / 2.4);
          dirr = Math.max(dirr, 0.8);
          boing();
        }
        vugg = Math.sin(t * 2) * 0.08;
        break;
      }
      case "dans": {
        // Kroppen bølger i takt, med diskolys og konfetti på slaget.
        const slag = Math.floor(t / 0.5);
        bolge = 0.16;
        holder.position.y = Math.abs(Math.sin(t * Math.PI * 2)) * 0.35;
        holder.position.x = Math.sin(t * Math.PI) * 0.5;
        holder.rotation.y = Math.sin(t * Math.PI) * 0.6;
        klemY = 1 + Math.sin(t * Math.PI * 4) * 0.06;
        klemX = 1 - Math.sin(t * Math.PI * 4) * 0.05;
        himmel.intensity = 0.7;
        uttrykk = "lukket";
        disko.forEach((l, i) => {
          const v = t * 2 + (i * Math.PI * 2) / 3;
          l.position.set(Math.cos(v) * 2.5, 1.5 + Math.sin(t * 3 + i) * 0.5, Math.sin(v) * 2.5 + 1);
          l.intensity = 9;
        });
        if (slag !== sisteSlag) {
          sisteSlag = slag;
          if (slag % 4 === 0) {
            pling();
            konfetti.slipp(40, new THREE.Vector3(0, topp + 1.5, 0), { fart: 2.2, opp: 1, farger: KONFETTI, liv: 2.5, tyngde: 2 });
          }
        }
        break;
      }
      case "ga": {
        // Vralter fram og tilbake og snur ved kanten, med små støvskyer for hvert steg.
        const strekning = 0.9;
        const x = Math.sin(t * 0.7) * strekning;
        const retning = Math.cos(t * 0.7) >= 0 ? 1 : -1;
        holder.position.x = x;
        holder.position.y = Math.abs(Math.sin(t * 7)) * 0.16;
        holder.rotation.z = Math.sin(t * 7) * 0.16;
        holder.rotation.y = retning * 0.45;
        vugg = -retning * 0.07;
        blikk.set(retning, -0.15);
        const steg = Math.floor((t * 7) / Math.PI);
        if (steg !== sisteSlag) {
          sisteSlag = steg;
          stov.slipp(5, new THREE.Vector3(x, bunn + 0.03, 0), { fart: 0.7, opp: 0.3, farger: [0xc9b79c, 0xe0d4bf], liv: 0.5, tyngde: 0.5 });
        }
        break;
      }
      case "fly": {
        // Flyr i en åtte med en loop innimellom, og drysser stjerner etter seg.
        const v = t * 1.1;
        holder.position.set(Math.sin(v) * 0.85, 0.55 + Math.sin(v * 2) * 0.45, Math.sin(v * 2) * 0.5);
        holder.rotation.z = -Math.cos(v) * 0.5;
        holder.rotation.y = Math.cos(v) * 0.4;
        const runde = Math.floor(v / (Math.PI * 2));
        const iRunden = (v % (Math.PI * 2)) / (Math.PI * 2);
        if (runde % 2 === 1 && iRunden > 0.4 && iRunden < 0.7) holder.rotation.x = -glatt((iRunden - 0.4) / 0.3) * Math.PI * 2;
        if (runde !== sisteSlag) {
          sisteSlag = runde;
          sus();
        }
        bolge = 0.06;
        uttrykk = "glad";
        blikk.set(Math.cos(v), Math.cos(v * 2) * 0.6);
        konfetti.slipp(2, holder.position.clone().add(new THREE.Vector3(0, bunn * 0.6, -0.2)), { fart: 0.4, farger: [0xffe066, 0xffffff, 0xffc23d], liv: 1, tyngde: 0.6 });
        break;
      }
      case "puff": {
        // Rister, sprekker i biter med konfetti, og samler seg igjen.
        const periode = 3.4;
        const nr = Math.floor(t / periode);
        const f = t % periode;
        if (f < 0.6) {
          uttrykk = "overrasket";
          holder.position.x = Math.sin(f * 90) * 0.04 * (f / 0.6);
          klemX = klemY = 1 + (f / 0.6) * 0.12;
        } else {
          if (nr !== sistePuff) {
            sistePuff = nr;
            pop();
            pling();
            konfetti.slipp(120, new THREE.Vector3(0, (topp + bunn) / 2, 0), { fart: 5, opp: 2, farger: KONFETTI, liv: 2.4 });
          }
          // Ut (0,6–1,4 s), henger (1,4–2,2 s), tilbake (2,2–3,2 s).
          const ut = f < 1.4 ? glatt((f - 0.6) / 0.8) : f < 2.2 ? 1 : f < 3.2 ? 1 - glatt((f - 2.2) / 1) : 0;
          if (ut > 0.3) uttrykk = "kryss";
          // Den største delen blir igjen og hopper litt, de andre flyr ut.
          deler.forEach((d, i) => {
            if (i === 0 && deler.length > 1) {
              d.mesh.position.y = ut * 0.25;
              d.mesh.position.z = ut * 0.3;
              return;
            }
            d.mesh.position.copy(d.ut).multiplyScalar(ut * 0.9);
            d.mesh.position.y += ut * 0.3;
            d.mesh.position.z = ut * 0.9;
            // Snurr rundt eget midtpunkt.
            d.mesh.rotation.z = ut * d.spinn;
            d.mesh.position.add(d.midt.clone().sub(d.midt.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), ut * d.spinn)));
          });
          if (deler.length === 1) {
            holder.rotation.y = ut * Math.PI * 2;
            klemX = klemY = 1 - ut * 0.35;
          }
        }
        break;
      }
    }

    // Klem og strekk fra bunnen, bølge oppover kroppen, vugging og gelédirring, alt i ett.
    const dirrNa = dirr * Math.sin(t * 28);
    const boyning = (x: number, y: number, h: number): [number, number] => {
      const dx = Math.sin(h * 4 - t * 7) * bolge * h + vugg * h * hoyde + dirrNa * 0.18 * h * Math.sign(x || 1) * Math.min(1, Math.abs(x));
      const ky = klemY * (1 - dirrNa * 0.12);
      const kx = klemX * (1 + dirrNa * 0.12 * h);
      return [x * kx + dx, bunn + (y - bunn) * ky];
    };
    boy(boyning);

    // Ansiktet bøyes med, og blir overrasket når man trykker på figuren.
    if (ansikt.gruppe.visible) {
      const [ax, ay] = boyning(ansiktPa[0], ansiktPa[1], (ansiktPa[1] - bunn) / hoyde);
      ansikt.gruppe.position.set(ax, ay, 0);
      ansikt.gruppe.scale.set(klemX, klemY, 1);
      if (dirr > 0.35) uttrykk = "overrasket";
      if (na - peker.tid < 2500) {
        const her = ansikt.gruppe.getWorldPosition(new THREE.Vector3()).project(kamera);
        blikk.set((peker.x - her.x) * 3, (peker.y - her.y) * 3);
      }
      ansikt.oppdater(na / 1000, dt, uttrykk, blikk);
    }

    konfetti.oppdater(dt, bunn);
    stov.oppdater(dt, bunn);
    styring.update();
    renderer.render(scene, kamera);
    ramme = requestAnimationFrame(tikk);
  };
  ramme = requestAnimationFrame(tikk);

  return {
    animer: (a) => {
      animasjon = a;
      start = performance.now();
      sisteHopp = sisteSlag = sistePuff = -1;
      if (a === "fly") sus();
      else pop();
    },
    visAnsikt: (pa) => {
      ansikt.gruppe.visible = pa;
    },
    stopp: () => {
      cancelAnimationFrame(ramme);
      lerret.removeEventListener("pointermove", flytt);
      ansikt.dispose();
      observer.disconnect();
      lerret.removeEventListener("pointerdown", trykkNed);
      lerret.removeEventListener("pointerup", trykkOpp);
      styring.dispose();
      for (const d of deler) d.g.dispose();
      konfetti.dispose();
      stov.dispose();
      tekstur.dispose();
      forside.dispose();
      kantMat.dispose();
      renderer.dispose();
    },
  };
}
