"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@hjem/db/server";
import { BOTTE, ansiktSti } from "./ansikter";
import { FARGER, hentPersoner, ledigFarge, rensNavn } from "./personer";

export async function inviter(formData: FormData) {
  const husstand = String(formData.get("husstand") ?? "");
  const email = String(formData.get("email") ?? "").trim();
  if (!husstand || !email) redirect("/husstand?feil=1");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("inviter_til_husstand", { hid: husstand, epost: email });
  if (error) redirect("/husstand?feil=1");

  revalidatePath("/husstand");
  redirect(`/husstand?${data === "medlem" ? "lagt-til" : "invitert"}=${encodeURIComponent(email.toLowerCase())}`);
}

export async function trekkTilbake(formData: FormData) {
  const husstand = String(formData.get("husstand") ?? "");
  const email = String(formData.get("email") ?? "");

  const supabase = await createClient();
  await supabase.from("household_invitations").delete().eq("household_id", husstand).eq("email", email);

  revalidatePath("/husstand");
  redirect("/husstand");
}

/** Personer uten app, f.eks. barn. Fargen blir den første ledige. */
export async function leggTilPerson(formData: FormData) {
  const husstand = String(formData.get("husstand") ?? "");
  const navn = rensNavn(formData.get("navn"));
  if (!husstand || !navn) redirect("/husstand?feil=person");

  const supabase = await createClient();
  let farge: string;
  try {
    farge = ledigFarge(await hentPersoner(supabase, husstand));
  } catch {
    redirect("/husstand?feil=person");
  }
  const { error } = await supabase.from("household_people").insert({ household_id: husstand, navn, farge });
  if (error) redirect("/husstand?feil=person");

  revalidatePath("/husstand");
  redirect("/husstand");
}

export async function endrePerson(formData: FormData) {
  const id = String(formData.get("person") ?? "");
  const farge = String(formData.get("farge") ?? "");
  const navn = rensNavn(formData.get("navn"));
  const ar = Number(formData.get("fodselsar"));
  const fodselsar = Number.isInteger(ar) && ar >= 1900 && ar <= new Date().getFullYear() ? ar : null;
  if (!FARGER.some((f) => f.hex === farge)) redirect(`/husstand/person/${id}?feil=1`);

  const supabase = await createClient();
  const [{ data: person }, { data: meg }] = await Promise.all([
    supabase.from("household_people").select("user_id").eq("id", id).maybeSingle(),
    supabase.auth.getClaims(),
  ]);
  if (!person) redirect("/husstand");
  const erMeg = person.user_id !== null && person.user_id === meg?.claims.sub;
  // Navnet til de med app settes av dem selv, og følger fornavnet deres.
  const kanEndreNavn = person.user_id === null || erMeg;
  if (kanEndreNavn && !navn) redirect(`/husstand/person/${id}?feil=1`);

  const { error } = await supabase
    .from("household_people")
    .update(kanEndreNavn ? { navn, farge, fodselsar } : { farge, fodselsar })
    .eq("id", id);
  if (error) redirect(`/husstand/person/${id}?feil=1`);
  if (erMeg) {
    await supabase.auth.updateUser({ data: { fornavn: navn } });
    await supabase.auth.refreshSession();
  }

  revalidatePath("/", "layout");
  redirect("/husstand");
}

export async function slettPerson(formData: FormData) {
  const id = String(formData.get("person") ?? "");
  const supabase = await createClient();
  // Reglene i databasen tillater bare å slette personer uten app.
  const { data: slettet } = await supabase.from("household_people").delete().eq("id", id).is("user_id", null).select("household_id");
  const husstand = slettet?.[0]?.household_id;
  if (husstand) await supabase.storage.from(BOTTE).remove([ansiktSti(husstand, id)]);
  revalidatePath("/husstand");
  redirect("/husstand");
}

/**
 * Lagre ansiktsbildet til en person. Bildet er allerede beskåret og gjort lite på telefonen (kvadratisk JPEG).
 * Gir en feilmelding tilbake i stedet for å sende brukeren videre, så bildet kan lastes opp fra en dialog.
 */
export async function lagreAnsikt(formData: FormData): Promise<{ feil?: string }> {
  const id = String(formData.get("person") ?? "");
  const bilde = formData.get("bilde");
  if (!/^[0-9a-f-]{36}$/.test(id) || !(bilde instanceof Blob)) return { feil: "Fant ikke bildet." };
  if (bilde.type !== "image/jpeg" || bilde.size > 256 * 1024) return { feil: "Bildet er for stort." };

  const supabase = await createClient();
  const { data: person } = await supabase.from("household_people").select("household_id").eq("id", id).maybeSingle();
  if (!person) return { feil: "Fant ikke personen." };
  const { error } = await supabase.storage
    .from(BOTTE)
    .upload(ansiktSti(person.household_id, id), bilde, { contentType: "image/jpeg", upsert: true, cacheControl: "3600" });
  if (error) return { feil: "Det gikk ikke å lagre bildet. Er SQL-en for ansikter kjørt?" };

  revalidatePath("/husstand", "layout");
  revalidatePath("/moro", "layout");
  return {};
}

export async function slettAnsikt(formData: FormData) {
  const id = String(formData.get("person") ?? "");
  const supabase = await createClient();
  const { data: person } = await supabase.from("household_people").select("household_id").eq("id", id).maybeSingle();
  if (person) await supabase.storage.from(BOTTE).remove([ansiktSti(person.household_id, id)]);
  revalidatePath("/husstand", "layout");
  revalidatePath("/moro", "layout");
  redirect(`/husstand/person/${id}`);
}
