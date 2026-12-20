"use client";

import { useEffect, useRef, useState } from "react";
import type { Animasjon, Scene } from "./figur3d";
import { klippUt, type Utklipp } from "./klipp";
import { settLyd, vekk } from "./lyd";

const ANIMASJONER: { navn: Animasjon; tekst: string }[] = [
  { navn: "hopp", tekst: "Hopp" },
  { navn: "gele", tekst: "Gelé" },
  { navn: "dans", tekst: "Dans" },
  { navn: "ga", tekst: "Gå" },
  { navn: "fly", tekst: "Fly" },
  { navn: "puff", tekst: "Puff!" },
];

/** Bildet, skalert ned så det går fort å klippe ut (og snudd riktig, om telefonen holdt det på skrå). */
async function lesBilde(fil: File, maks = 520): Promise<HTMLCanvasElement> {
  const bilde = await createImageBitmap(fil, { imageOrientation: "from-image" });
  const s = Math.min(1, maks / Math.max(bilde.width, bilde.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bilde.width * s);
  c.height = Math.round(bilde.height * s);
  c.getContext("2d")!.drawImage(bilde, 0, 0, c.width, c.height);
  bilde.close();
  return c;
}

/** Ta bilde av en tegning, og se den som en 3D-figur som hopper, danser og flyr. Alt skjer på telefonen. */
export function Tegnemagi() {
  const lerret = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const [tilstand, setTilstand] = useState<"start" | "jobber" | "feil" | "klar">("start");
  const [figur, setFigur] = useState<{ bilde: HTMLCanvasElement; utklipp: Utklipp } | null>(null);
  const [animasjon, setAnimasjon] = useState<Animasjon>("hopp");
  const [lyd, setLyd] = useState(true);
  // Øyne og munn er på fra start (morsomst på kruseduller). Tegningen har kanskje et ansikt fra før, så det kan skrus av.
  const [ansikt, setAnsikt] = useState(true);
  const ansiktRef = useRef(ansikt);
  ansiktRef.current = ansikt;

  const nyttBilde = async (fil: File | undefined) => {
    if (!fil) return;
    setTilstand("jobber");
    try {
      const bilde = await lesBilde(fil);
      const utklipp = klippUt(bilde.getContext("2d")!.getImageData(0, 0, bilde.width, bilde.height));
      if (!utklipp) return setTilstand("feil");
      setAnimasjon("hopp");
      setFigur({ bilde, utklipp });
      setTilstand("klar");
    } catch {
      setTilstand("feil");
    }
  };

  // 3D-figuren lages når det er et utklipp, og ryddes bort når et nytt bilde kommer.
  useEffect(() => {
    if (!figur || !lerret.current) return;
    let avbrutt = false;
    void import("./figur3d").then(({ lagScene }) => {
      if (avbrutt || !lerret.current) return;
      scene.current = lagScene(lerret.current, figur.bilde, figur.utklipp);
      scene.current.visAnsikt(ansiktRef.current);
    });
    return () => {
      avbrutt = true;
      scene.current?.stopp();
      scene.current = null;
    };
  }, [figur]);

  const velg = (a: Animasjon) => {
    vekk();
    setAnimasjon(a);
    scene.current?.animer(a);
  };

  const fil = (tekst: string, primar: boolean) => (
    <label className={primar ? "primar tm-knapp" : "sekundar tm-knapp"}>
      {tekst}
      <input type="file" accept="image/*" className="visuelt-skjult" onChange={(e) => void nyttBilde(e.target.files?.[0])} />
    </label>
  );

  return (
    <>
      {tilstand !== "klar" && (
        <div className="kort tm-start">
          {tilstand === "jobber" ? (
            <p className="kt" role="status">
              Tryller …
            </p>
          ) : (
            <>
              <p className="kt">{tilstand === "feil" ? "Fant ingen tegning" : "Ta bilde av en tegning"}</p>
              <p className="dempet">
                {tilstand === "feil"
                  ? "Prøv igjen med bildet tatt rett ovenfra, i godt lys. Legg arket på et mørkere underlag, eller gå så nær at arket fyller hele bildet."
                  : "Ta bildet rett ovenfra, i godt lys. Det går fint at bordet syns rundt arket, men et hvitt ark på et hvitt bord er vanskelig. Tydelige streker blir best."}
              </p>
              {fil(tilstand === "feil" ? "Prøv et nytt bilde" : "Ta bilde", true)}
            </>
          )}
        </div>
      )}

      {tilstand === "klar" && (
        <>
          <div className="tm-scene">
            <canvas
              ref={lerret}
              className="tm-lerret"
              aria-label="Tegningen som 3D-figur. Trykk på den, eller dra for å snu den."
              onPointerDown={vekk}
            />
            <button
              type="button"
              className="tm-lyd"
              aria-pressed={lyd}
              aria-label={lyd ? "Skru av lyden" : "Skru på lyden"}
              onClick={() => {
                vekk();
                settLyd(!lyd);
                setLyd(!lyd);
              }}
            >
              {lyd ? "🔊" : "🔇"}
            </button>
            <button
              type="button"
              className="tm-lyd tm-ansikt"
              aria-pressed={ansikt}
              aria-label={ansikt ? "Ta bort øynene" : "Sett på øyne"}
              onClick={() => {
                scene.current?.visAnsikt(!ansikt);
                setAnsikt(!ansikt);
              }}
            >
              👀
            </button>
          </div>
          <div className="tm-valg" role="group" aria-label="Animasjon">
            {ANIMASJONER.map((a) => (
              <button key={a.navn} type="button" aria-pressed={animasjon === a.navn} onClick={() => velg(a.navn)}>
                {a.tekst}
              </button>
            ))}
          </div>
          <p className="dempet liten" style={{ textAlign: "center" }}>
            Trykk på figuren! Dra for å snu den. Bildet blir bare på telefonen.
          </p>
          {fil("Ny tegning", false)}
        </>
      )}
    </>
  );
}
