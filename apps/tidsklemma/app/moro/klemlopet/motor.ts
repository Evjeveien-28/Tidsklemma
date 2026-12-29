/**
 * Spillmotoren i Klemløpet: tegner banen på et lerret og flytter barnet etter fingeren. Barnet flyttes i små steg,
 * så det ikke kan hoppe gjennom en hindring når man drar fort. Treffer det noe, sier det «Oi!», dyttes litt tilbake
 * og slippes. Man kan ikke tape.
 */
import { BREDDE as W, HOYDE as H, R_BARN as R, R_FORELDER as RF, type Bane, type Bevegelig, type Bru, type Punkt, type Tidsstyrt } from "./baner";
import { erAktiv, fasen, overlapper, plass, tilAktiv, trefferBevegelig, trefferFast } from "./fysikk";
import { lyder } from "../lyd";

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
  // Dinosaurene promper av og til: en grønn sky bak dem og en liten lyd. Første gang etter 2 til 5 sekunder.
  const nestePrompe = bane.bevegelige.map(() => 2 + Math.random() * 3);
  const skyer: { x: number; y: number; liv: number; retning: number }[] = [];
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
      if (p.x < R || p.y < R || p.x > W - R || p.y > H - R || trefferFast(bane, p)) break;
      s.barn = p;
    }
  };

  /** Nærmeste sted ved p der barnet ikke står inni noe fast. Brukes hvis det likevel har havnet inni noe. */
  const fri = (p: Punkt): Punkt => {
    for (let d = 2; d < 400; d += 2) {
      const n = Math.max(8, Math.round(d / 2));
      for (let i = 0; i < n; i++) {
        const v = (i / n) * Math.PI * 2;
        const q = { x: p.x + Math.cos(v) * d, y: p.y + Math.sin(v) * d };
        if (q.x < R || q.y < R || q.x > W - R || q.y > H - R) continue;
        if (!trefferFast(bane, q)) return q;
      }
    }
    return { ...bane.start };
  };

  /** Barnet står der en geysir spruter eller brua heises: flytt det ut, til nærmeste trygge sted. */
  const dyttUt = (t: Tidsstyrt) => {
    if (t.tegning === "geysir") {
      let dx = s.barn.x - t.x, dy = s.barn.y - t.y;
      const l = Math.hypot(dx, dy);
      if (l < 0.5) (dx = 0), (dy = 1);
      const lx = dx / (l || 1), ly = dy / (l || 1);
      for (let k = 0; k < 40 && overlapper(t, s.barn); k++) {
        const p = { x: s.barn.x + lx * 2, y: s.barn.y + ly * 2 };
        if (trefferFast(bane, p)) break;
        s.barn = p;
      }
      return;
    }
    const kandidater =
      t.retning === "loddrett"
        ? [{ x: s.barn.x, y: t.y - R - 2 }, { x: s.barn.x, y: t.y + t.h + R + 2 }]
        : [{ x: t.x - R - 2, y: s.barn.y }, { x: t.x + t.b + R + 2, y: s.barn.y }];
    const trygge = kandidater.filter((p) => !trefferFast(bane, p));
    trygge.sort((a, b) => Math.hypot(a.x - s.barn.x, a.y - s.barn.y) - Math.hypot(b.x - s.barn.x, b.y - s.barn.y));
    if (trygge[0]) s.barn = trygge[0];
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
    // Står barnet allerede borti noe som beveger seg, må det kunne dras løs igjen.
    const fastIBevegelig = trefferBevegelig(bane, s.barn, tid);
    while (rest > 0) {
      const steg = Math.min(3, rest);
      rest -= steg;
      const p = { x: s.barn.x + (dx / l) * steg, y: s.barn.y + (dy / l) * steg };
      if (fastIBevegelig ? trefferFast(bane, p) : treffer(p)) return dunk(dx, dy);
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
      for (const t of bane.tidsstyrte ?? []) {
        if (!erAktiv(t, tid) || !overlapper(t, s.barn)) continue;
        if (vugg <= 0) {
          const sx = t.tegning === "geysir" ? t.x : t.x + t.b / 2, sy = t.tegning === "geysir" ? t.y : t.y + t.h / 2;
          dunk(sx - s.barn.x, sy - s.barn.y);
        }
        dyttUt(t);
      }
      // Sikkerhetsnett: har barnet likevel havnet inni noe fast, flyttes det ut til nærmeste ledige sted.
      if (trefferFast(bane, s.barn)) {
        s.barn = fri(s.barn);
        tar = false;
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
    naa().forEach((m, i) => {
      if (tid < nestePrompe[i]!) return;
      nestePrompe[i] = tid + 5 + Math.random() * 6;
      const retning = m.vx < 0 ? 1 : -1;
      skyer.push({ x: m.x + retning * m.b.r * 0.9, y: m.y + m.b.r * 0.3, liv: 1.5, retning });
      if (!s.vunnet) lyder.prompe(0.3);
    });
    for (const sky of skyer) sky.liv -= dt;
    for (let i = skyer.length - 1; i >= 0; i--) if (skyer[i]!.liv <= 0) skyer.splice(i, 1);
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

  /** Brudekket: planker på tvers av gåretningen og rekkverk langs sidene. `hev` (0 til 1) heiser det opp. */
  const tegnBru = (b: Pick<Bru, "x" | "y" | "b" | "h" | "retning">, hev: number) => {
    ctx.save();
    // Tegn alltid som om man går opp og ned, og roter for vannrett.
    if (b.retning === "vannrett") {
      ctx.translate(b.x + b.b / 2, b.y + b.h / 2);
      ctx.rotate(Math.PI / 2);
      ctx.translate(-(b.y + b.h / 2), -(b.x + b.b / 2));
    }
    const [x, y, bb, hh] = b.retning === "vannrett" ? [b.y, b.x, b.h, b.b] : [b.x, b.y, b.b, b.h];
    const lengde = (hh + 16) * (1 - 0.72 * hev);
    const y0 = y - 8;
    if (hev > 0) {
      ctx.fillStyle = "rgba(30, 60, 90, 0.3)";
      rrect(x + 4, y0 + 10 * hev, bb, lengde + 10 * hev, 6);
      ctx.fill();
    }
    ctx.fillStyle = hev > 0.5 ? "#8b5a2b" : "#b07a45";
    rrect(x, y0, bb, lengde, 6);
    ctx.fill();
    ctx.strokeStyle = "#7a4a22";
    ctx.lineWidth = 2;
    for (let py = y0 + 9; py < y0 + lengde - 3; py += 9) {
      ctx.beginPath();
      ctx.moveTo(x + 7, py);
      ctx.lineTo(x + bb - 7, py);
      ctx.stroke();
    }
    ctx.fillStyle = "#6e4420";
    ctx.fillRect(x, y0, 6, lengde);
    ctx.fillRect(x + bb - 6, y0, 6, lengde);
    for (const px of [x + 3, x + bb - 3]) for (const py of [y0 + 3, y0 + lengde - 3]) (sirkel(px, py, 4.5), ctx.fill());
    ctx.restore();
  };

  /** Vindebrua: vann under, og brua som heises opp (i veien) og senkes (fri). Den blinker rødt før den heises. */
  const tegnVindebru = (t: Extract<Tidsstyrt, { tegning: "vindebru" }>) => {
    tegnFlate({ x: t.x, y: t.y, b: t.b, h: t.h, tegning: "elv" });
    const til = tilAktiv(t, tid);
    const aktiv = erAktiv(t, tid);
    const sidenAktiv = aktiv ? 0 : (1 - t.aktiv) * t.periode - til;
    // Heises i det siste halve sekundet før den blir i veien, og senkes i det første halve sekundet etterpå.
    const hev = aktiv ? 1 : til < 0.5 ? 1 - til / 0.5 : sidenAktiv < 0.5 ? 1 - sidenAktiv / 0.5 : 0;
    tegnBru(t, hev);
    if (!aktiv && til < 1.4 && Math.sin(tid * 18) > 0) {
      ctx.fillStyle = "#ff3b30";
      for (const [px, py] of t.retning === "loddrett" ? [[t.x - 6, t.y - 10], [t.x + t.b + 6, t.y - 10], [t.x - 6, t.y + t.h + 10], [t.x + t.b + 6, t.y + t.h + 10]] : [[t.x - 10, t.y - 6], [t.x - 10, t.y + t.h + 6], [t.x + t.b + 10, t.y - 6], [t.x + t.b + 10, t.y + t.h + 6]]) {
        sirkel(px!, py!, 5);
        ctx.fill();
      }
    }
  };

  /**
   * Geysiren: et hull med steiner rundt som bobler mer og mer, og en stiplet ring som viser hvor langt den spruter.
   * Når den spruter, tegnes vannsøylen over alt annet (`over`).
   */
  const tegnGeysir = (t: Extract<Tidsstyrt, { tegning: "geysir" }>, over: boolean) => {
    const til = tilAktiv(t, tid);
    const aktiv = erAktiv(t, tid);
    if (!over) {
      ctx.fillStyle = "#d6c49a";
      sirkel(t.x, t.y, t.r * 0.7);
      ctx.fill();
      ctx.fillStyle = "#9a9a94";
      for (let i = 0; i < 9; i++) {
        const v = (i / 9) * Math.PI * 2;
        sirkel(t.x + Math.cos(v) * t.r * 0.6, t.y + Math.sin(v) * t.r * 0.6, t.r * 0.13);
        ctx.fill();
      }
      ctx.fillStyle = "#3f6f86";
      sirkel(t.x, t.y, t.r * 0.42);
      ctx.fill();
      const snart = aktiv ? 1 : Math.max(0, 1 - til / 1.2);
      ctx.fillStyle = "rgba(220, 245, 255, 0.85)";
      for (let i = 0; i < 3 + Math.round(snart * 6); i++) {
        const f = (tid * (1.2 + snart * 2) + i * 0.37) % 1;
        sirkel(t.x + Math.sin(i * 2.3 + tid) * t.r * 0.25, t.y + Math.cos(i * 1.7) * t.r * 0.2 - f * 6, 2 + f * (2 + snart * 3));
        ctx.fill();
      }
      if (!aktiv && til < 1.2) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + 0.4 * Math.sin(tid * 14)})`;
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        sirkel(t.x, t.y, t.r);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      return;
    }
    if (!aktiv) return;
    // Søylen vokser det første kvarte sekundet.
    const inn = Math.min(1, (fasen(t, tid) * t.periode) / 0.25);
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "#bfe6ff";
    sirkel(t.x, t.y, t.r * (0.6 + 0.4 * inn) * (1 + Math.sin(tid * 20) * 0.03));
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    sirkel(t.x, t.y - 3, t.r * 0.55 * inn);
    ctx.fill();
    ctx.fillStyle = "#e8f7ff";
    for (let i = 0; i < 10; i++) {
      const v = (i / 10) * Math.PI * 2 + tid * 2;
      const f = (tid * 2.5 + i * 0.29) % 1;
      sirkel(t.x + Math.cos(v) * t.r * (0.7 + f * 0.5), t.y + Math.sin(v) * t.r * (0.7 + f * 0.5) - f * 8, 3.5 * (1 - f) + 1);
      ctx.fill();
    }
    ctx.restore();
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

  /** Langhalsen: stor, rolig og blå, med lang hals. Tegnet for størrelse 30. */
  const langhals = (r: number) => {
    const steg = Math.sin(tid * 5);
    ctx.save();
    ctx.scale(r / 30, r / 30);
    ctx.fillStyle = "#5fa3bb";
    ctx.beginPath();
    ctx.moveTo(-18, -2);
    ctx.quadraticCurveTo(-40, 0, -48, 12);
    ctx.quadraticCurveTo(-34, 8, -16, 10);
    ctx.fill();
    for (const [lx, sving] of [[-16, steg], [-6, -steg], [8, steg], [17, -steg]] as const) rrect(lx - 4.5 + sving * 2, 6, 9, 18, 4), ctx.fill();
    ctx.fillStyle = "#6fb3c9";
    ctx.beginPath();
    ctx.ellipse(0, 2, 25, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6fb3c9";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(26, -18, 24 + Math.sin(tid * 1.5) * 2, -40);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.ellipse(29 + Math.sin(tid * 1.5) * 2, -42, 10, 6.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#9ad0e0";
    for (const [px, py, pr] of [[-8, -4, 4], [2, -8, 3], [9, 0, 3.5], [-14, 4, 3]] as const) sirkel(px, py, pr), ctx.fill();
    ctx.fillStyle = "#221c45";
    sirkel(31 + Math.sin(tid * 1.5) * 2, -44, 1.9);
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
    } else skygge(() => sirkel(x, y, b.r * 0.8));
    ctx.save();
    ctx.translate(x, y + (b.tegning === "ptero" ? Math.sin(tid * 4) * 3 : 4));
    if (m.vx < 0) ctx.scale(-1, 1);
    if (b.tegning === "langhals") langhals(b.r);
    else if (b.tegning === "trex") dino(b.r, "#4caf50", "#c7e8a0", true);
    else if (b.tegning === "babydino") dino(b.r, "#f2b84b", "#fde7b0", false);
    else if (b.tegning === "triceratops") triceratops(b.r);
    else ptero(b.r * 1.3);
    ctx.restore();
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
    tegnGress();
    ctx.fillStyle = "rgba(255, 214, 74, 0.35)";
    rrect(bane.start.x - 40, bane.start.y - 38, 80, 76, 18);
    ctx.fill();
    for (const v of bane.rektangler) if (v.tegning === "lava" || v.tegning === "elv") tegnFlate(v);
    (bane.broer ?? []).forEach((b) => tegnBru(b, 0));
    for (const t of bane.tidsstyrte ?? []) if (t.tegning === "vindebru") tegnVindebru(t);
    for (const t of bane.tidsstyrte ?? []) if (t.tegning === "geysir") tegnGeysir(t, false);
    for (const v of bane.rektangler) if (v.tegning !== "lava" && v.tegning !== "elv") tegnRektangel(v);
    bane.runde.forEach(tegnRund);
    naa().forEach(tegnBevegelig);
    for (const t of bane.tidsstyrte ?? []) if (t.tegning === "geysir") tegnGeysir(t, true);
    for (const sky of skyer) {
      const f = 1 - sky.liv / 1.5;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.95 * (1 - f * f));
      for (const [ox, oy, rr, farge] of [[0, 0, 13, "#7fb84a"], [13, -9, 10, "#93c75e"], [-8, -13, 9, "#a6d374"], [6, 8, 8, "#8cc055"]] as const) {
        ctx.fillStyle = farge;
        sirkel(sky.x + sky.retning * (ox + f * 18), sky.y + oy - f * 12, rr * (0.7 + f * 1.3));
        ctx.fill();
      }
      if (f < 0.6) {
        ctx.font = "800 15px Nunito, system-ui, sans-serif";
        ctx.fillStyle = "#3f6a1f";
        ctx.fillText("prrt!", sky.x + sky.retning * 20 - 14, sky.y - 26 - f * 14);
      }
      ctx.restore();
    }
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
