/**
 * Opplesning på norsk med nettleserens egen stemme, for barn som ikke kan lese ennå. Stemmen varierer fra
 * telefon til telefon, og noen har ingen norsk stemme: da prøver vi dansk eller svensk, og ellers er det stille.
 * Teksten vises alltid på skjermen også. Slås av sammen med lyden.
 */
import { erLydPa } from "./lyd";

let stemme: SpeechSynthesisVoice | null = null;

function finnStemme() {
  if (typeof speechSynthesis === "undefined") return null;
  const alle = speechSynthesis.getVoices();
  // Henrik er familiens valg. De bedre stemmene heter noe med «Premium», «Enhanced», «Forbedret», «Natural»
  // eller «Neural», og de velges foran de vanlige. Rekkefølgen er altså forbedret Henrik, en annen forbedret
  // stemme, vanlige Henrik og til slutt den første norske.
  const god = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|forbedret|natural|neural/i.test(v.name) ? 0 : 2) + (/henrik/i.test(v.name) ? 0 : 1);
  const beste = (re: RegExp) => alle.filter((v) => re.test(v.lang)).sort((a, b) => god(a) - god(b))[0];
  return beste(/^(nb|no|nn)\b/i) ?? beste(/^(da|sv)\b/i) ?? null;
}

if (typeof speechSynthesis !== "undefined") speechSynthesis.addEventListener?.("voiceschanged", () => (stemme = finnStemme()));

/** Si noe høyt. Det som sies fra før, avbrytes, med mindre `ko` er satt. */
export function si(tekst: string, ko = false): SpeechSynthesisUtterance | null {
  if (!erLydPa() || typeof speechSynthesis === "undefined") return null;
  stemme ??= finnStemme();
  const u = new SpeechSynthesisUtterance(tekst);
  u.lang = stemme?.lang ?? "nb-NO";
  if (stemme) u.voice = stemme;
  u.rate = 0.95;
  u.pitch = 1.15;
  if (!ko) speechSynthesis.cancel();
  speechSynthesis.speak(u);
  return u;
}

/** Si noe og vent til det er sagt. Er lyden av eller stemmen tregt ute, går det videre etter en stund likevel. */
export function siOgVent(tekst: string): Promise<void> {
  return new Promise((ferdig) => {
    const u = si(tekst);
    let gjort = false;
    const slutt = () => {
      if (!gjort) (gjort = true), ferdig();
    };
    if (u) (u.onend = slutt), (u.onerror = slutt);
    setTimeout(slutt, u ? 1200 + tekst.length * 90 : 650);
  });
}

export const TALLORD = ["null", "én", "to", "tre", "fire", "fem", "seks", "sju", "åtte", "ni", "ti"];
