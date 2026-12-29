/**
 * Spillmotoren i Klemløpet: tegner banen på et lerret og flytter barnet etter fingeren. Barnet flyttes i små steg,
 * så det ikke kan hoppe gjennom en hindring når man drar fort. Treffer det noe, sier det «Oi!», dyttes litt tilbake
 * og slippes. Man kan ikke tape.
 */
import { BREDDE as W, HOYDE as H, R_BARN as R, R_FORELDER as RF, type Bane, type Bevegelig, type Punkt } from "./baner";
import { lyder } from "./lyd";

export type Ansikt = { navn: string; farge: string; bilde: HTMLImageElement | null };
export type Status = { stjerner: boolean[]; dunk: number };
export type Spill = { stopp: () => void };

type Partikkel = { x: number; y: number; vx: number; vy: number; liv: number; farge: string; hjerte: boolean };

/** Hvor noe som beveger seg er nå: fram og tilbake langs en linje, eller rundt i en sirkel. */
function plass(b: Bevegelig, tid: number): Punkt {
  if (b.type === "sirkel") return { x: b.senter.x + Math.cos(tid * b.fart) * b.radius, y: b.senter.y + Math.sin(tid * b.fart) * b.radius };
  const lengde = Math.hypot(b.til.x - b.fra.x, b.til.y - b.fra.y) || 1;
  const fase = ((tid * b.fart) / lengde) % 2;
  const t = fase < 1 ? fase : 2 - fase;
  return { x: b.fra.x + (b.til.x - b.fra.x) * t, y: b.fra.y + (b.til.y - b.fra.y) * t };
}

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
  const naa = () => bane.bevegelige.map((b) => ({ ...plass(b, tid), b }));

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

  const treffer = (p: Punkt) => {
    if (p.x < R || p.y < R || p.x > W - R || p.y > H - R) return true;
    for (const v of bane.rektangler) {
      const nx = Math.max(v.x, Math.min(p.x, v.x + v.b));
      const ny = Math.max(v.y, Math.min(p.y, v.y + v.h));
      if (Math.hypot(p.x - nx, p.y - ny) < R) return true;
    }
    for (const c of bane.runde) if (Math.hypot(p.x - c.x, p.y - c.y) < R + c.r) return true;
    for (const m of naa()) if (Math.hypot(p.x - m.x, p.y - m.y) < R + m.b.r) return true;
    return false;
  };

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
    skygge(() => rrect(v.x, v.y, v.b, v.h, 10));
    if (v.tegning === "sofa") {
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

  const tegnRund = (c: Bane["runde"][number]) => {
    skygge(() => sirkel(c.x, c.y, c.r));
    if (c.tegning === "bord") {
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

  const tegnBevegelig = (m: Punkt & { b: Bevegelig }) => {
    const { x, y, b } = m;
    skygge(() => sirkel(x, y, b.r));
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

  const tegn = () => {
    ctx.setTransform(lerret.width / W, 0, 0, lerret.height / H, 0, 0);
    // Gulv med planker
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
