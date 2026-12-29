import { createClient } from "@hjem/db/server";
import { hentAnsikter } from "../../husstand/ansikter";
import { alder, hentPersoner } from "../../husstand/personer";
import { Side } from "../../side";
import type { SpillPerson } from "../klemlopet/klemlopet";
import "../moro.css";
import { Dinoritt } from "./dinoritt";

export default async function DinorittSide() {
  const supabase = await createClient();
  const { data: husstander } = await supabase.from("households").select("id");
  const husstand = husstander?.[0]?.id;
  let personer: SpillPerson[] = [];
  if (husstand) {
    const [alle, ansikter] = await Promise.all([hentPersoner(supabase, husstand).catch(() => []), hentAnsikter(supabase, husstand)]);
    personer = alle.map((p) => ({ id: p.id, navn: p.navn, farge: p.farge, alder: alder(p), bilde: ansikter.get(p.id) ?? null }));
  }
  return (
    <Side tittel="Dinoritt" tilbake={{ href: "/moro", navn: "Moro" }}>
      <Dinoritt personer={personer} />
    </Side>
  );
}
