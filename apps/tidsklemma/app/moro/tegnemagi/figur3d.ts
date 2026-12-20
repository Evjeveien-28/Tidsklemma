/**
 * 3D-figuren: omrisset av tegningen trekkes ut til en tykk figur (som en pepperkake), med tegningen på forsiden og
 * baksiden, og kanten i fargene langs omrisset. Animasjonene er enkle bevegelser på hele figuren.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Utklipp } from "./klipp";

export type Animasjon = "hopp" | "snurr" | "vagg" | "dans" | "fly";

export type Scene = { animer: (a: Animasjon) => void; stopp: () => void };

/** Tegningen som tekstur, gjennomsiktig utenfor figuren. */
function lagTekstur(bilde: HTMLCanvasElement, u: Utklipp): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = u.bredde;
  c.height = u.hoyde;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(bilde, 0, 0);
  const px = ctx.getImageData(0, 0, u.bredde, u.hoyde);
  for (let i = 0; i < u.bredde * u.hoyde; i++) if (!u.maske[i]) px.data[i * 4 + 3] = 0;
  ctx.putImageData(px, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function lagScene(lerret: HTMLCanvasElement, bilde: HTMLCanvasElement, u: Utklipp): Scene {
  const renderer = new THREE.WebGLRenderer({ canvas: lerret, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  kamera.position.set(0, 1.2, 6);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xd9c9b0, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.6);
  sol.position.set(3, 6, 4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  scene.add(sol);

  const bakke = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ opacity: 0.18 }));
  bakke.rotation.x = -Math.PI / 2;
  bakke.position.y = -1.2;
  bakke.receiveShadow = true;
  scene.add(bakke);

  // Omrisset, skalert så figuren er ca. 2,4 høy, med y opp (bildet har y ned).
  const xs = u.deler.flat().map((p) => p[0]), ys = u.deler.flat().map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const skala = 2.4 / Math.max(maxX - minX, maxY - minY);
  const [cx, cy] = [(minX + maxX) / 2, (minY + maxY) / 2];
  const former = u.deler.map((k) => new THREE.Shape(k.map(([x, y]) => new THREE.Vector2((x - cx) * skala, -(y - cy) * skala))));
  const tykkelse = 0.22;
  // Teksturkoordinatene følger bildet, så tegningen havner riktig på forsiden. Kanten får fargen langs omrisset.
  const uv = (x: number, y: number) => new THREE.Vector2((x / skala + cx) / u.bredde, 1 - (-y / skala + cy) / u.hoyde);
  const geometri = new THREE.ExtrudeGeometry(former, {
    depth: tykkelse,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    UVGenerator: {
      generateTopUV: (_g, v, a, b, c) => [uv(v[a * 3]!, v[a * 3 + 1]!), uv(v[b * 3]!, v[b * 3 + 1]!), uv(v[c * 3]!, v[c * 3 + 1]!)],
      generateSideWallUV: (_g, v, a, b, c, d) => [a, b, c, d].map((i) => uv(v[i * 3]!, v[i * 3 + 1]!)),
    },
  });
  geometri.translate(0, 0, -tykkelse / 2);
  const tekstur = lagTekstur(bilde, u);
  const forside = new THREE.MeshStandardMaterial({ map: tekstur, alphaTest: 0.5, roughness: 0.85 });
  // Kanten: tegningens farger dratt bakover, litt mørkere så figuren får dybde.
  const kant = new THREE.MeshStandardMaterial({ map: tekstur, color: 0xcfc4b4, roughness: 0.9 });
  const figur = new THREE.Mesh(geometri, [forside, kant]);
  figur.castShadow = true;
  const holder = new THREE.Group();
  holder.add(figur);
  scene.add(holder);

  const styring = new OrbitControls(kamera, lerret);
  styring.enableDamping = true;
  styring.enablePan = false;
  styring.minDistance = 3;
  styring.maxDistance = 10;
  styring.target.set(0, 0, 0);

  const storrelse = () => {
    const { clientWidth: w, clientHeight: h } = lerret;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
  };
  storrelse();
  const observer = new ResizeObserver(storrelse);
  observer.observe(lerret);

  let animasjon: Animasjon = "hopp";
  let start = performance.now();
  let ramme = 0;
  const tikk = (na: number) => {
    const t = (na - start) / 1000;
    // Figuren spretter fram med en liten overdrivelse når den kommer, eller når animasjonen byttes.
    const inn = Math.min(1, t / 0.6);
    const pop = inn < 1 ? 1 + Math.sin(inn * Math.PI) * 0.25 - (1 - inn) * 0.9 : 1;
    holder.position.set(0, 0, 0);
    holder.rotation.set(0, 0, 0);
    figur.scale.set(pop, pop, pop);
    switch (animasjon) {
      case "hopp": {
        const fase = (t * 1.6) % 1;
        const hoyde = Math.sin(fase * Math.PI);
        holder.position.y = hoyde * 1.1;
        // Klem sammen i landingen, strekk i lufta.
        const klem = fase < 0.12 || fase > 0.88 ? 0.82 : 1 + hoyde * 0.08;
        figur.scale.set(pop * (2 - klem), pop * klem, pop);
        break;
      }
      case "snurr":
        holder.rotation.y = t * 2.4;
        holder.position.y = Math.sin(t * 2.4) * 0.15;
        break;
      case "vagg":
        holder.rotation.z = Math.sin(t * 4) * 0.28;
        holder.position.y = Math.abs(Math.sin(t * 4)) * 0.18;
        break;
      case "dans":
        holder.rotation.y = Math.sin(t * 2.2) * 0.9;
        holder.rotation.z = Math.sin(t * 4.4) * 0.22;
        holder.position.x = Math.sin(t * 2.2) * 0.6;
        holder.position.y = Math.abs(Math.sin(t * 4.4)) * 0.45;
        break;
      case "fly":
        holder.position.set(Math.sin(t * 1.2) * 0.65, 0.45 + Math.sin(t * 2.4) * 0.4, Math.cos(t * 1.2) * 0.6);
        holder.rotation.z = -Math.cos(t * 1.2) * 0.4;
        holder.rotation.y = Math.sin(t * 1.2) * 0.5;
        break;
    }
    styring.update();
    renderer.render(scene, kamera);
    ramme = requestAnimationFrame(tikk);
  };
  ramme = requestAnimationFrame(tikk);

  return {
    animer: (a) => {
      animasjon = a;
      start = performance.now();
    },
    stopp: () => {
      cancelAnimationFrame(ramme);
      observer.disconnect();
      styring.dispose();
      geometri.dispose();
      tekstur.dispose();
      forside.dispose();
      kant.dispose();
      renderer.dispose();
    },
  };
}
