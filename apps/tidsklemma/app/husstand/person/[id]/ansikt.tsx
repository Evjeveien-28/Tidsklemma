"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { lagreAnsikt, slettAnsikt } from "../../actions";
import { AnsiktBilde } from "../../ansikt-bilde";

const UT = 256; // Størrelsen på bildet som lagres, i piksler.

/** Bildet fra telefonen, snudd riktig og gjort mindre (det trengs ikke mer for et lite ansikt). */
async function lesBilde(fil: File): Promise<ImageBitmap> {
  const b = await createImageBitmap(fil, { imageOrientation: "from-image" });
  const s = Math.min(1, 1400 / Math.max(b.width, b.height));
  if (s === 1) return b;
  const liten = await createImageBitmap(b, { resizeWidth: Math.round(b.width * s), resizeHeight: Math.round(b.height * s), resizeQuality: "high" });
  b.close();
  return liten;
}

/** Ansiktsbildet på personsiden: legg til, bytt eller fjern. Man plasserer ansiktet i sirkelen selv. */
export function Ansikt({ person, navn, farge, url }: { person: string; navn: string; farge: string; url: string | null }) {
  const [bilde, setBilde] = useState<ImageBitmap | null>(null);
  const [feil, setFeil] = useState<string | null>(null);

  return (
    <section aria-labelledby="ansikt-tittel">
      <h3 id="ansikt-tittel" className="kt">
        Bilde <span className="valgfritt">(valgfritt)</span>
      </h3>
      {bilde ? (
        <Klipper
          bilde={bilde}
          person={person}
          ferdig={(f) => {
            bilde.close();
            setBilde(null);
            setFeil(f ?? null);
          }}
        />
      ) : (
        <div className="ansikt-felt">
          <AnsiktBilde navn={navn} farge={farge} url={url} storrelse={72} />
          <div className="ansikt-knapper">
            <label className="sekundar">
              {url ? "Bytt bilde" : "Legg til bilde"}
              <input
                type="file"
                accept="image/*"
                className="visuelt-skjult"
                onChange={async (e) => {
                  const fil = e.target.files?.[0];
                  e.target.value = "";
                  if (!fil) return;
                  try {
                    setFeil(null);
                    setBilde(await lesBilde(fil));
                  } catch {
                    setFeil("Fikk ikke åpnet bildet.");
                  }
                }}
              />
            </label>
            {url && (
              <form action={slettAnsikt}>
                <input type="hidden" name="person" value={person} />
                <button type="submit" className="lenke">
                  Fjern bildet
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      {feil && <p className="feil">{feil}</p>}
      {!bilde && <p className="dempet liten" style={{ marginTop: -10 }}>Brukes i Moro. Bare ansiktet lagres, lite og bare for husstanden.</p>}
    </section>
  );
}

/** Flytt og zoom bildet så ansiktet fyller sirkelen. Dra med én finger, klyp med to, eller bruk glidebryteren. */
function Klipper({ bilde, person, ferdig }: { bilde: ImageBitmap; person: string; ferdig: (feil?: string) => void }) {
  const lerret = useRef<HTMLCanvasElement>(null);
  const router = useRouter();
  const [lagrer, startLagring] = useTransition();
  // Bildet i vinduet: øvre venstre hjørne (x, y) og skala, i vinduets piksler (vinduet er V × V).
  const V = 600;
  const minSkala = V / Math.min(bilde.width, bilde.height);
  const [vis, setVis] = useState(() => ({ s: minSkala, x: (V - bilde.width * minSkala) / 2, y: (V - bilde.height * minSkala) / 2 }));
  const fingre = useRef(new Map<number, { x: number; y: number }>());

  // Bildet skal alltid dekke hele vinduet.
  const begrens = (v: { s: number; x: number; y: number }) => {
    const s = Math.min(Math.max(v.s, minSkala), minSkala * 6);
    return { s, x: Math.min(0, Math.max(V - bilde.width * s, v.x)), y: Math.min(0, Math.max(V - bilde.height * s, v.y)) };
  };
  const zoom = (v: typeof vis, ny: number, px: number, py: number) => {
    const s = Math.min(Math.max(ny, minSkala), minSkala * 6);
    return begrens({ s, x: px - ((px - v.x) * s) / v.s, y: py - ((py - v.y) * s) / v.s });
  };

  useEffect(() => {
    const c = lerret.current;
    if (!c) return;
    c.width = V;
    c.height = V;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, V, V);
    ctx.drawImage(bilde, vis.x, vis.y, bilde.width * vis.s, bilde.height * vis.s);
  }, [bilde, vis]);

  const iVinduet = (e: React.PointerEvent | React.WheelEvent) => {
    const r = lerret.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * V, y: ((e.clientY - r.top) / r.height) * V };
  };

  const flytt = (e: React.PointerEvent) => {
    const f = fingre.current;
    if (!f.has(e.pointerId)) return;
    const for_ = [...f.values()];
    const forrigeMidt = { x: for_.reduce((a, p) => a + p.x, 0) / for_.length, y: for_.reduce((a, p) => a + p.y, 0) / for_.length };
    const forrigeAvstand = for_.length === 2 ? Math.hypot(for_[0]!.x - for_[1]!.x, for_[0]!.y - for_[1]!.y) : 0;
    f.set(e.pointerId, iVinduet(e));
    const na = [...f.values()];
    const midt = { x: na.reduce((a, p) => a + p.x, 0) / na.length, y: na.reduce((a, p) => a + p.y, 0) / na.length };
    setVis((v) => {
      let ny = begrens({ ...v, x: v.x + midt.x - forrigeMidt.x, y: v.y + midt.y - forrigeMidt.y });
      if (na.length === 2 && forrigeAvstand > 0) ny = zoom(ny, ny.s * (Math.hypot(na[0]!.x - na[1]!.x, na[0]!.y - na[1]!.y) / forrigeAvstand), midt.x, midt.y);
      return ny;
    });
  };

  const lagre = () =>
    startLagring(async () => {
      const ut = document.createElement("canvas");
      ut.width = UT;
      ut.height = UT;
      const ctx = ut.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bilde, -vis.x / vis.s, -vis.y / vis.s, V / vis.s, V / vis.s, 0, 0, UT, UT);
      const blob = await new Promise<Blob | null>((ok) => ut.toBlob(ok, "image/jpeg", 0.86));
      if (!blob) return ferdig("Fikk ikke laget bildet.");
      const fd = new FormData();
      fd.set("person", person);
      fd.set("bilde", blob, "ansikt.jpg");
      const svar = await lagreAnsikt(fd);
      if (!svar.feil) router.refresh();
      ferdig(svar.feil);
    });

  return (
    <div className="klipper">
      <div
        className="klipper-vindu"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fingre.current.set(e.pointerId, iVinduet(e));
        }}
        onPointerMove={flytt}
        onPointerUp={(e) => fingre.current.delete(e.pointerId)}
        onPointerCancel={(e) => fingre.current.delete(e.pointerId)}
        onWheel={(e) => {
          const p = iVinduet(e);
          setVis((v) => zoom(v, v.s * (e.deltaY < 0 ? 1.1 : 1 / 1.1), p.x, p.y));
        }}
      >
        <canvas ref={lerret} role="img" aria-label="Bildet. Dra for å flytte, klyp for å zoome." />
      </div>
      <label className="visuelt-skjult" htmlFor="ansikt-zoom">
        Zoom
      </label>
      <input
        id="ansikt-zoom"
        type="range"
        min={1}
        max={6}
        step={0.01}
        value={vis.s / minSkala}
        onChange={(e) => setVis((v) => zoom(v, minSkala * Number(e.target.value), V / 2, V / 2))}
      />
      <p className="dempet liten">Dra og zoom så ansiktet fyller sirkelen.</p>
      <div className="knapperad">
        <button type="button" className="primar" onClick={lagre} disabled={lagrer}>
          {lagrer ? "Lagrer …" : "Bruk bildet"}
        </button>
        <button type="button" className="sekundar" onClick={() => ferdig()} disabled={lagrer}>
          Avbryt
        </button>
      </div>
    </div>
  );
}
