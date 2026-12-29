"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Person = { navn: string; farge: string; bilde: string | null };
type Bit = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; farge: string; hjerte: boolean; str: number; liv: number };

const KONFETTI = ["#ff5a4e", "#ffd64a", "#2bb673", "#4a7dff", "#9b5de5", "#ff8fb1"];
const HJERTER = ["#ff5a4e", "#ff7a93", "#ff9eb1", "#e8364f"];

const klem = (v: number) => Math.max(0, Math.min(1, v));
/** Litt over mål og tilbake, så hodene «dunker» mykt inn i hverandre. */
const utMedSprett = (t: number) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);

/**
 * Feiringen når barnet er fram: de to ansiktene glir inn fra hver sin side og klemmer, foran et hjerte som banker,
 * mens hjerter spruter og konfetti regner. Dekker hele skjermen, med knappene nederst.
 */
export function Feiring({ barn, forelder, stjerner, dunk, children }: { barn: Person; forelder: Person; stjerner: number; dunk: number; children: ReactNode }) {
  const lerret = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lerret.current;
    if (!c) return;
    const ctx = c.getContext("2d")!;
    const rolig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = (url: string | null) => {
      if (!url) return null;
      const b = new Image();
      b.src = url;
      return b;
    };
    const bilder = { barn: last(barn.bilde), forelder: last(forelder.bilde) };
    let w = 0, h = 0;
    const storrelse = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    storrelse();
    const observer = new ResizeObserver(storrelse);
    observer.observe(c);

    const biter: Bit[] = [];
    const konfetti = (n: number, overalt = false) => {
      for (let i = 0; i < n; i++)
        biter.push({
          x: Math.random() * w,
          y: overalt ? Math.random() * h : -20 - Math.random() * 60,
          vx: (Math.random() - 0.5) * 60,
          vy: 60 + Math.random() * 120,
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 10,
          farge: KONFETTI[i % KONFETTI.length]!,
          hjerte: false,
          str: 6 + Math.random() * 6,
          liv: 8,
        });
    };
    const hjerteSprut = (x: number, y: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const v = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6;
        const f = 160 + Math.random() * 320;
        biter.push({ x, y, vx: Math.cos(v) * f, vy: Math.sin(v) * f, rot: (Math.random() - 0.5) * 0.6, vr: 0, farge: HJERTER[i % HJERTER.length]!, hjerte: true, str: 10 + Math.random() * 14, liv: 2.4 + Math.random() * 1.4 });
      }
    };

    const hjerte = (x: number, y: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x, y + r * 0.85);
      ctx.bezierCurveTo(x - r * 1.5, y - r * 0.15, x - r * 0.55, y - r * 1.25, x, y - r * 0.38);
      ctx.bezierCurveTo(x + r * 0.55, y - r * 1.25, x + r * 1.5, y - r * 0.15, x, y + r * 0.85);
      ctx.closePath();
    };

    const ansikt = (p: Person, bilde: HTMLImageElement | null, x: number, y: number, r: number, vri: number, skala: number, kant: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(vri);
      ctx.scale(skala * 1.02, skala * 0.98);
      ctx.fillStyle = "rgba(120, 40, 50, 0.18)";
      ctx.beginPath();
      ctx.ellipse(r * 0.08, r * 1.02, r * 0.85, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.save();
      ctx.clip();
      if (bilde?.complete && bilde.naturalWidth) ctx.drawImage(bilde, -r, -r, r * 2, r * 2);
      else {
        ctx.fillStyle = p.farge;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.fillStyle = "#fff";
        ctx.font = `700 ${Math.round(r)}px Nunito, system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.navn.trim().charAt(0).toUpperCase(), 0, r * 0.06);
      }
      ctx.restore();
      ctx.lineWidth = Math.max(4, r * 0.07);
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = Math.max(4, r * 0.06);
      ctx.strokeStyle = kant;
      ctx.beginPath();
      ctx.arc(0, 0, r + ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const start = performance.now() - (rolig ? 2000 : 0);
    let siste = performance.now();
    let sprutet = rolig;
    let ramme = 0;
    if (rolig) konfetti(60, true);

    const tikk = (na: number) => {
      const t = (na - start) / 1000;
      const dt = Math.min(0.05, (na - siste) / 1000);
      siste = na;
      ctx.clearRect(0, 0, w, h);

      // Varm bakgrunn som tones inn over spillet.
      const inn = klem(t / 0.45);
      const g = ctx.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, Math.max(w, h) * 0.75);
      g.addColorStop(0, `rgba(255, 246, 234, ${inn})`);
      g.addColorStop(1, `rgba(255, 196, 200, ${inn})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      const S = Math.min(w, h * 0.72);
      const cx = w / 2, cy = h * 0.46;
      const rb = S * 0.21, rf = S * 0.26;
      const m = utMedSprett(klem((t - 0.15) / 0.75));

      // Hjertet bak, som banker.
      const hs = klem((t - 0.55) / 0.5);
      if (hs > 0) {
        ctx.save();
        ctx.globalAlpha = 0.92 * hs;
        ctx.fillStyle = "#ff6b81";
        hjerte(cx, cy - rf * 0.2, S * 0.6 * (0.6 + 0.4 * hs) * (1 + Math.sin(t * 6.5) * 0.045));
        ctx.fill();
        ctx.restore();
      }

      if (!sprutet && t > 0.85) {
        sprutet = true;
        hjerteSprut(cx, cy, 36);
        konfetti(80);
      }
      if (!rolig && t < 3.5) konfetti(2);
      else if (!rolig && Math.random() < 0.35) konfetti(1);

      // Hodene glir inn og klemmer, og lener seg mot hverandre.
      const etter = Math.max(0, t - 0.9);
      const klemming = 1 + 0.06 * Math.sin(etter * 7) * Math.exp(-etter * 1.4) + 0.015 * Math.sin(t * 3);
      const bx = -rb + (cx - rb * 0.7 + rb) * m;
      const fx = w + rf + (cx + rf * 0.6 - w - rf) * m;
      ansikt(forelder, bilder.forelder, fx, cy - rb * 0.12, rf, -0.13 * m, klemming, "#4a7dff");
      ansikt(barn, bilder.barn, bx, cy + rf * 0.28, rb, 0.15 * m, klemming, "#ff5a4e");

      for (const b of biter) {
        b.liv -= dt;
        if (b.hjerte) {
          b.vx *= 1 - dt * 1.6;
          b.vy = b.vy * (1 - dt * 1.6) - 40 * dt;
        } else {
          b.vy = Math.min(220, b.vy + 200 * dt);
          b.vx += Math.sin(t * 3 + b.rot) * 20 * dt;
        }
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot += b.vr * dt;
        ctx.save();
        ctx.globalAlpha = klem(b.liv / (b.hjerte ? 1 : 0.5));
        ctx.fillStyle = b.farge;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        if (b.hjerte) {
          hjerte(0, 0, b.str);
          ctx.fill();
        } else ctx.fillRect(-b.str / 2, -b.str / 4, b.str, b.str / 2);
        ctx.restore();
      }
      for (let i = biter.length - 1; i >= 0; i--) if (biter[i]!.liv <= 0 || biter[i]!.y > h + 40) biter.splice(i, 1);
      if (biter.length > 500) biter.splice(0, biter.length - 500);

      ramme = requestAnimationFrame(tikk);
    };
    ramme = requestAnimationFrame(tikk);
    return () => {
      cancelAnimationFrame(ramme);
      observer.disconnect();
    };
  }, [barn, forelder]);

  return (
    <div className="kl-feiring" role="status">
      <canvas ref={lerret} aria-hidden="true" />
      <div className="kl-feiring-topp">
        <b>Klem!</b>
        <span>
          {barn.navn} er hos {forelder.navn}
        </span>
        <span className="kl-feiring-stjerner" aria-label={`${stjerner} av 3 stjerner, ${dunk} dunk`}>
          {"★".repeat(stjerner) + "☆".repeat(3 - stjerner)} · {dunk} dunk
        </span>
      </div>
      <div className="kl-feiring-knapper">{children}</div>
    </div>
  );
}
