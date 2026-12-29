import { createClient } from "@hjem/db/server";
import { hentPersoner } from "../../husstand/personer";
import { Side } from "../../side";
import "../moro.css";
import { Bokstavdyrene } from "./bokstavdyrene";

/** Fornavnene i husstanden, med store bokstaver, til Navnetoget. Navn med tegn som ikke er bokstaver, hoppes over. */
export default async function BokstavdyreneSide() {
  const supabase = await createClient();
  const { data: husstander } = await supabase.from("households").select("id");
  const husstand = husstander?.[0]?.id;
  const personer = husstand ? await hentPersoner(supabase, husstand).catch(() => []) : [];
  const navn = [...new Set(personer.map((p) => (p.navn.trim().split(/\s+/)[0] ?? "").toLocaleUpperCase("nb")))].filter((n) => /^[A-ZÆØÅ]{2,9}$/.test(n));
  return (
    <Side tittel="Bokstavdyrene" tilbake={{ href: "/moro", navn: "Moro" }}>
      <Bokstavdyrene navn={navn} />
    </Side>
  );
}
