"use client";

/**
 * Velg hvilken stemme spillene i Moro leser opp med. Viser stemmene telefonen faktisk gir appen, så man kan se
 * om en nedlastet stemme (som Henrik (Forbedret)) er med. Valget lagres bare på denne telefonen.
 */
import { useEffect, useState } from "react";
import { settLyd, vekk } from "./lyd";
import { si, stemmer, valgtStemme, velgStemme } from "./tale";

export function Stemmevelger() {
  const [apen, setApen] = useState(false);
  const [liste, setListe] = useState<SpeechSynthesisVoice[]>([]);
  const [valgt, setValgt] = useState<string | null>(null);
  const [alle, setAlle] = useState(false);

  useEffect(() => {
    setValgt(valgtStemme());
    if (typeof speechSynthesis === "undefined") return;
    const oppdater = () => setListe(stemmer());
    oppdater();
    speechSynthesis.addEventListener?.("voiceschanged", oppdater);
    return () => speechSynthesis.removeEventListener?.("voiceschanged", oppdater);
  }, []);

  const norske = liste.filter((v) => /^(nb|no|nn)\b/i.test(v.lang));
  const vis = alle ? liste : norske.length ? norske : liste.filter((v) => /^(da|sv)\b/i.test(v.lang));

  const prov = (uri: string | null, navn: string) => {
    vekk();
    settLyd(true);
    velgStemme(uri);
    setValgt(uri);
    si(`Hei! Jeg er ${navn}. S som i slange. Sssss!`);
  };

  return (
    <section className="moro-stemme">
      <button type="button" className="lenke" aria-expanded={apen} onClick={() => setApen(!apen)}>
        Stemme {apen ? "▴" : "▾"}
      </button>
      {apen && (
        <div className="kort">
          <p className="dempet liten">
            Dette er stemmene telefonen gir appen. Trykk for å høre og velge. Mangler en stemme du har lastet ned, lukk appen helt og åpne den
            igjen. Finnes den fortsatt ikke, slipper ikke telefonen nettsider til den.
          </p>
          <div className="moro-stemmer" role="radiogroup" aria-label="Stemme">
            <button type="button" role="radio" aria-checked={valgt === null} onClick={() => prov(null, "automatisk valgt")}>
              <b>Automatisk</b>
              <small>Appen velger den beste norske</small>
            </button>
            {vis.map((v) => (
              <button key={v.voiceURI} type="button" role="radio" aria-checked={valgt === v.voiceURI} onClick={() => prov(v.voiceURI, v.name.replace(/\s*\(.*\)$/, ""))}>
                <b>{v.name}</b>
                <small>
                  {v.lang}
                  {v.localService ? "" : " · på nett"}
                </small>
              </button>
            ))}
          </div>
          {liste.length === 0 && <p className="dempet liten">Telefonen har ikke vist noen stemmer ennå.</p>}
          {!alle && liste.length > vis.length && (
            <button type="button" className="lenke" onClick={() => setAlle(true)}>
              Vis alle {liste.length} stemmene
            </button>
          )}
        </div>
      )}
    </section>
  );
}
