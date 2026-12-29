"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { lyder, settLyd, vekk } from "../lyd";
import { si, TALLORD } from "../tale";
import { ARTER, Dino, type Art } from "./dino";

/**
 * Mat dinosauren: dinosauren sier hvor mye den vil ha, og barnet drar (eller trykker) maten til munnen. Den teller
 * høyt for hver bit. På de lette nivåene er runden ferdig når tallet er nådd. På det vanskelige må barnet telle selv
 * og si «Værsågod!», og får dinosauren for mye, promper den og spytter ut det som var for mye.
 */

type Niva = { id: string; navn: string; fra: number; til: number; mat: number; selvFerdig: boolean; visPlasser: boolean; beskrivelse: string };

const NIVAER: Niva[] = [
  { id: "lett", navn: "Lett", fra: 1, til: 3, mat: 6, selvFerdig: false, visPlasser: true, beskrivelse: "Tall fra 1 til 3" },
  { id: "middels", navn: "Middels", fra: 1, til: 5, mat: 8, selvFerdig: false, visPlasser: true, beskrivelse: "Tall fra 1 til 5" },
  { id: "vanskelig", navn: "Vanskelig", fra: 2, til: 10, mat: 12, selvFerdig: true, visPlasser: false, beskrivelse: "Opp til 10. Tell selv og si værsågod" },
];
const RUNDER = 5;
const ARTLISTE: Art[] = ["rex", "trixi", "lulu"];

/** Antallet og maten, på godt norsk: «ett jordbær», «tre blader». */
function antallMat(art: Art, n: number) {
  const [en, flere] = ARTER[art].matNavn;
  return n === 1 ? `ett ${en}` : `${TALLORD[n]} ${flere}`;
}

const tilfeldig = (fra: number, til: number, ikke?: number) => {
  for (let i = 0; i < 10; i++) {
    const n = fra + Math.floor(Math.random() * (til - fra + 1));
    if (n !== ikke || fra === til) return n;
  }
  return fra;
};

export function MatDinosauren() {
  const [niva, setNiva] = useState<Niva | null>(null);
  const [okt, setOkt] = useState(0);
  return (
    <>
      <ol className="kl-baner">
        {NIVAER.map((n, i) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => {
                vekk();
                si(`${n.navn}. La oss mate dinosaurene!`);
                setNiva(n);
              }}
            >
              <span className="kl-nr kl-dino">{i + 1}</span>
              <span className="kl-banetekst">
                <b>{n.navn}</b>
                <small>{n.beskrivelse}</small>
              </span>
              <span className="md-nivaikon" aria-hidden="true">
                {n.id === "lett" ? "🍓" : n.id === "middels" ? "🍓🍓" : "🍓🍓🍓"}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="dempet liten" style={{ marginTop: 14 }}>
        Dinosauren sier tallene høyt, så skru på lyden. Den promper også litt.
      </p>
      {niva && <Spill key={`${niva.id}-${okt}`} niva={niva} lukk={() => setNiva(null)} omstart={() => setOkt((n) => n + 1)} />}
    </>
  );
}

type Bit = { id: number; spist: boolean; gang: number };

function Spill({ niva, lukk, omstart }: { niva: Niva; lukk: () => void; omstart: () => void }) {
  const [runde, setRunde] = useState(0);
  const [art, setArt] = useState<Art>(() => ARTLISTE[Math.floor(Math.random() * 3)]!);
  const [mal, setMal] = useState(() => tilfeldig(niva.fra, niva.til));
  const [biter, setBiter] = useState<Bit[]>(() => Array.from({ length: niva.mat }, (_, id) => ({ id, spist: false, gang: 0 })));
  const [spistRekke, setSpistRekke] = useState<number[]>([]);
  const [fase, setFase] = useState<"spiser" | "riktig" | "ferdig">("spiser");
  const [melding, setMelding] = useState("");
  const [munn, setMunn] = useState(0);
  const [blikk, setBlikk] = useState({ x: 0, y: 0.6 });
  const [tygger, setTygger] = useState(false);
  const [prompe, setPrompe] = useState(false);
  const [tallPop, setTallPop] = useState<{ n: number; nokkel: number } | null>(null);
  const [prrt, setPrrt] = useState(0);
  const [hjerter, setHjerter] = useState(0);
  const [lyd, setLyd] = useState(true);
  const munnRef = useRef<SVGGElement>(null);
  const dinoRef = useRef<HTMLDivElement>(null);
  const promptRunde = useRef(false);
  // Telles også i en ref, så raske trykk rett etter hverandre ikke telles feil, og låses når runden er avgjort.
  const antall = useRef(0);
  const laast = useRef(false);
  const paaVei = useRef(0);
  /** Kan en bit til fly mot munnen nå? Reserverer plassen, så ikke flere enn dinosauren vil ha er på vei. */
  const kanTa = () => {
    if (fase !== "spiser" || laast.current) return false;
    if (!niva.selvFerdig && antall.current + paaVei.current >= mal) return false;
    paaVei.current++;
    return true;
  };
  const tidtakere = useRef<number[]>([]);
  const senere = useCallback((f: () => void, ms: number) => {
    tidtakere.current.push(window.setTimeout(f, ms));
  }, []);
  const spist = spistRekke.length;
  const a = ARTER[art];

  useEffect(() => {
    const html = document.documentElement;
    const for_ = html.style.overflow;
    html.style.overflow = "hidden";
    const t = tidtakere.current;
    return () => {
      html.style.overflow = for_;
      t.forEach(clearTimeout);
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
    };
  }, []);

  const onske = useCallback(() => `${ARTER[art].navn} vil ha ${antallMat(art, mal)}!`, [art, mal]);

  // Ny runde: si hva dinosauren vil ha.
  useEffect(() => {
    if (fase !== "spiser") return;
    setMelding(onske());
    const t = window.setTimeout(() => si(onske()), 350);
    return () => clearTimeout(t);
    // Bare når runden starter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runde]);

  const promp = useCallback(
    (styrke: number) => {
      setPrompe(true);
      setPrrt((n) => n + 1);
      lyder.prompe(styrke);
      senere(() => setPrompe(false), 1300);
    },
    [senere],
  );

  const nesteRunde = useCallback(() => {
    if (runde + 1 >= RUNDER) {
      setFase("ferdig");
      lyder.hurra();
      si("Hurra! Alle dinosaurene er mette!");
      return;
    }
    const nyArt = ARTLISTE.filter((x) => x !== art)[Math.floor(Math.random() * 2)]!;
    setArt(nyArt);
    setMal(tilfeldig(niva.fra, niva.til, mal));
    setBiter(Array.from({ length: niva.mat }, (_, id) => ({ id, spist: false, gang: 0 })));
    setSpistRekke([]);
    antall.current = 0;
    paaVei.current = 0;
    laast.current = false;
    setFase("spiser");
    setTallPop(null);
    setBlikk({ x: 0, y: 0.6 });
    promptRunde.current = false;
    setRunde((r) => r + 1);
  }, [art, mal, niva, runde]);

  const riktig = useCallback(
    (n: number) => {
      setFase("riktig");
      setMunn(0);
      setHjerter((h) => h + 1);
      setMelding(`Nam nam! ${antallMat(art, n).replace(/^./, (c) => c.toUpperCase())}. Takk!`);
      lyder.hurra();
      si(`Nam nam! Takk!`, true);
      // Litt over halvparten av gangene kommer det en takke-prompe.
      if (Math.random() < 0.55) senere(() => promp(0.8), 1300);
      senere(nesteRunde, 3000);
    },
    [art, nesteRunde, promp, senere],
  );

  const spis = (id: number) => {
    if (fase !== "spiser" || laast.current) return;
    paaVei.current = Math.max(0, paaVei.current - 1);
    const n = ++antall.current;
    setBiter((bs) => bs.map((b) => (b.id === id ? { ...b, spist: true } : b)));
    setSpistRekke((r) => [...r, id]);
    setTallPop({ n, nokkel: Date.now() });
    setTygger(true);
    setMunn(0);
    senere(() => setTygger(false), 650);
    lyder.nam();
    si(TALLORD[n] ?? String(n));
    if (!niva.selvFerdig && n >= mal) {
      laast.current = true;
      senere(() => riktig(n), 750);
      return;
    }
    // Av og til en liten prompe mens den spiser, men ikke mer enn én i runden.
    if (!promptRunde.current && n > 1 && Math.random() < 0.2) {
      promptRunde.current = true;
      senere(() => promp(0.6), 800);
    }
  };

  const vaersaagod = () => {
    if (fase !== "spiser" || laast.current || antall.current === 0) return;
    const spist = antall.current;
    if (spist < mal) {
      setMelding("Jeg vil ha litt til!");
      si("Jeg vil ha litt til!");
      setBlikk({ x: 0, y: 1 });
      return;
    }
    if (spist > mal) {
      // For mye: en skikkelig prompe, og det som var for mye spyttes ut igjen.
      const ekstra = spistRekke.slice(mal);
      laast.current = true;
      antall.current = mal;
      setFase("riktig");
      setMelding(`Oi, det ble for mye! ${a.navn} ville ha ${antallMat(art, mal)}.`);
      si(`Oi, det ble for mye!`);
      promp(1);
      senere(() => {
        setBiter((bs) => bs.map((b) => (ekstra.includes(b.id) ? { ...b, spist: false, gang: b.gang + 1 } : b)));
        setSpistRekke((r) => r.slice(0, mal));
        setTallPop({ n: mal, nokkel: Date.now() });
      }, 700);
      senere(() => riktig(mal), 2200);
      return;
    }
    laast.current = true;
    riktig(mal);
  };

  /** Munnens midtpunkt på skjermen. */
  const munnPunkt = () => {
    const r = munnRef.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
  };

  /** Maten er på vei: øynene følger den, og munnen åpner seg jo nærmere den kommer. */
  const naer = (p: { x: number; y: number } | null) => {
    if (!p) {
      setMunn(0);
      return;
    }
    const m = munnPunkt();
    const d = Math.hypot(p.x - m.x, p.y - m.y);
    setMunn(Math.max(0, Math.min(1, 1.25 - d / 200)));
    const r = dinoRef.current?.getBoundingClientRect();
    if (r) {
      const ox = r.left + r.width / 2, oy = r.top + r.height * 0.3;
      const l = Math.hypot(p.x - ox, p.y - oy) || 1;
      setBlikk({ x: (p.x - ox) / l, y: (p.y - oy) / l });
    }
  };

  return (
    <div className="kl-fullskjerm md-spill" role="dialog" aria-modal="true" aria-label="Mat dinosauren">
      <div className="kl-linje">
        <button type="button" className="kl-lukk" onClick={lukk} aria-label="Tilbake til nivåene">
          ←
        </button>
        <span className="kl-tittel">Mat dinosauren</span>
        <span className="md-runder" aria-label={`Runde ${Math.min(runde + 1, RUNDER)} av ${RUNDER}`}>
          {Array.from({ length: RUNDER }, (_, i) => (
            <span key={i} className={i < runde || fase === "ferdig" ? "ferdig" : i === runde ? "na" : ""} />
          ))}
        </span>
        <button
          type="button"
          className="kl-lukk"
          aria-pressed={lyd}
          aria-label={lyd ? "Slå av lyden" : "Slå på lyden"}
          onClick={() => {
            vekk();
            settLyd(!lyd);
            setLyd(!lyd);
          }}
        >
          {lyd ? "🔊" : "🔇"}
        </button>
      </div>

      {fase === "ferdig" ? (
        <div className="md-slutt">
          <b>Alle dinosaurene er mette!</b>
          <div className="md-slutt-dinoer">
            {ARTLISTE.map((x) => (
              <div key={x}>
                <Dino art={x} munn={0} blikk={{ x: 0, y: 0 }} tygger={false} glad prompe={false} />
              </div>
            ))}
          </div>
          <div className="kl-knapper">
            <button
              type="button"
              className="primar"
              autoFocus
              onClick={() => {
                vekk();
                omstart();
              }}
            >
              Spill igjen
            </button>
            <button type="button" className="sekundar" onClick={lukk}>
              Bytt nivå
            </button>
          </div>
        </div>
      ) : (
        <div className="md-scene">
          <button type="button" className="md-boble" onClick={() => si(melding || onske())} aria-label={`${melding || onske()} Trykk for å høre igjen.`}>
            <span className="md-maltall">{mal}</span>
            {niva.visPlasser ? (
              <span className="md-plasser" aria-hidden="true">
                {Array.from({ length: mal }, (_, i) => (
                  <span key={i} className={i < spist ? "fylt" : ""}>
                    {a.mat}
                  </span>
                ))}
              </span>
            ) : (
              <span className="md-plasser" aria-hidden="true">
                <span className="fylt">{a.mat}</span>
              </span>
            )}
            <span className="md-melding">{melding}</span>
          </button>

          <div className="md-dinoplass" ref={dinoRef}>
            <Dino art={art} munn={munn} blikk={blikk} tygger={tygger} glad={fase === "riktig" && !prompe} prompe={prompe} munnRef={munnRef} />
            {tallPop && (
              <span key={tallPop.nokkel} className="md-tallpop" aria-hidden="true">
                {tallPop.n}
              </span>
            )}
            {prrt > 0 && prompe && (
              <span key={prrt} className="md-prrt" aria-hidden="true">
                Prrrt!
              </span>
            )}
            {hjerter > 0 && fase === "riktig" && !prompe && (
              <span key={hjerter} className="md-hjerter" aria-hidden="true">
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} style={{ "--i": i } as CSSProperties}>
                    {i % 3 ? "💚" : "❤️"}
                  </span>
                ))}
              </span>
            )}
          </div>

          <div className="md-kurv">
            {biter.map((b) => (
              <Matbit key={`${runde}-${b.id}-${b.gang}`} mat={a.mat} navn={a.matNavn[0]} spist={b.spist} aktiv={fase === "spiser" && !laast.current} kanTa={kanTa} munnPunkt={munnPunkt} naer={naer} spis={() => spis(b.id)} />
            ))}
          </div>
          {niva.selvFerdig && (
            <button type="button" className="primar md-vaersaagod" disabled={fase !== "spiser" || spist === 0} onClick={vaersaagod}>
              Værsågod!
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** En matbit i kurven: dra den til munnen, eller trykk på den, så flyr den dit selv. */
function Matbit({
  mat,
  navn,
  spist,
  aktiv,
  kanTa,
  munnPunkt,
  naer,
  spis,
}: {
  mat: string;
  navn: string;
  spist: boolean;
  aktiv: boolean;
  kanTa: () => boolean;
  munnPunkt: () => { x: number; y: number };
  naer: (p: { x: number; y: number } | null) => void;
  spis: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const dra = useRef<{ sx: number; sy: number; dx: number; dy: number; beveget: boolean } | null>(null);
  const [flyr, setFlyr] = useState(false);

  const flytt = (x: number, y: number, skala = 1, overgang = false) => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = overgang ? "transform 0.32s ease-in, opacity 0.32s ease-in" : "none";
    el.style.transform = `translate(${x}px, ${y}px) scale(${skala})`;
  };

  const tilMunnen = () => {
    const el = ref.current;
    const d = dra.current ?? { dx: 0, dy: 0 };
    if (!el) return;
    if (!kanTa()) {
      flytt(0, 0, 1, true);
      dra.current = null;
      return;
    }
    const r = el.getBoundingClientRect();
    const m = munnPunkt();
    setFlyr(true);
    flytt(d.dx + m.x - (r.left + r.width / 2), d.dy + m.y - (r.top + r.height / 2), 0.35, true);
    el.style.opacity = "0";
    window.setTimeout(spis, 300);
  };

  if (spist && !flyr) return <span className="md-bit tom" aria-hidden="true" />;
  return (
    <button
      ref={ref}
      type="button"
      className="md-bit"
      disabled={!aktiv || flyr}
      aria-label={`Gi dinosauren et ${navn}`}
      onPointerDown={(e) => {
        if (!aktiv || flyr) return;
        vekk();
        e.currentTarget.setPointerCapture(e.pointerId);
        dra.current = { sx: e.clientX, sy: e.clientY, dx: 0, dy: 0, beveget: false };
      }}
      onPointerMove={(e) => {
        const d = dra.current;
        if (!d) return;
        d.dx = e.clientX - d.sx;
        d.dy = e.clientY - d.sy;
        if (Math.hypot(d.dx, d.dy) > 8) d.beveget = true;
        if (d.beveget) {
          flytt(d.dx, d.dy, 1.15);
          naer({ x: e.clientX, y: e.clientY });
        }
      }}
      onPointerUp={(e) => {
        const d = dra.current;
        if (!d) return;
        naer(null);
        const m = munnPunkt();
        if (!d.beveget || Math.hypot(e.clientX - m.x, e.clientY - m.y) < 110) tilMunnen();
        else {
          flytt(0, 0, 1, true);
          dra.current = null;
        }
      }}
      onPointerCancel={() => {
        naer(null);
        flytt(0, 0, 1, true);
        dra.current = null;
      }}
      onClick={(e) => {
        // Tastatur: Enter og mellomrom gir dinosauren maten.
        if (e.detail === 0 && aktiv && !flyr) tilMunnen();
      }}
    >
      {mat}
    </button>
  );
}
