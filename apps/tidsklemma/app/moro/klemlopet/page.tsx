import { createClient } from "@hjem/db/server";
import { hentAnsikter } from "../../husstand/ansikter";
import { alder, hentPersoner } from "../../husstand/personer";
import { Side } from "../../side";
import { Klemlopet, type SpillPerson } from "./klemlopet";
import "../moro.css";

export default async function KlemlopetSide() {
  const supabase = await createClient();
  const { data: husstander } = await supabase.from("households").select("id");
  const husstand = husstander?.[0]?.id;
  let personer: SpillPerson[] = [];
  if (husstand) {
    const [alle, ansikter] = await Promise.all([hentPersoner(supabase, husstand).catch(() => []), hentAnsikter(supabase, husstand)]);
    personer = alle.map((p) => ({ id: p.id, navn: p.navn, farge: p.farge, alder: alder(p), bilde: ansikter.get(p.id) ?? null }));
  }
  return (
    <Side tittel="Klemløpet" tilbake={{ href: "/moro", navn: "Moro" }}>
      <Klemlopet personer={personer} />
    </Side>
  );
}
