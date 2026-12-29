import Link from "next/link";
import { Ikon } from "../ikoner";
import { Side } from "../side";
import "./moro.css";

/** Morsomme ting for hele familien, som fliser. Klemløpet er den første. */
const ting = [{ href: "/moro/klemlopet", navn: "Klem\nløpet", beskrivelse: "Dra barnet hjem", ikon: "hjerte" as const, farge: "blaa" }];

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
    </Side>
  );
}
