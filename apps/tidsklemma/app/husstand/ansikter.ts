import type { createClient } from "@hjem/db/server";

type Klient = Awaited<ReturnType<typeof createClient>>;

/** Lagringsplassen i Supabase Storage med ansiktsbildene. Én fil per person: `<husstand>/<person>.jpg`. */
export const BOTTE = "ansikter";

export const ansiktSti = (husstand: string, person: string) => `${husstand}/${person}.jpg`;

/**
 * Lenker til ansiktsbildene i husstanden, per person. Lenkene utløper etter en time. Mangler lagringsplassen
 * (SQL-en er ikke kjørt ennå) eller noe annet feiler, blir det bare ingen bilder.
 */
export async function hentAnsikter(supabase: Klient, husstand: string): Promise<Map<string, string>> {
  const ut = new Map<string, string>();
  const { data: filer, error } = await supabase.storage.from(BOTTE).list(husstand, { limit: 200 });
  if (error || !filer?.length) return ut;
  const personer = filer.map((f) => f.name.match(/^([0-9a-f-]{36})\.jpg$/)?.[1]).filter((p): p is string => !!p);
  if (!personer.length) return ut;
  const { data: lenker } = await supabase.storage.from(BOTTE).createSignedUrls(
    personer.map((p) => ansiktSti(husstand, p)),
    3600,
  );
  lenker?.forEach((l, i) => {
    if (l.signedUrl && !l.error) ut.set(personer[i]!, l.signedUrl);
  });
  return ut;
}
