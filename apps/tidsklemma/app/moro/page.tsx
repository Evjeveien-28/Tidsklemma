import Link from "next/link";
import { Ikon } from "../ikoner";
import { Side } from "../side";
import "./moro.css";
import { Stemmevelger } from "./stemmevelger";

/** Morsomme ting for hele familien, som fliser. */
const ting = [
  { href: "/moro/klemlopet", navn: "Klem\nløpet", beskrivelse: "Dra barnet hjem", ikon: "hjerte" as const, farge: "blaa" },
  { href: "/moro/mat-dinosauren", navn: "Mat dino\u00adsauren", beskrivelse: "Tell maten", ikon: "dino" as const, farge: "gronn" },
  { href: "/moro/bokstavdyrene", navn: "Bokstav\u00addyrene", beskrivelse: "Lær bokstavene", ikon: "bokstav" as const, farge: "brun" },
  { href: "/moro/dinoritt", navn: "Dino\u00adritt", beskrivelse: "Hopp over alt", ikon: "dino" as const, farge: "blaa" },
];

export default function Moro() {
  return (
    <Side tittel="Moro" tilbake={{ href: "/", navn: "Tilbake" }}>
      <div className="rutenett">
        {ting.map((t) => (
          <Link key={t.href} href={t.href} className={`flis flis-${t.farge}`}>
            <span className="ikon">
              <Ikon navn={t.ikon} storrelse={30} />
            </span>
            <b>{t.navn}</b>
            <small>{t.beskrivelse}</small>
          </Link>
        ))}
        <div className="flis flis-krem moro-snart" aria-hidden="true">
          <b>Mer kommer</b>
          <small>Har du en idé?</small>
        </div>
      </div>
      <Stemmevelger />
    </Side>
  );
}
