import { Side } from "../../side";
import "../moro.css";
import { MatDinosauren } from "./mat-dinosauren";

export default function MatDinosaurenSide() {
  return (
    <Side tittel="Mat dinosauren" tilbake={{ href: "/moro", navn: "Moro" }}>
      <MatDinosauren />
    </Side>
  );
}
