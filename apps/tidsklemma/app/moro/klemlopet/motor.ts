/**
 * Spillmotoren i Klemløpet: tegner banen på et lerret og flytter barnet etter fingeren. Barnet flyttes i små steg,
 * så det ikke kan hoppe gjennom en hindring når man drar fort. Treffer det noe, sier det «Oi!», dyttes litt tilbake
 * og slippes. Man kan ikke tape.
 */
import { BREDDE as W, HOYDE as H, R_BARN as R, R_FORELDER as RF, type Bane, type Bevegelig, type Punkt } from "./baner";
import { plass, trefferBevegelig, trefferFast } from "./fysikk";
import { lyder } from "./lyd";

export type Ansikt = { navn: string; farge: string; bilde: HTMLImageElement | null };
export type Status = { stjerner: boolean[]; dunk: number };
export type Spill = { stopp: () => void };

type Partikkel = { x: number; y: number; vx: number; vy: number; liv: number; farge: string; hjerte: boolean };

export function lagSpill(
  lerret: HTMLCanvasElement,
  bane: Bane,
  ansikter: { barn: Ansikt; forelder: Ansikt },
  hendelser: { endret: (s: Status) => void; ferdig: (s: Status) => void },
): Spill {
  const ctx = lerret.getContext("2d")!;
  const s: Status & { barn: Punkt; vunnet: boolean } = { barn: { ...bane.start }, stjerner: [false, false, false], dunk: 0, vunnet: false };
  let tar = false;
  let finger: Punkt | null = null;
  let grepp: Punkt = { x: 0, y: 0 };
  let vugg = 0;
  let boble = 0;
  let tid = 0;
  let siste = performance.now();
  let ramme = 0;
  const partikler: Partikkel[] = [];
  const naa = () => bane.bevegelige.map((b) => ({ ...plass(b, tid), b, vx: plass(b, tid + 0.03).x - plass(b, tid).x }));

  const storrelse = () => {
    const r = lerret.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    lerret.width = Math.round(r.width * dpr);
    lerret.height = Math.round(r.height * dpr);
  };
  const observer = new ResizeObserver(storrelse);
  observer.observe(lerret);

  const punkt = (e: PointerEvent): Punkt => {
    const r = lerret.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const treffer = (p: Punkt) => trefferFast(bane, p) || trefferBevegelig(bane, p, tid);

  const sprut = (x: number, y: number, farger: string[], n: number, hjerte = false) => {
    for (let i = 0; i < n; i++) {
      const v = Math.random() * Math.PI * 2;
      const f = 60 + Math.random() * 160;
      partikler.push({ x, y, vx: Math.cos(v) * f, vy: Math.sin(v) * f - 60, liv: 1 + Math.random() * 0.6, farge: farger[i % farger.length]!, hjerte });
    }
  };

  /** Barnet traff noe i retningen (dx, dy): «Oi!», dytt litt tilbake og slipp. */
  const dunk = (dx: number, dy: number) => {
    tar = false;
    vugg = 0.5;
    boble = 1;
    s.dunk++;
    const l = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 14; k++) {
      const p = { x: s.barn.x - (dx / l) * 2, y: s.barn.y - (dy / l) * 2 };
      if (treffer(p)) break;
      s.barn = p;
    }
    lyder.oi();
    hendelser.endret({ stjerner: [...s.stjerner], dunk: s.dunk });
  };

  /** Dytt barnet bort fra noe som kjører inn i det, til det er fritt (eller står mot en vegg). */
  const dyttFra = (m: Punkt & { b: Bevegelig }) => {
    const dx = s.barn.x - m.x, dy = s.barn.y - m.y;
    const l = Math.hypot(dx, dy) || 1;
    for (let k = 0; k < 20 && Math.hypot(s.barn.x - m.x, s.barn.y - m.y) < R + m.b.r + 2; k++) {
      const p = { x: s.barn.x + (dx / l) * 2, y: s.barn.y + (dy / l) * 2 };
      if (p.x < R || p.y < R || p.x > W - R || p.y > H - R) break;
      s.barn = p;
    }
  };

  const ned = (e: PointerEvent) => {
    if (s.vunnet) return;
    const p = punkt(e);
    if (Math.hypot(p.x - s.barn.x, p.y - s.barn.y) > R * 2) return;
    // Ansiktet følger fingeren der man tok tak, så det ikke hopper når man tar i det.
    tar = true;
    grepp = { x: s.barn.x - p.x, y: s.barn.y - p.y };
    finger = p;
    lerret.setPointerCapture(e.pointerId);
    lyder.grep();
  };
  const flyttFinger = (e: PointerEvent) => {
    if (tar) finger = punkt(e);
  };
  const opp = () => {
    tar = false;
  };
  lerret.addEventListener("pointerdown", ned);
  lerret.addEventListener("pointermove", flyttFinger);
  lerret.addEventListener("pointerup", opp);
  lerret.addEventListener("pointercancel", opp);

  const flytt = (dt: number) => {
    if (!tar || !finger) return;
    const dx = finger.x + grepp.x - s.barn.x;
    const dy = finger.y + grepp.y - s.barn.y;
    const l = Math.hypot(dx, dy) || 1;
    let rest = Math.min(l, 900 * dt);
    while (rest > 0) {
      const steg = Math.min(3, rest);
      rest -= steg;
      const p = { x: s.barn.x + (dx / l) * steg, y: s.barn.y + (dy / l) * steg };
      if (treffer(p)) return dunk(dx, dy);
      s.barn = p;
    }
  };

  const tikk = (na: number) => {
    const dt = Math.min(0.05, (na - siste) / 1000);
    siste = na;
    tid += dt;
    if (!s.vunnet) {
      flytt(dt);
      // Det som beveger seg kan treffe barnet selv om det står stille. Da dyttes barnet unna, og det teller ett dunk.
      for (const m of naa()) {
        if (Math.hypot(s.barn.x - m.x, s.barn.y - m.y) >= R + m.b.r) continue;
        if (vugg <= 0) dunk(m.x - s.barn.x, m.y - s.barn.y);
        dyttFra(m);
      }
      bane.stjerner.forEach((st, i) => {
        if (s.stjerner[i] || Math.hypot(s.barn.x - st.x, s.barn.y - st.y) > R + 12) return;
        s.stjerner[i] = true;
        sprut(st.x, st.y, ["#ffd64a", "#ffffff"], 14);
        lyder.stjerne();
        hendelser.endret({ stjerner: [...s.stjerner], dunk: s.dunk });
      });
      if (Math.hypot(s.barn.x - bane.mal.x, s.barn.y - bane.mal.y) < R + RF - 6) {
        s.vunnet = true;
        tar = false;
        sprut(bane.mal.x - 20, bane.mal.y, ["#ff5a4e", "#ff8a80", "#ffd64a"], 40, true);
        lyder.klem();
        setTimeout(() => hendelser.ferdig({ stjerner: [...s.stjerner], dunk: s.dunk }), 700);
      }
    } else {
      // Klemmen: barnet glir inntil forelderen.
      s.barn.x += (bane.mal.x - 30 - s.barn.x) * dt * 4;
      s.barn.y += (bane.mal.y + 16 - s.barn.y) * dt * 4;
    }
    vugg = Math.max(0, vugg - dt);
    boble = Math.max(0, boble - dt);
    for (const p of partikler) {
      p.liv -= dt;
      p.vy += 260 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    for (let i = partikler.length - 1; i >= 0; i--) if (partikler[i]!.liv <= 0) partikler.splice(i, 1);
    tegn();
    ramme = requestAnimationFrame(tikk);
  };

  // --- Tegning ---
  const rrect = (x: number, y: number, b: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, b, h, r);
  };
  const sirkel = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
  };
  const skygge = (form: () => void) => {
    ctx.save();
    ctx.translate(5, 7);
    ctx.fillStyle = "rgba(107, 74, 42, 0.2)";
    form();
    ctx.fill();
    ctx.restore();
  };
  const stjerne = (x: number, y: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const v = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(v) * rr, y + Math.sin(v) * rr);
    }
    ctx.closePath();
  };
  const hjerte = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.8);
    ctx.bezierCurveTo(x - r * 1.4, y - r * 0.2, x - r * 0.5, y - r * 1.2, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.5, y - r * 1.2, x + r * 1.4, y - r * 0.2, x, y + r * 0.8);
  };
  const boblen = (x: number, y: number, tekst: string, farge: string) => {
    ctx.font = "800 15px Nunito, system-ui, sans-serif";
    const b = ctx.measureText(tekst).width + 20;
    const bx = Math.min(W - b - 4, Math.max(4, x));
    ctx.fillStyle = "#fff";
    rrect(bx, y, b, 28, 14);
    ctx.fill();
    ctx.fillStyle = farge;
    ctx.fillText(tekst, bx + 10, y + 19);
  };

  const ansikt = (x: number, y: number, r: number, a: Ansikt, kant: string) => {
    ctx.fillStyle = "rgba(61, 42, 26, 0.2)";
    ctx.beginPath();
    ctx.ellipse(x + 4, y + r * 0.9, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    sirkel(x, y, r);
    ctx.save();
    ctx.clip();
    if (a.bilde?.complete && a.bilde.naturalWidth) ctx.drawImage(a.bilde, x - r, y - r, r * 2, r * 2);
    else {
      ctx.fillStyle = a.farge;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${Math.round(r * 1.05)}px Nunito, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(a.navn.trim().charAt(0).toUpperCase(), x, y + 2);
      ctx.textAlign = "start";
      ctx.textBaseline = "alphabetic";
    }
    ctx.restore();
    sirkel(x, y, r);
    ctx.lineWidth = 4;
    ctx.strokeStyle = kant;
    ctx.stroke();
  };

  const tegnRektangel = (v: Bane["rektangler"][number]) => {
    if (v.tegning === "lava" || v.tegning === "elv") return tegnFlate(v);
    skygge(() => rrect(v.x, v.y, v.b, v.h, 10));
    if (v.tegning === "stokk") {
      ctx.fillStyle = "#8b5a2b";
      rrect(v.x, v.y, v.b, v.h, v.h / 2);
      ctx.fill();
      ctx.strokeStyle = "#6e4420";
      ctx.lineWidth = 2;
      for (let x = v.x + 22; x < v.x + v.b - 22; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, v.y + v.h * 0.35);
        ctx.lineTo(x + 14, v.y + v.h * 0.35);
        ctx.stroke();
      }
      for (const ex of [v.x + v.h / 2, v.x + v.b - v.h / 2]) {
        ctx.fillStyle = "#d6a56b";
        sirkel(ex, v.y + v.h / 2, v.h / 2 - 2);
        ctx.fill();
        ctx.strokeStyle = "#a8743d";
        sirkel(ex, v.y + v.h / 2, v.h / 4);
        ctx.stroke();
      }
    } else if (v.tegning === "steinvegg") {
      ctx.fillStyle = "#7d7d77";
      rrect(v.x, v.y, v.b, v.h, 8);
      ctx.fill();
      for (let i = 0, x = v.x + v.h / 2; x < v.x + v.b; i++, x += v.h * 0.9) {
        ctx.fillStyle = i % 2 ? "#a3a39b" : "#b8b8b0";
        sirkel(x, v.y + v.h / 2 + (i % 2 ? 2 : -1), v.h / 2);
        ctx.fill();
      }
    } else if (v.tegning === "sofa") {
      ctx.fillStyle = "#4a7dff";
      rrect(v.x, v.y, v.b, v.h, 12);
      ctx.fill();
      ctx.fillStyle = "#6f98ff";
      const n = Math.max(1, Math.round(v.b / 90));
      const p = (v.b - 20) / n;
      for (let i = 0; i < n; i++) (rrect(v.x + 10 + i * p, v.y + 5, p - 8, v.h - 10, 8), ctx.fill());
    } else if (v.tegning === "hylle") {
      ctx.fillStyle = "#a0673b";
      rrect(v.x, v.y, v.b, v.h, 6);
      ctx.fill();
      const farger = ["#ff5a4e", "#ffd64a", "#2bb673", "#9b5de5", "#4a7dff"];
      for (let i = 0; i * 38 + 40 < v.b; i++) (ctx.fillStyle = farger[i % farger.length]!), ctx.fillRect(v.x + 14 + i * 38, v.y + 5, 26, v.h - 10);
    } else if (v.tegning === "seng") {
      ctx.fillStyle = "#f4b9a8";
      rrect(v.x, v.y, v.b, v.h, 10);
      ctx.fill();
      ctx.fillStyle = "#fff";
      rrect(v.x + 6, v.y + 6, v.b * 0.3, v.h - 12, 8);
      ctx.fill();
    } else {
      const farger = ["#ff5a4e", "#ffd64a", "#2bb673", "#4a7dff"];
      for (let i = 0; i * 28 + 26 <= v.b; i++) (ctx.fillStyle = farger[i % farger.length]!), rrect(v.x + 2 + i * 28, v.y, 26, v.h, 5), ctx.fill();
    }
  };

  /** Lava og elv ligger flatt på bakken, uten skygge, og beveger seg litt. */
  const tegnFlate = (v: Bane["rektangler"][number]) => {
    ctx.save();
    rrect(v.x, v.y, v.b, v.h, 12);
    ctx.clip();
    if (v.tegning === "lava") {
      ctx.fillStyle = "#e8461e";
      ctx.fillRect(v.x, v.y, v.b, v.h);
      for (let i = 0; i < v.b / 14; i++) {
        const x = v.x + ((i * 37 + tid * 18) % (v.b + 20)) - 10;
        const y = v.y + v.h / 2 + Math.sin(tid * 2 + i) * v.h * 0.25;
        ctx.fillStyle = i % 2 ? "#ffb02e" : "#ff7a1a";
        sirkel(x, y, 4 + ((i * 7) % 5) + Math.sin(tid * 3 + i) * 1.5);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#4aa3df";
      ctx.fillRect(v.x, v.y, v.b, v.h);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 2.5;
      for (let y = v.y + 10; y < v.y + v.h - 4; y += 14) {
        for (let x = v.x - 30 + ((tid * 24 + y * 3) % 40); x < v.x + v.b; x += 40) {
          ctx.beginPath();
          ctx.arc(x, y + 4, 7, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    ctx.strokeStyle = v.tegning === "lava" ? "#ffd23f" : "#d9c27a";
    ctx.lineWidth = 4;
    rrect(v.x, v.y, v.b, v.h, 12);
    ctx.stroke();
  };

  const tegnRund = (c: Bane["runde"][number]) => {
    skygge(() => sirkel(c.x, c.y, c.r));
    if (c.tegning === "stein") {
      ctx.fillStyle = "#9a9a94";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.fillStyle = "#bdbdb6";
      sirkel(c.x - c.r * 0.3, c.y - c.r * 0.3, c.r * 0.42);
      ctx.fill();
      ctx.fillStyle = "#7f7f79";
      sirkel(c.x + c.r * 0.35, c.y + c.r * 0.3, c.r * 0.18);
      ctx.fill();
    } else if (c.tegning === "bregne" || c.tegning === "palme") {
      const palme = c.tegning === "palme";
      if (palme) {
        ctx.fillStyle = "#8b5e34";
        sirkel(c.x, c.y, c.r * 0.32);
        ctx.fill();
      }
      const n = palme ? 6 : 9;
      for (let i = 0; i < n; i++) {
        const v = (i / n) * Math.PI * 2 + Math.sin(tid * 1.3 + i) * 0.05;
        ctx.fillStyle = i % 2 ? "#3f9a3a" : "#5cbf4a";
        ctx.beginPath();
        ctx.ellipse(c.x + Math.cos(v) * c.r * 0.5, c.y + Math.sin(v) * c.r * 0.5, c.r * 0.55, c.r * (palme ? 0.26 : 0.2), v, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = palme ? "#6b4423" : "#2f7a2b";
      sirkel(c.x, c.y, c.r * 0.16);
      ctx.fill();
    } else if (c.tegning === "reir") {
      ctx.fillStyle = "#a0703f";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.fillStyle = "#c9955a";
      sirkel(c.x, c.y, c.r * 0.74);
      ctx.fill();
      const egg = [[-0.3, -0.15, "#fff7e6"], [0.3, -0.1, "#e8f6ff"], [0, 0.3, "#fff0f3"]] as const;
      for (const [ox, oy, farge] of egg) {
        const ex = c.x + ox * c.r, ey = c.y + oy * c.r + Math.sin(tid * 5 + ox * 9) * 0.8;
        ctx.fillStyle = farge;
        ctx.beginPath();
        ctx.ellipse(ex, ey, c.r * 0.24, c.r * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#8cc76e";
        sirkel(ex - c.r * 0.07, ey - c.r * 0.08, c.r * 0.06);
        ctx.fill();
        sirkel(ex + c.r * 0.08, ey + c.r * 0.1, c.r * 0.05);
        ctx.fill();
      }
    } else if (c.tegning === "vulkan") {
      ctx.fillStyle = "#7a4a30";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.fillStyle = "#9b6342";
      sirkel(c.x, c.y, c.r * 0.74);
      ctx.fill();
      ctx.fillStyle = "#ff7a1a";
      sirkel(c.x, c.y, c.r * 0.42);
      ctx.fill();
      ctx.fillStyle = "#ffd23f";
      sirkel(c.x, c.y, c.r * 0.24 * (1 + Math.sin(tid * 3) * 0.15));
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        const f = (tid * 0.35 + i / 3) % 1;
        ctx.fillStyle = `rgba(120, 112, 104, ${0.45 * (1 - f)})`;
        sirkel(c.x + Math.sin(i * 2.1 + f * 3) * 8, c.y - c.r * 0.1 - f * c.r * 1.5, 7 + f * 12);
        ctx.fill();
      }
    } else if (c.tegning === "bord") {
      ctx.fillStyle = "#c98b5f";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.fillStyle = "#fff";
      sirkel(c.x - 8, c.y - 4, c.r * 0.28);
      ctx.fill();
    } else if (c.tegning === "plante") {
      ctx.fillStyle = "#e07a4f";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.fillStyle = "#2bb673";
      for (let i = 0; i < 6; i++) {
        const v = (i / 6) * Math.PI * 2 + tid * 0.3;
        ctx.beginPath();
        ctx.ellipse(c.x + Math.cos(v) * c.r * 0.46, c.y + Math.sin(v) * c.r * 0.46, c.r * 0.5, c.r * 0.27, v, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = "#9b5de5";
      sirkel(c.x, c.y, c.r);
      ctx.fill();
      ctx.strokeStyle = "#b98af0";
      ctx.lineWidth = 3;
      sirkel(c.x, c.y, c.r * 0.6);
      ctx.stroke();
    }
  };

  /** En dinosaur sett fra siden, som går mot høyre. Tegnet for størrelse 30, og skalert til r. */
  const dino = (r: number, kropp: string, mage: string, tenner: boolean) => {
    const steg = Math.sin(tid * 9);
    ctx.save();
    ctx.scale(r / 30, r / 30);
    ctx.translate(0, -Math.abs(steg) * 2);
    ctx.fillStyle = kropp;
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.quadraticCurveTo(-34, -6, -40, 10);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    for (const [lx, sving] of [[-9, steg], [5, -steg]] as const) {
      ctx.save();
      ctx.translate(lx, 6);
      ctx.rotate(sving * 0.45);
      rrect(-4, 0, 8, 16, 4);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mage;
    ctx.beginPath();
    ctx.ellipse(4, 4, 10, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kropp;
    rrect(4, -32, 28, 21, 9);
    ctx.fill();
    if (tenner) {
      ctx.fillStyle = "#fff";
      for (let tx = 16; tx <= 28; tx += 5) {
        ctx.beginPath();
        ctx.moveTo(tx, -13);
        ctx.lineTo(tx + 2.5, -17);
        ctx.lineTo(tx + 5, -13);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, -14);
    ctx.lineTo(31, -14);
    ctx.stroke();
    ctx.strokeStyle = kropp;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(12, -2);
    ctx.lineTo(19, 3);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "#fff";
    sirkel(20, -24, 5);
    ctx.fill();
    ctx.fillStyle = "#221c45";
    sirkel(21.5, -24, 2.6);
    ctx.fill();
    ctx.restore();
  };

  const triceratops = (r: number) => {
    const steg = Math.sin(tid * 7);
    ctx.save();
    ctx.scale(r / 30, r / 30);
    ctx.fillStyle = "#7b6cd9";
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.lineTo(-34, 6);
    ctx.lineTo(-16, 8);
    ctx.fill();
    for (const [lx, sving] of [[-15, steg], [-6, -steg], [4, steg], [12, -steg]] as const) rrect(lx - 3.5 + sving * 2, 6, 7, 13, 3), ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-3, 0, 21, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#a99af0";
    sirkel(15, -9, 12);
    ctx.fill();
    ctx.fillStyle = "#7b6cd9";
    ctx.beginPath();
    ctx.ellipse(23, -2, 11, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff3d6";
    for (const [hx, hy, tx, ty] of [[20, -8, 36, -17], [25, -7, 39, -12], [31, -2, 38, -6]] as const) {
      ctx.beginPath();
      ctx.moveTo(hx - 2, hy + 2);
      ctx.lineTo(tx, ty);
      ctx.lineTo(hx + 3, hy + 2);
      ctx.fill();
    }
    ctx.fillStyle = "#221c45";
    sirkel(22, -4, 2.4);
    ctx.fill();
    ctx.restore();
  };

  const ptero = (r: number) => {
    const slag = 0.35 + 0.65 * Math.abs(Math.sin(tid * 8));
    ctx.save();
    ctx.scale(r / 20, r / 20);
    ctx.fillStyle = "#c9633a";
    for (const retning of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-2, retning * 28 * slag);
      ctx.lineTo(8, 0);
      ctx.fill();
    }
    ctx.fillStyle = "#e07b4a";
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -6);
    ctx.lineTo(24, -1);
    ctx.lineTo(9, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(9, -4);
    ctx.lineTo(1, -13);
    ctx.lineTo(12, -6);
    ctx.fill();
    ctx.fillStyle = "#221c45";
    sirkel(12, -3, 1.8);
    ctx.fill();
    ctx.restore();
  };

  const tegnBevegelig = (m: Punkt & { b: Bevegelig; vx: number }) => {
    const { x, y, b } = m;
    if (b.tegning === "ptero") {
      // Flygeøglen er i lufta, så skyggen ligger litt unna.
      ctx.fillStyle = "rgba(61, 42, 26, 0.18)";
      ctx.beginPath();
      ctx.ellipse(x + 8, y + 22, b.r * 0.8, b.r * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    } else skygge(() => sirkel(x, y, b.r * (b.tegning === "trex" || b.tegning === "triceratops" || b.tegning === "babydino" ? 0.8 : 1)));
    if (b.tegning === "trex" || b.tegning === "babydino" || b.tegning === "triceratops" || b.tegning === "ptero") {
      ctx.save();
      ctx.translate(x, y + (b.tegning === "ptero" ? Math.sin(tid * 4) * 3 : 4));
      if (m.vx < 0) ctx.scale(-1, 1);
      if (b.tegning === "trex") dino(b.r, "#4caf50", "#c7e8a0", true);
      else if (b.tegning === "babydino") dino(b.r, "#f2b84b", "#fde7b0", false);
      else if (b.tegning === "triceratops") triceratops(b.r);
      else ptero(b.r * 1.3);
      ctx.restore();
      return;
    }
    if (b.tegning === "robot") {
      ctx.fillStyle = "#3b3a4a";
      sirkel(x, y, b.r);
      ctx.fill();
      ctx.fillStyle = "#5b5a70";
      sirkel(x, y, b.r - 6);
      ctx.fill();
      ctx.fillStyle = Math.sin(tid * 6) > 0 ? "#2bb673" : "#9ff0c4";
      sirkel(x, y - 8, 4);
      ctx.fill();
    } else if (b.tegning === "ball") {
      ctx.fillStyle = "#ff5a4e";
      sirkel(x, y, b.r);
      ctx.fill();
      ctx.save();
      sirkel(x, y, b.r);
      ctx.clip();
      ctx.fillStyle = "#fff";
      ctx.translate(x, y);
      ctx.rotate(tid * 4);
      ctx.fillRect(-b.r, -4, b.r * 2, 8);
      ctx.restore();
    } else {
      ctx.fillStyle = "#ffd64a";
      rrect(x - b.r * 1.3, y - b.r * 0.8, b.r * 2.6, b.r * 1.6, 8);
      ctx.fill();
      ctx.fillStyle = "#9fd3ff";
      rrect(x - b.r * 0.5, y - b.r * 0.55, b.r, b.r * 1.1, 4);
      ctx.fill();
      ctx.fillStyle = "#221c45";
      for (const ox of [-0.85, 0.85]) for (const oy of [-0.85, 0.85]) (sirkel(x + ox * b.r, y + oy * b.r, 5), ctx.fill());
    }
  };

  const tegnTregulv = () => {
    ctx.fillStyle = "#f0d9b0";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#dcbf8d";
    ctx.lineWidth = 2;
    for (let y = 0; y < H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      for (let x = ((y / 40) % 2) * 60; x < W; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 40);
        ctx.stroke();
      }
    }
    for (const t of bane.tepper) {
      ctx.fillStyle = t.farge;
      rrect(t.x, t.y, t.b, t.h, 24);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 4;
      rrect(t.x + 10, t.y + 10, t.b - 20, t.h - 20, 18);
      ctx.stroke();
    }
  };

  const tegnGress = () => {
    ctx.fillStyle = "#a7d67a";
    ctx.fillRect(0, 0, W, H);
    for (const t of bane.tepper) {
      ctx.fillStyle = t.farge;
      rrect(t.x, t.y, t.b, t.h, Math.min(t.b, t.h) / 2.5);
      ctx.fill();
    }
    // Gresstuster på faste steder, så de ikke flimrer.
    ctx.strokeStyle = "#86bd5a";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let i = 0; i < 70; i++) {
      const x = (i * 73 + 17) % W, y = (i * 131 + 29) % H;
      ctx.beginPath();
      ctx.moveTo(x - 4, y - 5);
      ctx.lineTo(x, y + 2);
      ctx.lineTo(x + 4, y - 5);
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x, y - 7);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  };

  const tegn = () => {
    ctx.setTransform(lerret.width / W, 0, 0, lerret.height / H, 0, 0);
    if (bane.tema === "dino") tegnGress();
    else tegnTregulv();
    ctx.fillStyle = "rgba(255, 214, 74, 0.35)";
    rrect(bane.start.x - 40, bane.start.y - 38, 80, 76, 18);
    ctx.fill();
    bane.rektangler.forEach(tegnRektangel);
    bane.runde.forEach(tegnRund);
    naa().forEach(tegnBevegelig);
    bane.stjerner.forEach((st, i) => {
      if (s.stjerner[i]) return;
      ctx.fillStyle = "#ffc400";
      stjerne(st.x, st.y + Math.sin(tid * 3 + i) * 3, 13);
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });

    // Forelderen vugger og roper, barnet rister når det dunker borti noe.
    ansikt(bane.mal.x, bane.mal.y + Math.sin(tid * 2.4) * 3, RF, ansikter.forelder, "#4a7dff");
    if (!s.vunnet && Math.sin(tid * 1.2) > 0.2) boblen(bane.mal.x - 40, bane.mal.y + RF + 8, "Kom hit!", "#221c45");
    const rist = vugg > 0 ? Math.sin(tid * 60) * 4 * (vugg / 0.5) : 0;
    ansikt(s.barn.x + rist, s.barn.y, R * (tar ? 1.12 : 1 + Math.sin(tid * 3) * 0.02), ansikter.barn, "#ff5a4e");
    if (boble > 0) boblen(s.barn.x + 18, s.barn.y - 54, "Oi!", "#ff5a4e");
    if (!tar && !s.vunnet && s.dunk === 0 && Math.hypot(s.barn.x - bane.start.x, s.barn.y - bane.start.y) < 4) {
      ctx.strokeStyle = "rgba(34, 28, 69, 0.65)";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      sirkel(s.barn.x, s.barn.y, R + 10 + Math.sin(tid * 4) * 4);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const p of partikler) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.liv));
      ctx.fillStyle = p.farge;
      if (p.hjerte) hjerte(p.x, p.y, 7);
      else stjerne(p.x, p.y, 5);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  ramme = requestAnimationFrame(tikk);

  return {
    stopp: () => {
      cancelAnimationFrame(ramme);
      observer.disconnect();
      lerret.removeEventListener("pointerdown", ned);
      lerret.removeEventListener("pointermove", flyttFinger);
      lerret.removeEventListener("pointerup", opp);
      lerret.removeEventListener("pointercancel", opp);
    },
  };
}
