"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnsiktBilde } from "../../husstand/ansikt-bilde";
import type { SpillPerson } from "../klemlopet/klemlopet";
import { musikk, settLyd, vekk, erLydPa } from "../lyd";
import { si } from "../tale";
import { ARTER, NIVAER, tegnDino, type Art, type NivaId, type Resultat, type Ritt } from "./motor";

const ARTLISTE = Object.keys(ARTER) as Art[];
const NIVALISTE = Object.keys(NIVAER) as NivaId[];

/** Barna først som rytter, siden det er de som spiller mest. */
const somRytter = (p: SpillPerson[]) => [...p].sort((a, b) => (a.alder ?? 99) - (b.alder ?? 99));

/** En liten tegning av dinosauren, med samme tegnefunksjon som i spillet. */
function DinoBilde({ art, storrelse = 90 }: { art: Art; storrelse?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = storrelse * dpr;
    c.height = storrelse * dpr;
    const ctx = c.getContext("2d")!;
    ctx.setTransform((storrelse / 150) * dpr, 0, 0, (storrelse / 150) * dpr, 0, 0);
    tegnDino(ctx, art, 68, 138, 0.6);
  }, [art, storrelse]);
  return <canvas ref={ref} style={{ width: storrelse, height: storrelse }} aria-hidden="true" />;
}

export function Dinoritt({ personer }: { personer: SpillPerson[] }) {
  const liste = somRytter(personer);
  const [rytter, setRytter] = useState(liste[0]?.id ?? "");
  const [art, setArt] = useState<Art>("rex");
  const [niva, setNiva] = useState<NivaId | null>(null);
  const [okt, setOkt] = useState(0);

  if (personer.length < 2) {
    return (
      <div className="kort">
        <p className="kt">Det trengs minst to personer</p>
        <p className="dempet">
          Legg til familien under <Link href="/husstand">Husstanden</Link>, gjerne med bilde. Én rir, og de andre venter i mål.
        </p>
      </div>
    );
  }
  const valgt = personer.find((p) => p.id === rytter) ?? liste[0]!;
  const familie = personer.filter((p) => p.id !== valgt.id);

  return (
    <>
      <p className="kt">Hvem skal ri?</p>
      <div className="kl-personer">
        {liste.map((p) => (
          <button key={p.id} type="button" className="kl-person" aria-pressed={p.id === valgt.id} onClick={() => setRytter(p.id)}>
            <AnsiktBilde navn={p.navn} farge={p.farge} url={p.bilde} storrelse={56} />
            <span>{p.navn}</span>
          </button>
        ))}
      </div>
      <p className="kt">Hvilken dinosaur?</p>
      <div className="dr-arter">
        {ARTLISTE.map((a) => (
          <button key={a} type="button" className="kl-person dr-art" aria-pressed={a === art} onClick={() => setArt(a)}>
            <DinoBilde art={a} />
            <span>{ARTER[a].navn}</span>
          </button>
        ))}
      </div>
      <p className="dr-mal">
        <span>Målet er</span>
        {familie.map((p) => (
          <AnsiktBilde key={p.id} navn={p.navn} farge={p.farge} url={p.bilde} storrelse={30} />
        ))}
      </p>
      <ol className="kl-baner">
        {NIVALISTE.map((n, i) => (
          <li key={n}>
            <button
              type="button"
              onClick={() => {
                vekk();
                setNiva(n);
              }}
            >
              <span className="kl-nr kl-dino">{i + 1}</span>
              <span className="kl-banetekst">
                <b>{NIVAER[n].navn}</b>
                <small>{NIVAER[n].beskrivelse}</small>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {niva && (
        <Rittet
          key={`${niva}-${okt}`}
          niva={niva}
          art={art}
          rytter={valgt}
          familie={familie}
          lukk={() => setNiva(null)}
          igjen={() => setOkt((o) => o + 1)}
        />
      )}
    </>
  );
}

function Rittet({
  niva,
  art,
  rytter,
  familie,
  lukk,
  igjen,
}: {
  niva: NivaId;
  art: Art;
  rytter: SpillPerson;
  familie: SpillPerson[];
  lukk: () => void;
  igjen: () => void;
}) {
  const lerret = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Resultat>({ stjerner: 0, dunk: 0 });
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [lyd, setLyd] = useState(erLydPa());

  useEffect(() => {
    const html = document.documentElement;
    const for_ = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = for_;
      musikk.stopp();
    };
  }, []);

  useEffect(() => {
    if (!lerret.current) return;
    const last = (url: string | null) => {
      if (!url) return null;
      const b = new Image();
      b.src = url;
      return b;
    };
    let ritt: Ritt | null = null;
    let avbrutt = false;
    void import("./motor").then(({ lagRitt }) => {
      if (avbrutt || !lerret.current) return;
      ritt = lagRitt(
        lerret.current,
        { art, niva, rytter: { ...rytter, bilde: last(rytter.bilde) }, familie: familie.map((p) => ({ ...p, bilde: last(p.bilde) })) },
        {
          endret: setStatus,
          ferdig: (r) => {
            musikk.stopp();
            setResultat(r);
            si(`Hurra! ${rytter.navn} og ${ARTER[art].navn} er i mål!`);
          },
        },
      );
      musikk.start();
    });
    return () => {
      avbrutt = true;
      ritt?.stopp();
    };
  }, [art, niva, rytter, familie]);

  return (
    <div className="kl-fullskjerm" role="dialog" aria-modal="true" aria-label={`Dinoritt: ${NIVAER[niva].navn}`}>
      <div className="kl-linje">
        <button type="button" className="kl-lukk" onClick={lukk} aria-label="Tilbake">
          ←
        </button>
        <span className="kl-tittel">
          {ARTER[art].navn} og {rytter.navn}
        </span>
        <span className="kl-hud" aria-live="polite">
          <span className="kl-hud-stjerner">★ {status.stjerner}</span>
          <span>{status.dunk === 1 ? "1 dunk" : `${status.dunk} dunk`}</span>
        </span>
        <button
          type="button"
          className="kl-lukk"
          aria-pressed={lyd}
          aria-label={lyd ? "Slå av lyden" : "Slå på lyden"}
          onClick={() => {
            vekk();
            settLyd(!lyd);
            if (!lyd && !resultat) setTimeout(() => musikk.start(), 50);
            setLyd(!lyd);
          }}
        >
          {lyd ? "🔊" : "🔇"}
        </button>
      </div>
      <div className="dr-flate">
        <canvas ref={lerret} onPointerDown={vekk} aria-label="Trykk for å hoppe. Trykk en gang til i lufta for et prompehopp." />
      </div>
      {resultat && (
        <div className="dr-feiring" role="status">
          <b>Mål!</b>
          <div className="dr-feiring-ansikter">
            <span className="dr-rytter">
              <AnsiktBilde navn={rytter.navn} farge={rytter.farge} url={rytter.bilde} storrelse={86} />
            </span>
            {familie.map((p, i) => (
              <span key={p.id} style={{ animationDelay: `${0.15 * i}s` }}>
                <AnsiktBilde navn={p.navn} farge={p.farge} url={p.bilde} storrelse={60} />
              </span>
            ))}
          </div>
          <span>
            {rytter.navn} red {ARTER[art].navn} hele veien!
          </span>
          <span className="dr-feiring-tall">
            ★ {resultat.stjerner} · {resultat.dunk === 1 ? "1 dunk" : `${resultat.dunk} dunk`}
          </span>
          <div className="kl-knapper">
            <button type="button" className="primar" autoFocus onClick={igjen}>
              Ri igjen
            </button>
            <button type="button" className="sekundar" onClick={lukk}>
              Bytt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
