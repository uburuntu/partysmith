import { t } from "partysmith/engine/web/i18n.ts";
import { pts, type GameProps } from "partysmith/engine/web/ui/common.tsx";
import { Choices, LookUp, send } from "partysmith/engine/web/phone/kit.tsx";
import "./style.css";

export function Phone({ g }: GameProps) {
  const v = g.v;
  if (v.kind !== "ask") return <LookUp key={g.key} sub={v.gain ? `+${pts(v.gain)}` : undefined} />;
  return <div className="tr-ask" key={g.key}>
    <h2>{v.text}</h2>
    <Choices picked={v.mine} onPick={(id) => send({ yes: id === "true" })} items={[{ id: "true", label: t("It happened") }, { id: "false", label: t("Never happened") }]} />
  </div>;
}
