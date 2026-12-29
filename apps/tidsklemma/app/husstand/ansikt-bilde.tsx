import "./ansikt.css";

/** Ansiktet til en person: bildet i en sirkel, eller forbokstaven på personens farge når det ikke er noe bilde. */
export function AnsiktBilde({ navn, farge, url, storrelse = 40 }: { navn: string; farge: string; url?: string | null; storrelse?: number }) {
  const stil = { width: storrelse, height: storrelse, fontSize: storrelse * 0.45, background: farge };
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- lenke som utløper, fra Supabase Storage
    <img src={url} alt="" className="ansikt-bilde" style={stil} />
  ) : (
    <span className="ansikt-bilde ansikt-tom" style={stil} aria-hidden="true">
      {navn.trim().charAt(0).toUpperCase()}
    </span>
  );
}
