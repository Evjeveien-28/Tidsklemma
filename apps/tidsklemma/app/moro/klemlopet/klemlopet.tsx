"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnsiktBilde } from "../../husstand/ansikt-bilde";
import { NIVA, baner, verdener, type Bane } from "./baner";
import { settLyd, vekk } from "./lyd";
import type { Spill, Status } from "./motor";

export type SpillPerson = { id: string; navn: string; farge: string; alder: number | null; bilde: string | null };

const NOKKEL = "klemlopet:stjerner";
type Fremdrift = Record<string, number>;

function lesFremdrift(): Fremdrift {
  try {
    return JSON.parse(localStorage.getItem(NOKKEL) ?? "{}") as Fremdrift;
  } catch {
    return {};
  }
}

/** Neste bane i samme verden, eller null når verdenen er ferdig. */
function nesteIVerden(i: number): number | null {
  const verden = verdener.find((v) => v.baner.includes(baner[i]!))!;
  const j = verden.baner.indexOf(baner[i]!);
  return j + 1 < verden.baner.length ? baner.indexOf(verden.baner[j + 1]!) : null;
}

const erBarn = (p: SpillPerson) => p.alder !== null && p.alder < 18;
const erVoksen = (p: SpillPerson) => p.alder !== null && p.alder >= 18;

/** Klemløpet: dra barnet gjennom hindringene og fram til forelderen. Personene og bildene kommer fra Husstanden. */
export function Klemlopet({ personer }: { personer: SpillPerson[] }) {
  // Barna først som barn, de voksne først som mål. Uten fødselsår kommer man i midten.
  const somBarn = useMemo(() => [...personer].sort((a, b) => Number(erVoksen(a)) - Number(erVoksen(b)) || Number(erBarn(b)) - Number(erBarn(a))), [personer]);
  const somMal = useMemo(() => [...personer].sort((a, b) => Number(erBarn(a)) - Number(erBarn(b)) || Number(erVoksen(b)) - Number(erVoksen(a))), [personer]);
  const [barn, setBarn] = useState(somBarn[0]?.id ?? "");
  const [mal, setMal] = useState(somMal.find((p) => p.id !== somBarn[0]?.id)?.id ?? "");
  const [skjerm, setSkjerm] = useState<"velg" | "baner" | { bane: number }>("velg");
  const [fremdrift, setFremdrift] = useState<Fremdrift>({});
  useEffect(() => setFremdrift(lesFremdrift()), []);

  if (personer.length < 2) {
    return (
      <div className="kort">
        <p className="kt">Det trengs minst to personer</p>
        <p className="dempet">
          Legg til personene i familien under <Link href="/husstand">Husstanden</Link>, gjerne med bilde, så kan de spille.
        </p>
      </div>
    );
  }

  const barnet = personer.find((p) => p.id === barn)!;
  const malet = personer.find((p) => p.id === mal) ?? somMal.find((p) => p.id !== barn)!;
  const manglerBilde = [barnet, malet].filter((p) => !p.bilde);

  if (typeof skjerm === "object") {
    const bane = baner[skjerm.bane]!;
    return (
      <Banen
        key={`${bane.id}-${barnet.id}-${malet.id}`}
        bane={bane}
        barn={barnet}
        forelder={malet}
        neste={nesteIVerden(skjerm.bane) === null ? null : () => setSkjerm({ bane: nesteIVerden(skjerm.bane)! })}
        tilbake={() => setSkjerm("baner")}
        ferdig={(stjerner) => {
          const ny = { ...lesFremdrift(), [bane.id]: Math.max(stjerner, lesFremdrift()[bane.id] ?? 0) };
          try {
            localStorage.setItem(NOKKEL, JSON.stringify(ny));
          } catch {}
          setFremdrift(ny);
        }}
      />
    );
  }

  if (skjerm === "baner") {
    return (
      <>
        <button type="button" className="lenke kl-tilbake" onClick={() => setSkjerm("velg")}>
          ← {barnet.navn} til {malet.navn}
        </button>
        {verdener.map((verden) => (
          <section key={verden.id} className="kl-verden">
            <h2 className="kt">{verden.navn}</h2>
            <ol className="kl-baner">
              {verden.baner.map((b, i) => {
                const apen = i === 0 || verden.baner[i - 1]!.id in fremdrift;
                const stjerner = fremdrift[b.id];
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      disabled={!apen}
                      onClick={() => {
                        vekk();
                        setSkjerm({ bane: baner.indexOf(b) });
                      }}
                    >
                      <span className={`kl-nr kl-${verden.id}`}>{i + 1}</span>
                      <span className="kl-banetekst">
                        <b>{b.navn}</b>
                        <small>{apen ? b.beskrivelse : "Klar den forrige banen først"}</small>
                        <span className={`kl-niva kl-niva-${b.niva}`}>{NIVA[b.niva]}</span>
                      </span>
                      <span className="kl-stjerner" aria-label={stjerner === undefined ? "Ikke klart ennå" : `${stjerner} av 3 stjerner`}>
                        {stjerner === undefined ? "" : "★★★".slice(0, stjerner) + "☆☆☆".slice(0, 3 - stjerner)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </>
    );
  }

  const velger = (liste: SpillPerson[], valgt: string, velg: (id: string) => void, bort?: string) => (
    <div className="kl-personer">
      {liste
        .filter((p) => p.id !== bort)
        .map((p) => (
          <button key={p.id} type="button" className="kl-person" aria-pressed={p.id === valgt} onClick={() => velg(p.id)}>
            <AnsiktBilde navn={p.navn} farge={p.farge} url={p.bilde} storrelse={56} />
            <span>{p.navn}</span>
          </button>
        ))}
    </div>
  );

  return (
    <>
      <p className="kt">Hvem skal hjem?</p>
      {velger(somBarn, barn, (id) => {
        setBarn(id);
        if (id === mal) setMal(somMal.find((p) => p.id !== id)?.id ?? "");
      })}
      <p className="kt">Til</p>
      {velger(somMal, malet.id, setMal, barn)}
      {manglerBilde.length > 0 && (
        <p className="dempet liten">
          {manglerBilde.map((p) => p.navn).join(" og ")} har ikke bilde ennå. Legg det til under <Link href="/husstand">Husstanden</Link>.
        </p>
      )}
      <button type="button" className="primar" onClick={() => setSkjerm("baner")}>
        Velg bane
      </button>
    </>
  );
}

function Banen({
  bane,
  barn,
  forelder,
  neste,
  tilbake,
  ferdig,
}: {
  bane: Bane;
  barn: SpillPerson;
  forelder: SpillPerson;
  neste: (() => void) | null;
  tilbake: () => void;
  ferdig: (stjerner: number) => void;
}) {
  const lerret = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>({ stjerner: [false, false, false], dunk: 0 });
  const [resultat, setResultat] = useState<Status | null>(null);
  const [runde, setRunde] = useState(0);
  const [lyd, setLyd] = useState(true);
  const ferdigRef = useRef(ferdig);
  ferdigRef.current = ferdig;

  useEffect(() => {
    if (!lerret.current) return;
    const last = (url: string | null) => {
      if (!url) return null;
      const b = new Image();
      b.src = url;
      return b;
    };
    let spill: Spill | null = null;
    let avbrutt = false;
    void import("./motor").then(({ lagSpill }) => {
      if (avbrutt || !lerret.current) return;
      spill = lagSpill(
        lerret.current,
        bane,
        { barn: { ...barn, bilde: last(barn.bilde) }, forelder: { ...forelder, bilde: last(forelder.bilde) } },
        {
          endret: setStatus,
          ferdig: (s) => {
            setResultat(s);
            ferdigRef.current(s.stjerner.filter(Boolean).length);
          },
        },
      );
    });
    return () => {
      avbrutt = true;
      spill?.stopp();
    };
  }, [bane, barn, forelder, runde]);

  const spillIgjen = () => {
    setResultat(null);
    setStatus({ stjerner: [false, false, false], dunk: 0 });
    setRunde((r) => r + 1);
  };

  // Banen tar hele skjermen, så man slipper å scrolle. Siden bak skal ikke kunne scrolles imens.
  useEffect(() => {
    const html = document.documentElement;
    const for_ = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = for_;
    };
  }, []);

  return (
    <div className="kl-fullskjerm" role="dialog" aria-modal="true" aria-label={`Klemløpet: ${bane.navn}`}>
      <div className="kl-linje">
        <button type="button" className="kl-lukk" onClick={tilbake} aria-label="Tilbake til banene">
          ←
        </button>
        <span className="kl-tittel">{bane.navn}</span>
        <span className="kl-hud" aria-live="polite">
          <span className="kl-hud-stjerner" aria-label={`${status.stjerner.filter(Boolean).length} av 3 stjerner`}>
            {status.stjerner.map((s) => (s ? "★" : "☆")).join("")}
          </span>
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
            setLyd(!lyd);
          }}
        >
          {lyd ? "🔊" : "🔇"}
        </button>
      </div>
      <div className="kl-flate">
        <div className="kl-skjerm">
          <canvas
            ref={lerret}
            onPointerDown={vekk}
            aria-label={`${bane.navn}: dra ${barn.navn} til ${forelder.navn} uten å treffe noe`}
          />
          {resultat && (
            <div className="kl-ferdig">
              <b>Klem!</b>
              <span>
                {resultat.stjerner.filter(Boolean).length} av 3 stjerner · {resultat.dunk} dunk
              </span>
              <div className="kl-knapper">
                {neste && (
                  <button type="button" className="primar" onClick={neste}>
                    Neste bane
                  </button>
                )}
                <button type="button" className={neste ? "sekundar" : "primar"} onClick={spillIgjen}>
                  Spill igjen
                </button>
                {!neste && (
                  <button type="button" className="sekundar" onClick={tilbake}>
                    Banene
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
