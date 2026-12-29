/**
 * En dinosaur sett forfra, som SVG: stor munn som åpner seg når maten kommer nær, øyne som følger maten, og en
 * grønn sky når den promper. Tre arter, med hver sin farge og pynt.
 */
import type { CSSProperties, Ref } from "react";

export type Art = "rex" | "trixi" | "lulu";

export const ARTER: Record<Art, { navn: string; kropp: string; mage: string; mork: string; mat: string; matNavn: [string, string] }> = {
  rex: { navn: "Rex", kropp: "#5cb85c", mage: "#c7e8a0", mork: "#3d8b3d", mat: "🍖", matNavn: ["kjøttbein", "kjøttbein"] },
  trixi: { navn: "Trixi", kropp: "#8e7ce0", mage: "#e3dcff", mork: "#6a58c0", mat: "🍓", matNavn: ["jordbær", "jordbær"] },
  lulu: { navn: "Lulu", kropp: "#6fb3c9", mage: "#d2eef5", mork: "#4a8ea5", mat: "🍃", matNavn: ["blad", "blader"] },
};

export function Dino({
  art,
  munn,
  blikk,
  tygger,
  glad,
  prompe,
  munnRef,
}: {
  art: Art;
  /** 0 er lukket, 1 er vidåpen. */
  munn: number;
  /** Hvor øynene ser, fra -1 til 1 i hver retning. */
  blikk: { x: number; y: number };
  tygger: boolean;
  glad: boolean;
  prompe: boolean;
  munnRef?: Ref<SVGGElement>;
}) {
  const a = ARTER[art];
  const hodeY = art === "lulu" ? 46 : 84;
  const hodeR = art === "lulu" ? 40 : 52;
  const lukket = munn < 0.05 && !tygger;
  const px = blikk.x * 5, py = blikk.y * 5;
  const apen = Math.max(0.12, munn);
  return (
    <svg viewBox="0 0 200 230" className={`md-dino${glad ? " glad" : ""}${tygger ? " tygger" : ""}`} aria-hidden="true">
      {/* Halen stikker fram bak kroppen */}
      <path d="M150 190 Q190 185 196 150 Q180 178 140 172 Z" fill={a.mork} />
      <g className="md-kropp">
        <ellipse cx="70" cy="214" rx="24" ry="12" fill={a.mork} />
        <ellipse cx="130" cy="214" rx="24" ry="12" fill={a.mork} />
        <ellipse cx="100" cy="160" rx="64" ry="56" fill={a.kropp} />
        <ellipse cx="100" cy="170" rx="40" ry="36" fill={a.mage} />
        <path d="M76 160 Q100 166 124 160 M80 176 Q100 182 120 176 M86 192 Q100 197 114 192" stroke={a.kropp} strokeWidth="3" fill="none" opacity="0.5" />
        <ellipse cx="42" cy="150" rx="11" ry="18" fill={a.kropp} transform="rotate(25 42 150)" />
        <ellipse cx="158" cy="150" rx="11" ry="18" fill={a.kropp} transform="rotate(-25 158 150)" />
        {art === "lulu" && (
          <>
            <rect x="82" y="50" width="36" height="84" rx="18" fill={a.kropp} />
            <path d="M88 76 Q100 80 112 76 M88 96 Q100 100 112 96" stroke={a.mork} strokeWidth="3" fill="none" opacity="0.4" />
            <circle cx="70" cy="150" r="7" fill={a.mage} />
            <circle cx="132" cy="140" r="5" fill={a.mage} />
            <circle cx="122" cy="186" r="6" fill={a.mage} />
          </>
        )}
      </g>
      <g className="md-hode">
        {art === "trixi" && (
          <>
            <circle cx="100" cy={hodeY - 6} r="74" fill="#b8abf2" />
            {Array.from({ length: 9 }, (_, i) => {
              const v = Math.PI + (i / 8) * Math.PI;
              return <circle key={i} cx={100 + Math.cos(v) * 72} cy={hodeY - 6 + Math.sin(v) * 72} r="10" fill="#b8abf2" />;
            })}
          </>
        )}
        <circle cx="100" cy={hodeY} r={hodeR} fill={a.kropp} />
        {art === "rex" &&
          [70, 90, 110, 130].map((x, i) => <path key={x} d={`M${x - 9} ${hodeY - hodeR + 8 + Math.abs(i - 1.5) * 4} L${x} ${hodeY - hodeR - 10 + Math.abs(i - 1.5) * 4} L${x + 9} ${hodeY - hodeR + 8 + Math.abs(i - 1.5) * 4} Z`} fill={a.mork} />)}
        {art === "trixi" && (
          <>
            <path d={`M70 ${hodeY - 30} L58 ${hodeY - 66} L84 ${hodeY - 38} Z`} fill="#fff3d6" />
            <path d={`M130 ${hodeY - 30} L142 ${hodeY - 66} L116 ${hodeY - 38} Z`} fill="#fff3d6" />
            <path d={`M93 ${hodeY + 4} L100 ${hodeY - 16} L107 ${hodeY + 4} Z`} fill="#fff3d6" />
          </>
        )}
        {art === "lulu" && <circle cx="100" cy={hodeY - hodeR + 4} r="8" fill={a.mage} />}
        {/* Øynene, som følger maten */}
        {[-22, 22].map((ox) => (
          <g key={ox}>
            <circle cx={100 + ox} cy={hodeY - 12} r="15" fill="#fff" />
            <circle className="md-pupill" cx={100 + ox + px} cy={hodeY - 12 + py} r={glad ? 0 : 7.5} fill="#221c45" />
            {glad && <path d={`M${88 + ox} ${hodeY - 10} Q${100 + ox} ${hodeY - 24} ${112 + ox} ${hodeY - 10}`} stroke="#221c45" strokeWidth="4" fill="none" strokeLinecap="round" />}
            <circle cx={100 + ox + px + 2.5} cy={hodeY - 15 + py} r={glad ? 0 : 2.5} fill="#fff" />
          </g>
        ))}
        <circle cx="66" cy={hodeY + 14} r="8" fill="#ff8fa3" opacity={prompe ? 0.9 : 0.45} />
        <circle cx="134" cy={hodeY + 14} r="8" fill="#ff8fa3" opacity={prompe ? 0.9 : 0.45} />
        {/* Munnen */}
        {lukket && <path d={`M80 ${hodeY + 18} Q100 ${hodeY + (glad ? 40 : 32)} 120 ${hodeY + 18}`} stroke="#5a1f2a" strokeWidth="5" fill={glad ? "#5a1f2a" : "none"} strokeLinecap="round" />}
        <g ref={munnRef} className="md-munn" style={{ "--apen": apen, opacity: lukket ? 0 : 1 } as CSSProperties}>
          <ellipse cx="100" cy={hodeY + 22} rx="28" ry="24" fill="#5a1f2a" />
          <ellipse cx="100" cy={hodeY + 36} rx="16" ry="9" fill="#ff7a93" />
          {art === "rex" && [86, 100, 114].map((x) => <path key={x} d={`M${x - 5} ${hodeY + 1} L${x} ${hodeY + 11} L${x + 5} ${hodeY + 1} Z`} fill="#fff" />)}
        </g>
      </g>
      {prompe && (
        <g className="md-prompesky">
          <circle cx="170" cy="200" r="16" fill="#a8d672" />
          <circle cx="186" cy="186" r="12" fill="#bde08f" />
          <circle cx="160" cy="184" r="10" fill="#c9e7a3" />
        </g>
      )}
    </svg>
  );
}
