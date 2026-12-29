/**
 * Dinoritt: en person rir på en dinosaur som løper av seg selv mot resten av familien. Trykk for å hoppe over
 * hindringene, og trykk en gang til i lufta for et prompehopp. Treffer man noe, sier det «Oi!», dinosauren snubler
 * og blir litt treg, og hindringen knuses. Man kan ikke tape.
 *
 * Verden måles i enheter: høyden er minst 300 og bredden minst 340, så det er omtrent like langt å se framover på
 * alle skjermer. På høye skjermer går jorda dypere, så banen ikke havner helt nederst. Avstander langs banen er «verden-x», og dinosauren står fast på skjermen.
 */
import { lyder } from "../lyd";

export type Art = "rex" | "trixi" | "lulu";
export type NivaId = "lett" | "middels" | "vanskelig";
export type Figur = { navn: string; farge: string; bilde: HTMLImageElement | null };
export type Resultat = { stjerner: number; dunk: number };
export type Ritt = { stopp: () => void; hopp: () => void };

export const ARTER: Record<Art, { navn: string; beskrivelse: string; kropp: string; mork: string; lys: string }> = {
  rex: { navn: "Rex", beskrivelse: "Grønn tyrannosaurus", kropp: "#5fae4a", mork: "#3d7d2e", lys: "#c8e6a8" },
  trixi: { navn: "Trixi", beskrivelse: "Lilla triceratops", kropp: "#8e6ad8", mork: "#6446a8", lys: "#d9ccf5" },
  lulu: { navn: "Lulu", beskrivelse: "Blå langhals", kropp: "#4a90d9", mork: "#2f68a8", lys: "#c6e0f7" },
};

type Type = "stein" | "busk" | "lava" | "stokk" | "vulkan";
const MAL: Record<Type, { b: number; h: number }> = {
  stein: { b: 38, h: 30 },
  busk: { b: 44, h: 38 },
  lava: { b: 66, h: 8 },
  stokk: { b: 76, h: 26 },
  vulkan: { b: 56, h: 50 },
};

export const NIVAER: Record<NivaId, { navn: string; beskrivelse: string; fart: number; lengde: number; avstand: [number, number]; typer: Type[] }> = {
  lett: { navn: "Lett", beskrivelse: "Rolig tur, små hindringer", fart: 150, lengde: 2800, avstand: [330, 480], typer: ["stein", "busk", "lava"] },
  middels: { navn: "Middels", beskrivelse: "Litt fortere, flere hindringer", fart: 190, lengde: 4200, avstand: [280, 430], typer: ["stein", "busk", "lava", "stokk"] },
  vanskelig: { navn: "Vanskelig", beskrivelse: "Fort, med vulkaner", fart: 235, lengde: 5600, avstand: [260, 400], typer: ["stein", "busk", "lava", "stokk", "vulkan"] },
};

// Et vanlig hopp varer i rundt ett sekund og når over alle hindringene. Prompehoppet er bare ekstra moro.
const TYNGDE = 880;
const HOPP = 440;
const DINO_B = 22; // halv bredde av det som kan treffe noe
const DINO_H = 50;
const FAMILIE = 170; // så langt etter mållinja står familien
const STOPP = FAMILIE - 100; // her stopper dinosauren, foran familien

type Hindring = { x: number; type: Type; b: number; h: number; knust: number };
type Stjerne = { x: number; y: number; tatt: boolean };
type Partikkel = { x: number; y: number; vx: number; vy: number; liv: number; farge: string; hjerte?: boolean };
type Sky = { x: number; y: number; liv: number; tekst: boolean };

function lagBane(niva: NivaId) {
  const n = NIVAER[niva];
  const hindringer: Hindring[] = [];
  const stjerner: Stjerne[] = [];
  let x = 520;
  while (x < n.lengde - 260) {
    const type = n.typer[Math.floor(Math.random() * n.typer.length)]!;
    const { b, h } = MAL[type];
    hindringer.push({ x, type, b, h, knust: -1 });
    if (Math.random() < 0.55) stjerner.push({ x: x + b / 2, y: h + 70, tatt: false });
    const gap = n.avstand[0] + Math.random() * (n.avstand[1] - n.avstand[0]);
    if (Math.random() < 0.4) for (let k = 0; k < 3; k++) stjerner.push({ x: x + b + gap * 0.35 + k * 30, y: 26, tatt: false });
    x += b + gap;
  }
  return { hindringer, stjerner };
}

/** Tegn en dinosaur sett fra siden, med føttene på (x, y). Gir tilbake hvor rytteren sitter. */
export function tegnDino(ctx: CanvasRenderingContext2D, art: Art, x: number, y: number, fase: number, glad = false) {
  const a = ARTER[art];
  const sving = Math.sin(fase) * 7;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const ben = (bx: number, topp: number, s: number, tykk: number) => {
    ctx.strokeStyle = a.mork;
    ctx.lineWidth = tykk;
    ctx.beginPath();
    ctx.moveTo(bx, topp);
    ctx.lineTo(bx + s, -tykk / 2);
    ctx.stroke();
  };
  const oye = (ox: number, oy: number, r: number) => {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    if (glad) {
      ctx.strokeStyle = "#1d1a22";
      ctx.lineWidth = 2;
      ctx.arc(ox, oy + 1, r * 0.8, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      return;
    }
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d1a22";
    ctx.beginPath();
    ctx.arc(ox + r * 0.3, oy, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  };
  const ellipse = (cx: number, cy: number, rx: number, ry: number, farge: string, v = 0) => {
    ctx.fillStyle = farge;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, v, 0, Math.PI * 2);
    ctx.fill();
  };
  const hale = (fra: [number, number], spiss: [number, number], til: [number, number]) => {
    ctx.fillStyle = a.kropp;
    ctx.beginPath();
    ctx.moveTo(...fra);
    ctx.quadraticCurveTo(spiss[0] + 10, spiss[1] - 6 + sving * 0.4, ...spiss);
    ctx.quadraticCurveTo(spiss[0] + 14, spiss[1] + 4, ...til);
    ctx.fill();
  };
  let sete: [number, number];
  if (art === "rex") {
    ben(-8, -28, -sving, 10);
    hale([-18, -46], [-66, -34], [-18, -26]);
    ellipse(0, -38, 30, 20, a.kropp);
    ellipse(4, -32, 18, 11, a.lys);
    ctx.fillStyle = a.mork;
    for (const sx of [-16, -4, 8]) {
      ctx.beginPath();
      ctx.moveTo(sx - 5, -55);
      ctx.lineTo(sx, -64);
      ctx.lineTo(sx + 5, -55);
      ctx.fill();
    }
    ben(8, -28, sving, 10);
    ctx.fillStyle = a.kropp;
    ctx.beginPath();
    ctx.roundRect(14, -78, 46, 28, 12);
    ctx.fill();
    ctx.fillStyle = a.mork;
    ctx.beginPath();
    ctx.roundRect(22, -56, 36, 10, 5);
    ctx.fill();
    ctx.fillStyle = "#fff";
    for (const tx of [34, 42, 50]) {
      ctx.beginPath();
      ctx.moveTo(tx, -56);
      ctx.lineTo(tx + 3, -51);
      ctx.lineTo(tx + 6, -56);
      ctx.fill();
    }
    oye(40, -68, 5);
    ctx.strokeStyle = a.mork;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(24, -38);
    ctx.lineTo(32, -31 + sving * 0.3);
    ctx.stroke();
    sete = [-8, -56];
  } else if (art === "trixi") {
    ben(-24, -20, -sving * 0.7, 9);
    ben(14, -20, sving * 0.7, 9);
    hale([-30, -36], [-62, -24], [-30, -22]);
    ellipse(0, -30, 36, 20, a.kropp);
    ellipse(2, -24, 22, 10, a.lys);
    ben(-12, -20, sving * 0.7, 9);
    ben(26, -20, -sving * 0.7, 9);
    ellipse(32, -44, 20, 22, a.mork, -0.3);
    ctx.fillStyle = "#f3ead2";
    for (const [hx, hy, sx, sy] of [[40, -50, 64, -62], [46, -44, 70, -50]] as const) {
      ctx.beginPath();
      ctx.moveTo(hx, hy - 4);
      ctx.lineTo(sx, sy);
      ctx.lineTo(hx + 2, hy + 4);
      ctx.fill();
    }
    ellipse(44, -32, 16, 13, a.kropp);
    ctx.fillStyle = "#f3ead2";
    ctx.beginPath();
    ctx.moveTo(56, -34);
    ctx.lineTo(66, -38);
    ctx.lineTo(58, -28);
    ctx.fill();
    oye(46, -36, 4.5);
    sete = [-8, -50];
  } else {
    ben(-22, -24, -sving * 0.7, 10);
    ben(16, -24, sving * 0.7, 10);
    hale([-28, -40], [-78, -22], [-28, -26]);
    ctx.strokeStyle = a.kropp;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(18, -42);
    ctx.quadraticCurveTo(40, -60, 42 + sving * 0.2, -92);
    ctx.stroke();
    ellipse(0, -36, 34, 20, a.kropp);
    ellipse(2, -30, 20, 10, a.lys);
    ctx.fillStyle = a.mork;
    for (const [px, py] of [[-14, -44], [0, -48], [12, -42]] as const) {
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ben(-10, -24, sving * 0.7, 10);
    ben(28, -24, -sving * 0.7, 10);
    ellipse(52 + sving * 0.2, -96, 15, 10, a.kropp);
    oye(56 + sving * 0.2, -99, 4);
    ctx.strokeStyle = a.mork;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(60 + sving * 0.2, -94, 4, 0.2, Math.PI * 0.8);
    ctx.stroke();
    sete = [-8, -54];
  }
  ctx.restore();
  return { x: x + sete[0], y: y + sete[1] };
}

export function lagRitt(
  lerret: HTMLCanvasElement,
  valg: { art: Art; niva: NivaId; rytter: Figur; familie: Figur[] },
  hendelser: { endret: (r: Resultat) => void; ferdig: (r: Resultat) => void },
): Ritt {
  const ctx = lerret.getContext("2d")!;
  const niva = NIVAER[valg.niva];
  const { hindringer, stjerner } = lagBane(valg.niva);
  const malX = niva.lengde;
  let W = 420;
  let H = 300;
  let skala = 1;
  let bakke = H - 70;
  let dinoX = 110;

  let tid = 0;
  let siste = performance.now();
  let ramme = 0;
  let nedtelling = 2.4;
  let avstand = 0;
  let y = 0;
  let vy = 0;
  let ekstraHopp = true;
  let sidenDunk = 9;
  let fase = 0;
  let vunnet = false;
  let ferdigTid = 0;
  let nestePrompe = 4 + Math.random() * 4;
  const res: Resultat = { stjerner: 0, dunk: 0 };
  const partikler: Partikkel[] = [];
  const skyer: Sky[] = [];
  const pynt = Array.from({ length: 24 }, (_, i) => ({ x: i * 140 + Math.random() * 80, s: 0.7 + Math.random() * 0.6, type: Math.floor(Math.random() * 3) }));

  const storrelse = () => {
    const r = lerret.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    lerret.width = Math.max(1, Math.round(r.width * dpr));
    lerret.height = Math.max(1, Math.round(r.height * dpr));
    skala = Math.min(r.width / 340, r.height / 300) || 1;
    W = r.width / skala;
    H = r.height / skala;
    bakke = H - 70 - Math.max(0, H - 300) * 0.4;
    dinoX = Math.max(84, W * 0.22);
    ctx.setTransform(skala * dpr, 0, 0, skala * dpr, 0, 0);
  };
  const observer = new ResizeObserver(storrelse);
  observer.observe(lerret);
  storrelse();

  const sprut = (x: number, yy: number, farger: string[], n: number, hjerte = false) => {
    for (let i = 0; i < n; i++) {
      const v = Math.random() * Math.PI * 2;
      const f = 60 + Math.random() * 170;
      partikler.push({ x, y: yy, vx: Math.cos(v) * f, vy: Math.sin(v) * f - 80, liv: 1 + Math.random() * 0.6, farge: farger[i % farger.length]!, hjerte });
    }
  };
  const prompesky = (tekst: boolean) => skyer.push({ x: avstand - 30, y: y + 26, liv: 1.4, tekst });

  const hopp = () => {
    if (nedtelling > 0 || vunnet) return;
    if (y <= 0.01) {
      vy = HOPP;
      y = 0.02;
      lyder.hopp();
      sprut(dinoX - 10, bakke, ["#c9a46a", "#e3c48f"], 6);
    } else if (ekstraHopp) {
      // Prompehopp: et hopp til i lufta, med en grønn sky og en liten lyd.
      ekstraHopp = false;
      vy = Math.max(vy, 0) + HOPP * 0.8;
      prompesky(true);
      lyder.prompe(0.55);
    }
  };
  const tast = (e: KeyboardEvent) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
      e.preventDefault();
      hopp();
    }
  };
  const trykk = (e: PointerEvent) => {
    e.preventDefault();
    hopp();
  };
  lerret.addEventListener("pointerdown", trykk);
  window.addEventListener("keydown", tast);

  const oppdater = (dt: number) => {
    tid += dt;
    if (nedtelling > 0) {
      const for_ = Math.ceil(nedtelling / 0.8);
      nedtelling -= dt;
      const na = Math.ceil(nedtelling / 0.8);
      if (na !== for_) lyder.grep();
      if (nedtelling <= 0) lyder.stjerne();
      return;
    }
    sidenDunk += dt;
    const mot = vunnet ? 0 : 0.4 + 0.6 * Math.min(1, sidenDunk / 1.1);
    let fart = niva.fart * mot;
    // Inn mot familien bremser dinosauren og stopper rett foran dem.
    const igjen = malX + STOPP + 4 - avstand;
    if (!vunnet && igjen < 120) fart *= Math.max(0.25, igjen / 120);
    avstand += fart * dt;
    fase += (fart / 18) * dt;
    if (y > 0 || vy > 0) {
      vy -= TYNGDE * dt;
      y += vy * dt;
      if (y <= 0) {
        y = 0;
        vy = 0;
        ekstraHopp = true;
      }
    }
    if (!vunnet) {
      for (const h of hindringer) {
        if (h.knust >= 0 || h.x + h.b - 6 < avstand - DINO_B || h.x + 6 > avstand + DINO_B) continue;
        if (y > h.h - 4) continue;
        h.knust = 0;
        res.dunk++;
        sidenDunk = 0;
        lyder.oi();
        sprut(dinoX + 20, bakke - h.h / 2, h.type === "lava" ? ["#ff7a2e", "#ffc23d"] : ["#9c8b7a", "#6b8f3a", "#c2b39e"], 12);
        hendelser.endret({ ...res });
      }
      for (const st of stjerner) {
        if (st.tatt || Math.abs(st.x - avstand) > 30 || Math.abs(st.y - (y + 30)) > 34) continue;
        st.tatt = true;
        res.stjerner++;
        lyder.stjerne();
        sprut(dinoX, bakke - st.y, ["#ffd64a", "#fff"], 10);
        hendelser.endret({ ...res });
      }
      if (avstand >= malX + STOPP) {
        vunnet = true;
        ferdigTid = tid;
        lyder.klem();
        sprut(dinoX + 80, bakke - 60, ["#ff5a4e", "#ff8a80", "#ffd64a"], 40, true);
        setTimeout(() => hendelser.ferdig({ ...res }), 1500);
      }
      if (tid > nestePrompe) {
        nestePrompe = tid + 7 + Math.random() * 7;
        prompesky(false);
        lyder.prompe(0.3);
      }
    }
    for (const h of hindringer) if (h.knust >= 0) h.knust += dt;
    for (const p of partikler) {
      p.vy += 300 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.liv -= dt;
    }
    for (let i = partikler.length - 1; i >= 0; i--) if (partikler[i]!.liv <= 0) partikler.splice(i, 1);
    for (const s of skyer) s.liv -= dt;
    for (let i = skyer.length - 1; i >= 0; i--) if (skyer[i]!.liv <= 0) skyer.splice(i, 1);
  };

  const sx = (wx: number) => wx - avstand + dinoX;

  const ansikt = (x: number, yy: number, r: number, f: Figur, kant: string) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, yy, r, 0, Math.PI * 2);
    ctx.clip();
    if (f.bilde?.complete && f.bilde.naturalWidth) ctx.drawImage(f.bilde, x - r, yy - r, r * 2, r * 2);
    else {
      ctx.fillStyle = f.farge;
      ctx.fillRect(x - r, yy - r, r * 2, r * 2);
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.round(r * 1.05)}px Nunito, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(f.navn.trim().charAt(0).toUpperCase(), x, yy + 1);
    }
    ctx.restore();
    ctx.strokeStyle = kant;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, yy, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  /** En person med kropp, armer og ansiktet som hode. Rytteren holder seg fast, familien vinker. */
  const person = (x: number, fot: number, f: Figur, hopp: number, r = 17, armer: "holde" | "vinke" = "vinke", takt = 0) => {
    const topp = fot - 30 - hopp;
    ctx.strokeStyle = f.farge;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    const hender: [number, number, number, number][] =
      armer === "holde"
        ? [[x + 6, topp + 8, x + 24, topp + 22], [x - 6, topp + 8, x + 18, topp + 24]]
        : [
            [x - 9, topp + 7, x - 22, topp - 10 + Math.sin(tid * 8 + takt) * 6],
            [x + 9, topp + 7, x + 22, topp - 10 - Math.sin(tid * 8 + takt) * 6],
          ];
    for (const [ax, ay, hx, hy] of hender) {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + hx) / 2 + (armer === "holde" ? 2 : 0), (ay + hy) / 2 + 4, hx, hy);
      ctx.stroke();
      ctx.fillStyle = "#f2c9a0";
      ctx.beginPath();
      ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = f.farge;
    ctx.beginPath();
    ctx.roundRect(x - 11, fot - 30 - hopp, 22, 30, 9);
    ctx.fill();
    ansikt(x, fot - 30 - r + 4 - hopp, r, f, "#fff");
  };

  const tegnHindring = (h: Hindring) => {
    const x = sx(h.x);
    if (x < -100 || x > W + 100) return;
    const forsvinn = h.knust >= 0 ? Math.max(0, 1 - h.knust * 2) : 1;
    if (forsvinn <= 0) return;
    ctx.save();
    ctx.globalAlpha = forsvinn;
    const { b, h: hh } = h;
    if (h.type === "stein") {
      ctx.fillStyle = "#9c948a";
      ctx.beginPath();
      ctx.ellipse(x + b / 2, bakke - hh / 2 + 2, b / 2, hh / 2 + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#bdb6ac";
      ctx.beginPath();
      ctx.ellipse(x + b / 2 - 6, bakke - hh * 0.7, 7, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === "busk") {
      ctx.fillStyle = "#3f8f3a";
      for (const [ox, oy, r] of [[0.25, 0.45, 0.32], [0.75, 0.45, 0.32], [0.5, 0.7, 0.36]] as const) {
        ctx.beginPath();
        ctx.arc(x + b * ox, bakke - hh * oy, b * r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#e5484d";
      for (const [ox, oy] of [[0.3, 0.6], [0.65, 0.75], [0.55, 0.35]] as const) {
        ctx.beginPath();
        ctx.arc(x + b * ox, bakke - hh * oy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.type === "lava") {
      ctx.fillStyle = "#7a3b1f";
      ctx.beginPath();
      ctx.ellipse(x + b / 2, bakke + 2, b / 2 + 4, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `hsl(${22 + Math.sin(tid * 6) * 8}, 100%, 55%)`;
      ctx.beginPath();
      ctx.ellipse(x + b / 2, bakke + 1, b / 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffd23d";
      ctx.beginPath();
      ctx.arc(x + b / 2 + Math.sin(tid * 3) * b * 0.3, bakke - 2 - Math.abs(Math.sin(tid * 4)) * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.type === "stokk") {
      ctx.fillStyle = "#8a5a32";
      ctx.beginPath();
      ctx.roundRect(x, bakke - hh, b, hh, hh / 2);
      ctx.fill();
      ctx.fillStyle = "#d9a86c";
      ctx.beginPath();
      ctx.ellipse(x + b - hh / 2, bakke - hh / 2, hh / 2 - 2, hh / 2 - 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a5a32";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + b - hh / 2, bakke - hh / 2, hh / 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#6e5847";
      ctx.beginPath();
      ctx.moveTo(x - 4, bakke);
      ctx.lineTo(x + b * 0.36, bakke - hh);
      ctx.lineTo(x + b * 0.64, bakke - hh);
      ctx.lineTo(x + b + 4, bakke);
      ctx.fill();
      ctx.fillStyle = "#ff7a2e";
      ctx.beginPath();
      ctx.moveTo(x + b * 0.36, bakke - hh);
      ctx.lineTo(x + b * 0.64, bakke - hh);
      ctx.lineTo(x + b * 0.58, bakke - hh + 14);
      ctx.lineTo(x + b * 0.44, bakke - hh + 10);
      ctx.fill();
      for (let k = 0; k < 3; k++) {
        const f = (tid * 0.6 + k / 3) % 1;
        ctx.fillStyle = `rgba(120, 110, 105, ${0.45 * (1 - f)})`;
        ctx.beginPath();
        ctx.arc(x + b / 2 + Math.sin(f * 5 + k) * 6, bakke - hh - 8 - f * 46, 6 + f * 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  const stjerne = (x: number, yy: number, r: number) => {
    ctx.fillStyle = "#ffc400";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const v = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(v) * rr, yy + Math.sin(v) * rr);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  const tegn = () => {
    const himmel = ctx.createLinearGradient(0, 0, 0, bakke);
    himmel.addColorStop(0, "#8fd0f5");
    himmel.addColorStop(1, "#e6f5d8");
    ctx.fillStyle = himmel;
    ctx.fillRect(0, 0, W, H);
    // Sola og skyene
    ctx.fillStyle = "#ffe27a";
    ctx.beginPath();
    ctx.arc(W - 60, 70, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 4; i++) {
      const x = ((i * 190 - avstand * 0.08) % (W + 200) + W + 200) % (W + 200) - 100;
      const yy = 50 + (i % 2) * 40;
      for (const [ox, r] of [[0, 16], [18, 22], [40, 15]] as const) {
        ctx.beginPath();
        ctx.arc(x + ox, yy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Fjerne vulkaner og fjell
    const fjell = (fart: number, farge: string, hoyde: number, bredde: number, vulkan: boolean) => {
      ctx.fillStyle = farge;
      const fra = Math.floor((avstand * fart - 200) / bredde);
      for (let i = fra; i < fra + W / bredde + 3; i++) {
        const x = i * bredde - avstand * fart;
        const hh = hoyde * (0.7 + ((i * 37) % 10) / 25);
        ctx.beginPath();
        ctx.moveTo(x - bredde * 0.6, bakke);
        ctx.lineTo(x - bredde * 0.08, bakke - hh);
        ctx.lineTo(x + bredde * 0.08, bakke - hh);
        ctx.lineTo(x + bredde * 0.6, bakke);
        ctx.fill();
        if (vulkan && i % 3 === 0) {
          ctx.fillStyle = "#ff8a3d";
          ctx.fillRect(x - bredde * 0.08, bakke - hh, bredde * 0.16, 5);
          ctx.fillStyle = "rgba(150,140,135,0.35)";
          ctx.beginPath();
          ctx.arc(x, bakke - hh - 16 - Math.sin(tid + i) * 3, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = farge;
        }
      }
    };
    fjell(0.15, "#b9c9a6", 120, 220, true);
    fjell(0.3, "#9cbb7c", 70, 160, false);
    // Bregner og palmer bak banen
    for (const p of pynt) {
      const x = ((p.x - avstand * 0.6) % 3360 + 3360) % 3360 - 100;
      if (x > W + 60) continue;
      ctx.save();
      ctx.translate(x, bakke + 4);
      ctx.scale(p.s, p.s);
      if (p.type === 0) {
        ctx.strokeStyle = "#7a5a3a";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(6, -40, 2, -78);
        ctx.stroke();
        ctx.fillStyle = "#4f9a3a";
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.translate(2, -78);
          ctx.rotate(-2.6 + k * 0.6);
          ctx.beginPath();
          ctx.ellipse(22, 0, 24, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = p.type === 1 ? "#5a9e44" : "#6cae52";
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.rotate(-1.2 + k * 0.6);
          ctx.beginPath();
          ctx.ellipse(0, -18, 5, 20, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }
    // Bakken
    ctx.fillStyle = "#8cc65a";
    ctx.fillRect(0, bakke, W, H - bakke);
    ctx.fillStyle = "#d8b47a";
    ctx.fillRect(0, bakke + 8, W, H - bakke);
    // Fossiler og steiner i jorda, når det er plass til dem.
    if (H - bakke > 120) {
      const dybde = H - bakke;
      const fra = Math.floor((avstand - 200) / 260);
      for (let i = fra; i < fra + W / 260 + 3; i++) {
        const x = i * 260 - avstand + 60;
        const yy = bakke + 50 + ((i * 53) % 7) / 7 * (dybde - 90);
        ctx.strokeStyle = "#f3e6cc";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(x - 26, yy);
          ctx.quadraticCurveTo(x, yy - 14, x + 26, yy);
          ctx.stroke();
          for (let k = -2; k <= 2; k++) {
            ctx.beginPath();
            ctx.moveTo(x + k * 9, yy - 6);
            ctx.lineTo(x + k * 9, yy + 8);
            ctx.stroke();
          }
          ctx.fillStyle = "#f3e6cc";
          ctx.beginPath();
          ctx.ellipse(x + 34, yy - 2, 10, 7, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#b8905a";
          ctx.beginPath();
          ctx.ellipse(x, yy, 16, 10, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#a07a48";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, yy, 6, 0, Math.PI * 1.6);
          ctx.stroke();
        }
      }
    }
    ctx.fillStyle = "#c49c62";
    for (let i = -1; i < W / 40 + 2; i++) {
      const x = i * 40 - (avstand % 40);
      ctx.beginPath();
      ctx.arc(x, bakke + 26 + (i % 2) * 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mållinja og familien
    const mx = sx(malX);
    if (mx < W + 300) {
      ctx.fillStyle = "#6b4a2f";
      ctx.fillRect(mx - 4, bakke - 110, 6, 110);
      ctx.fillRect(mx + 66, bakke - 110, 6, 110);
      for (let k = 0; k < 8; k++) {
        ctx.fillStyle = k % 2 ? "#fff" : "#e8364f";
        ctx.fillRect(mx + 2 + k * 8, bakke - 110, 8, 22);
      }
      ctx.fillStyle = "#3a2a1a";
      ctx.font = "800 13px Nunito, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText("MÅL", mx + 34, bakke - 94);
      valg.familie.forEach((f, i) => {
        const fx = sx(malX + FAMILIE + i * 60);
        const hopp = vunnet ? Math.abs(Math.sin(tid * 7 + i)) * 12 : Math.abs(Math.sin(tid * 3 + i)) * 4;
        person(fx, bakke, f, hopp, 17, "vinke", i * 1.7);
        ctx.fillStyle = "#3a2a1a";
        ctx.font = "700 11px Nunito, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(f.navn, fx, bakke + 22);
      });
      ctx.textAlign = "start";
    }
    for (const h of hindringer) tegnHindring(h);
    for (const st of stjerner) {
      if (st.tatt) continue;
      const x = sx(st.x);
      if (x < -20 || x > W + 20) continue;
      stjerne(x, bakke - st.y + Math.sin(tid * 4 + st.x) * 3, 11);
    }
    // Dinosauren og rytteren. Den blinker litt etter et dunk.
    const blink = sidenDunk < 1.1 && Math.floor(sidenDunk * 10) % 2 === 0;
    const dy = bakke - y;
    ctx.fillStyle = "rgba(61,42,26,0.18)";
    ctx.beginPath();
    ctx.ellipse(dinoX, bakke + 3, 34 - Math.min(20, y / 6), 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    const lop = y > 0 ? 0.6 : fase;
    const sete = tegnDino(ctx, valg.art, dinoX, dy - (y > 0 ? 0 : Math.abs(Math.sin(fase)) * 2), lop, vunnet);
    const vugg = y > 0 ? 0 : Math.abs(Math.sin(fase)) * 2;
    person(sete.x, sete.y + 8, valg.rytter, vugg + (vunnet ? Math.abs(Math.sin(tid * 7)) * 8 : 0), 18, vunnet ? "vinke" : "holde");
    ctx.restore();
    for (const s of skyer) {
      const f = 1 - s.liv / 1.4;
      const x = sx(s.x) - f * 24;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.9 * (1 - f * f));
      for (const [ox, oy, r, farge] of [[0, 0, 12, "#7fb84a"], [-12, -8, 10, "#93c75e"], [8, -12, 9, "#a6d374"], [-4, 9, 8, "#8cc055"]] as const) {
        ctx.fillStyle = farge;
        ctx.beginPath();
        ctx.arc(x + ox * (1 + f), bakke - s.y + oy - f * 8, r * (0.7 + f * 1.2), 0, Math.PI * 2);
        ctx.fill();
      }
      if (s.tekst && f < 0.65) {
        ctx.font = "800 15px Nunito, system-ui, sans-serif";
        ctx.fillStyle = "#3f6a1f";
        ctx.fillText("prrt!", x - 30, bakke - s.y - 22 - f * 12);
      }
      ctx.restore();
    }
    for (const p of partikler) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.liv));
      ctx.fillStyle = p.farge;
      if (p.hjerte) {
        ctx.font = "18px system-ui";
        ctx.fillText("♥", p.x, p.y);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Hvor langt det er igjen: en sti øverst med rytteren på vei mot familien.
    const fra = 24, til = W - 24 - valg.familie.length * 8;
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.roundRect(fra, 14, til - fra, 8, 4);
    ctx.fill();
    const andel = Math.min(1, avstand / (malX + STOPP));
    ctx.fillStyle = "#ffc83d";
    ctx.beginPath();
    ctx.roundRect(fra, 14, (til - fra) * andel, 8, 4);
    ctx.fill();
    valg.familie.slice(0, 4).forEach((f, i) => ansikt(til + 6 + i * 9, 18, 9, f, "#fff"));
    ansikt(fra + (til - fra) * andel, 18, 11, valg.rytter, "#ffc83d");
    if (nedtelling > 0) {
      const n = Math.ceil(nedtelling / 0.8);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#3a2a1a";
      ctx.lineWidth = 6;
      ctx.font = "800 64px Nunito, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText(String(n), W / 2, bakke - 130);
      ctx.fillText(String(n), W / 2, bakke - 130);
      ctx.font = "800 18px Nunito, system-ui, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeText("Trykk for å hoppe!", W / 2, bakke - 90);
      ctx.fillText("Trykk for å hoppe!", W / 2, bakke - 90);
      ctx.textAlign = "start";
    } else if (tid < 4.4) {
      ctx.globalAlpha = Math.max(0, (4.4 - tid) / 1.2);
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#3a2a1a";
      ctx.lineWidth = 4;
      ctx.font = "800 15px Nunito, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText("Trykk en gang til i lufta for prompehopp!", W / 2, bakke - 150);
      ctx.fillText("Trykk en gang til i lufta for prompehopp!", W / 2, bakke - 150);
      ctx.textAlign = "start";
      ctx.globalAlpha = 1;
    }
    void ferdigTid;
  };

  const tikk = (na: number) => {
    const dt = Math.min(0.05, (na - siste) / 1000);
    siste = na;
    oppdater(dt);
    tegn();
    ramme = requestAnimationFrame(tikk);
  };
  ramme = requestAnimationFrame(tikk);

  return {
    hopp,
    stopp: () => {
      cancelAnimationFrame(ramme);
      observer.disconnect();
      lerret.removeEventListener("pointerdown", trykk);
      window.removeEventListener("keydown", tast);
    },
  };
}
