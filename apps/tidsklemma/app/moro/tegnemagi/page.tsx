import { Side } from "../../side";
import { Tegnemagi } from "./tegnemagi";
import "./tegnemagi.css";

export default function TegnemagiSide() {
  return (
    <Side tittel="Tegnemagi" tilbake={{ href: "/moro", navn: "Moro" }}>
      <Tegnemagi />
    </Side>
  );
}
