"use client";

/**
 * Bokstavdyrene: tre små spill der barnet lærer bokstaver ved å koble hver bokstav til et dyr med samme form og lyd.
 * Dyrene: trykk og hør. Navnetoget: fyll vognene med bokstavdyr til de staver et navn i familien.
 * Hvem sier det?: hør en lyd og finn dyret. Alt sies høyt, siden barna ikke kan lese ennå.
 */
import { useEffect, useRef, useState } from "react";
import { erLydPa, lyder, settLyd, vekk } from "../lyd";
import { si, siOgVent } from "../tale";
import { DYR, tegning } from "./dyr";

type Modus = "dyr" | "tog" | "quiz";
const MODUSER: { id: Modus; navn: string; beskrivelse: string; tale: string }[] = [
  { id: "dyr", navn: "Dyrene", beskrivelse: "Trykk på et dyr og hør lyden", tale: "Her er bokstavdyrene! Trykk på et dyr." },
  { id: "tog", navn: "Navnetoget", beskrivelse: "Fyll toget med dyr til det blir et navn", tale: "Navnetoget! Hvem sitt tog skal vi lage?" },
  { id: "quiz", navn: "Hvem sier det?", beskrivelse: "Hør en lyd og finn dyret", tale: "Hvem sier det? Hør godt etter!" },
];
const BOKSTAVER = Object.keys(DYR);
const QUIZ_RUNDER = 5;

const blandet = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
};
const vent = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pent = (n: string) => n[0] + n.slice(1).toLocaleLowerCase("nb");
const farge = (l: string) => DYR[l]?.farge ?? "#8a7560";
/** «S som i slange», eller bare bokstaven når den ikke har noe dyr ennå. */
const somI = (l: string) => (DYR[l] ? `${l} som i ${DYR[l].navn.toLowerCase()}.` : `${l}.`);
const hvemSier = (l: string) => (DYR[l] ? `Hvem sier ${DYR[l].lyd}?` : `Finn ${l}!`);
const detEr = (l: string) => (DYR[l] ? `Det er ${DYR[l].ub}. ${DYR[l].lyd}!` : `Det er ${l}.`);

function sprett(el: Element | null | undefined, klasse = "bd-hopp") {
  if (!el) return;
  el.classList.remove(klasse);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(klasse);
}

/** Dyret til bokstaven, eller en enkel kloss for bokstaver som ikke har fått noe dyr ennå. */
function Figur({ l }: { l: string }) {
  if (DYR[l]) return <svg className="bd-figur" viewBox="-8 -10 116 116" aria-hidden="true" dangerouslySetInnerHTML={{ __html: tegning(l) }} />;
  return (
    <svg className="bd-figur" viewBox="-8 -10 116 116" aria-hidden="true">
      <rect x="8" y="8" width="84" height="84" rx="18" fill="#efe2cc" stroke="#c9b293" strokeWidth="3" />
      <text x="50" y="74" textAnchor="middle" fontSize="62" fontWeight="700" fill="#5b4632">
        {l}
      </text>
    </svg>
  );
}

export function Bokstavdyrene({ navn }: { navn: string[] }) {
  const [modus, setModus] = useState<Modus | null>(null);
  return (
    <>
      <ol className="kl-baner">
        {MODUSER.map((m, i) => (
          <li key={m.id}>
            <button
              type="button"
              onClick={() => {
                vekk();
                si(m.tale);
                setModus(m.id);
              }}
            >
              <span className="kl-nr bd-nr">{i + 1}</span>
              <span className="kl-banetekst">
                <b>{m.navn}</b>
                <small>{m.beskrivelse}</small>
              </span>
              <span className="bd-listedyr">
                <Figur l={["S", "K", "A"][i]!} />
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="dempet liten" style={{ marginTop: 14 }}>
        Hver bokstav er et dyr med samme form, som sier lyden sin. Skru på lyden. Navnetoget bruker fornavnene under Husstand.
      </p>
      {modus && <Spill modus={modus} navn={navn} lukk={() => setModus(null)} />}
    </>
  );
}

function Spill({ modus, navn, lukk }: { modus: Modus; navn: string[]; lukk: () => void }) {
  const [lyd, setLyd] = useState(erLydPa());
  const tittel = MODUSER.find((m) => m.id === modus)!.navn;

  useEffect(() => {
    const html = document.documentElement;
    const for_ = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = for_;
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      document.querySelectorAll(".bd-flyr").forEach((f) => f.remove());
    };
  }, []);

  return (
    <div className="kl-fullskjerm md-spill bd-spill" role="dialog" aria-modal="true" aria-label={tittel}>
      <div className="kl-linje">
        <button type="button" className="kl-lukk" onClick={lukk} aria-label="Tilbake">
          ←
        </button>
        <span className="kl-tittel">{tittel}</span>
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
      {modus === "dyr" ? <Dyrene /> : modus === "tog" ? <Navnetoget navn={navn} /> : <HvemSier />}
    </div>
  );
}

function Dyrene() {
  return (
    <div className="bd-innhold">
      <div className="bd-galleri">
        {BOKSTAVER.map((l) => (
          <button
            key={l}
            type="button"
            className="bd-kort"
            aria-label={`${l}, ${DYR[l]!.navn}`}
            onClick={(e) => {
              vekk();
              sprett(e.currentTarget);
              lyder.stjerne();
              si(`${l}. ${DYR[l]!.navn}. ${DYR[l]!.lyd}!`);
            }}
          >
            <Figur l={l} />
            <b style={{ color: farge(l) }}>{l}</b>
            <small>{DYR[l]!.navn}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

type Bit = { l: string; brukt: boolean };

/** Flytt en kopi av dyret fra knappen til vogna, og kall `ferdig` når den er framme. */
function fly(fra: HTMLElement, til: HTMLElement, ferdig: () => void) {
  const a = fra.getBoundingClientRect();
  const b = til.getBoundingClientRect();
  const f = document.createElement("div");
  f.className = "bd-flyr";
  const svg = fra.querySelector("svg")?.cloneNode(true);
  if (svg) f.append(svg);
  Object.assign(f.style, { left: `${a.left + 6}px`, top: `${a.top + 6}px`, width: `${a.width - 12}px`, height: `${a.height - 12}px` });
  document.body.append(f);
  fra.style.visibility = "hidden";
  f.getBoundingClientRect();
  Object.assign(f.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
  const ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 580;
  setTimeout(() => {
    f.remove();
    ferdig();
  }, ms);
}

function Navnetoget({ navn }: { navn: string[] }) {
  const [valgt, setValgt] = useState<string | null>(null);
  const [okt, setOkt] = useState(0);
  const [fylt, setFylt] = useState(0);
  const [felt, setFelt] = useState<Bit[]>([]);
  const [feil, setFeil] = useState(0);
  const [kjorer, setKjorer] = useState(false);
  const [kjort, setKjort] = useState(false);
  const opptatt = useRef(false);
  // Økes når toget startes på nytt eller lukkes, så det som venter på tale ikke fortsetter i et gammelt tog.
  const gen = useRef(0);
  const plasser = useRef<(HTMLDivElement | null)[]>([]);
  const vogner = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => () => void gen.current++, []);

  const start = (n: string) => {
    gen.current++;
    opptatt.current = false;
    const andre = blandet(BOKSTAVER.filter((l) => !n.includes(l))).slice(0, 2);
    setValgt(n);
    setOkt((o) => o + 1);
    setFylt(0);
    setFeil(0);
    setKjorer(false);
    setKjort(false);
    setFelt(blandet([...n, ...andre]).map((l) => ({ l, brukt: false })));
  };

  const feire = async (n: string) => {
    const g = gen.current;
    await vent(400);
    for (let i = 0; i < n.length; i++) {
      if (gen.current !== g) return;
      sprett(vogner.current[i]);
      lyder.grep();
      await siOgVent(n[i]!);
    }
    if (gen.current !== g) return;
    lyder.hurra();
    await siOgVent(`${pent(n)}!`);
    if (gen.current !== g) return;
    lyder.tut();
    setKjorer(true);
    await vent(2700);
    if (gen.current !== g) return;
    setKjort(true);
    opptatt.current = false;
  };

  const trykk = (i: number, el: HTMLButtonElement) => {
    vekk();
    if (!valgt || opptatt.current) return;
    const d = felt[i];
    const mal = valgt[fylt];
    if (!d || d.brukt || !mal) return;
    if (d.l !== mal) {
      sprett(el, "bd-rist");
      lyder.oi();
      si(detEr(d.l));
      setFeil((f) => f + 1);
      return;
    }
    const til = plasser.current[fylt];
    if (!til) return;
    opptatt.current = true;
    const g = gen.current;
    const n = valgt;
    const neste = fylt + 1;
    fly(el, til, async () => {
      if (gen.current !== g) return;
      setFelt((f) => f.map((x, k) => (k === i ? { ...x, brukt: true } : x)));
      setFylt(neste);
      setFeil(0);
      lyder.stjerne();
      requestAnimationFrame(() => sprett(vogner.current[neste - 1]));
      if (neste >= n.length) return void feire(n);
      opptatt.current = false;
      await siOgVent(somI(d.l));
      if (gen.current === g) si(hvemSier(n[neste]!));
    });
  };

  if (!valgt) {
    return (
      <div className="bd-innhold">
        <p className="bd-boble bd-boble-enkel">Hvem sitt tog skal vi lage?</p>
        {navn.length === 0 ? (
          <p className="bd-tom">Legg inn familien under Husstand, så kommer navnene her.</p>
        ) : (
          <div className="bd-navneliste">
            {navn.map((n) => (
              <button
                key={n}
                type="button"
                className="bd-navnekort"
                aria-label={pent(n)}
                onClick={() => {
                  vekk();
                  start(n);
                  si(`Toget til ${pent(n)}! ${hvemSier(n[0]!)}`);
                }}
              >
                <span className="bd-navnedyr">
                  <Figur l={n[0]!} />
                </span>
                <span className="bd-navn">
                  {[...n].map((l, i) => (
                    <span key={i} style={{ color: farge(l) }}>
                      {l}
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const ferdig = fylt >= valgt.length;
  const mal = valgt[fylt];
  return (
    <div className="bd-innhold">
      <button type="button" className="bd-boble" onClick={() => si(ferdig ? `${pent(valgt)}!` : hvemSier(mal!))} aria-label="Hør igjen">
        <span>{ferdig ? `${pent(valgt)}!` : DYR[mal!] ? <>Hvem sier <b>{DYR[mal!]!.lyd}</b>?</> : <>Finn <b>{mal}</b>!</>}</span>
        <span className="bd-hor" aria-hidden="true">🔊</span>
      </button>
      <div className="bd-spor">
        <div className={`bd-tog${kjorer || kjort ? " kjor" : ""}`} style={{ ["--n" as string]: valgt.length }}>
          {[...valgt].map((l, i) => (
            <div key={`${okt}-${i}`} className={`bd-vogn${i === fylt ? " neste" : ""}`} ref={(el) => void (vogner.current[i] = el)}>
              <div className="bd-plass" ref={(el) => void (plasser.current[i] = el)}>
                {i < fylt ? <Figur l={l} /> : <span className="bd-spokelse">{l}</span>}
              </div>
              <div className="bd-kasse" style={{ background: i < fylt ? farge(l) : "#c9b8a6" }}>
                {i < fylt ? l : ""}
              </div>
              <i />
              <i />
            </div>
          ))}
          <div className="bd-lok" aria-hidden="true">
            <svg viewBox="0 0 100 80">
              <rect x="4" y="34" width="70" height="30" rx="6" fill="#e5484d" />
              <rect x="8" y="8" width="34" height="32" rx="5" fill="#c23b40" />
              <rect x="14" y="14" width="22" height="14" rx="3" fill="#bfe6ff" />
              <rect x="54" y="16" width="13" height="20" rx="2" fill="#3a3340" />
              <rect x="51" y="12" width="19" height="6" rx="2" fill="#3a3340" />
              <path d="M74 40 L94 66 H74Z" fill="#ffc83d" />
              <circle cx="22" cy="66" r="11" fill="#3a3340" />
              <circle cx="56" cy="66" r="11" fill="#3a3340" />
              <circle cx="22" cy="66" r="4" fill="#ffc83d" />
              <circle cx="56" cy="66" r="4" fill="#ffc83d" />
            </svg>
          </div>
        </div>
      </div>
      {kjort ? (
        <div className="kl-knapper bd-slutt">
          <button
            type="button"
            className="primar"
            autoFocus
            onClick={() => {
              vekk();
              start(valgt);
              si(hvemSier(valgt[0]!));
            }}
          >
            Kjør igjen
          </button>
          <button
            type="button"
            className="sekundar"
            onClick={() => {
              gen.current++;
              setValgt(null);
              si("Hvem sitt tog skal vi lage?");
            }}
          >
            Annet navn
          </button>
        </div>
      ) : (
        <div className="bd-felt">
          {felt.map((d, i) => (
            <button
              key={`${okt}-${i}`}
              type="button"
              className={`bd-feltdyr${d.brukt ? " brukt" : ""}${feil >= 2 && !d.brukt && d.l === mal ? " bd-vink" : ""}`}
              disabled={d.brukt}
              aria-label={DYR[d.l] ? `${d.l}, ${DYR[d.l]!.navn}` : d.l}
              onClick={(e) => trykk(i, e.currentTarget)}
            >
              <Figur l={d.l} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HvemSier() {
  const [rett, setRett] = useState(() => BOKSTAVER[Math.floor(Math.random() * BOKSTAVER.length)]!);
  const [valg, setValg] = useState<string[]>(() => blandet([rett, ...blandet(BOKSTAVER.filter((x) => x !== rett)).slice(0, 2)]));
  const [poeng, setPoeng] = useState(0);
  const [funnet, setFunnet] = useState(false);
  const [ferdig, setFerdig] = useState(false);
  const opptatt = useRef(false);
  const levende = useRef(true);

  useEffect(() => {
    levende.current = true;
    const t = setTimeout(() => si(hvemSier(rett)), 1600);
    return () => {
      levende.current = false;
      clearTimeout(t);
    };
    // Bare første gang: resten sies når en ny runde starter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nyRunde = (forrige: string) => {
    let r = forrige;
    while (r === forrige) r = BOKSTAVER[Math.floor(Math.random() * BOKSTAVER.length)]!;
    setRett(r);
    setValg(blandet([r, ...blandet(BOKSTAVER.filter((x) => x !== r)).slice(0, 2)]));
    setFunnet(false);
    si(hvemSier(r));
  };

  const velg = async (l: string, el: HTMLButtonElement) => {
    vekk();
    if (opptatt.current || funnet) return;
    if (l !== rett) {
      sprett(el, "bd-rist");
      lyder.oi();
      si(detEr(l));
      return;
    }
    opptatt.current = true;
    sprett(el);
    lyder.stjerne();
    setFunnet(true);
    const p = poeng + 1;
    setPoeng(p);
    await siOgVent(`Ja! ${somI(l)} ${DYR[l]!.lyd}!`);
    opptatt.current = false;
    if (!levende.current) return;
    if (p >= QUIZ_RUNDER) {
      lyder.hurra();
      setFerdig(true);
      si("Fem riktige! Så flink du er!");
    } else nyRunde(l);
  };

  return (
    <div className="bd-innhold">
      <button type="button" className="bd-boble" onClick={() => si(ferdig ? "Fem riktige! Så flink du er!" : hvemSier(rett))} aria-label="Hør igjen">
        <span>{ferdig ? "Fem riktige! Så flink du er!" : <>Hvem sier <b>{DYR[rett]!.lyd}</b>?</>}</span>
        <span className="bd-hor" aria-hidden="true">🔊</span>
      </button>
      <div className="bd-poeng" aria-label={`${poeng} av ${QUIZ_RUNDER} riktige`}>
        {Array.from({ length: QUIZ_RUNDER }, (_, i) => (
          <i key={i} className={i < poeng ? "p" : ""} />
        ))}
      </div>
      {ferdig ? (
        <div className="kl-knapper bd-slutt">
          <button
            type="button"
            className="primar"
            autoFocus
            onClick={() => {
              vekk();
              setPoeng(0);
              setFerdig(false);
              nyRunde(rett);
            }}
          >
            Spill igjen
          </button>
        </div>
      ) : (
        <div className="bd-valg">
          {valg.map((l) => (
            <button key={`${rett}-${l}`} type="button" className="bd-kort" aria-label={DYR[l]!.navn} onClick={(e) => void velg(l, e.currentTarget)}>
              <Figur l={l} />
              {funnet && l === rett && <b style={{ color: farge(l) }}>{l}</b>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
