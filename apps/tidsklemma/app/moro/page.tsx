import Link from "next/link";
import { Ikon } from "../ikoner";
import { Side } from "../side";
import "./tegnemagi/tegnemagi.css";

/** Morsomme ting for hele familien, som fliser. Tegnemagi er den første. */
const ting = [{ href: "/moro/tegnemagi", navn: "Tegne\nmagi", beskrivelse: "Tegningen din i 3D", ikon: "pensel" as const, farge: "gronn" }];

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
