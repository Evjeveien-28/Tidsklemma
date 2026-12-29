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
  return alle.find((v) => /^(nb|no|nn)\b/i.test(v.lang)) ?? alle.find((v) => /^(da|sv)\b/i.test(v.lang)) ?? null;
}

if (typeof speechSynthesis !== "undefined") speechSynthesis.addEventListener?.("voiceschanged", () => (stemme = finnStemme()));

/** Si noe høyt. Det som sies fra før, avbrytes, med mindre `ko` er satt. */
export function si(tekst: string, ko = false) {
  if (!erLydPa() || typeof speechSynthesis === "undefined") return;
  stemme ??= finnStemme();
  const u = new SpeechSynthesisUtterance(tekst);
  u.lang = stemme?.lang ?? "nb-NO";
  if (stemme) u.voice = stemme;
  u.rate = 0.95;
  u.pitch = 1.15;
  if (!ko) speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

export const TALLORD = ["null", "én", "to", "tre", "fire", "fem", "seks", "sju", "åtte", "ni", "ti"];
