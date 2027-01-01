import { t } from "../../engine/web/i18n.ts";
import { Icon, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { Btn, Choices, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import { Gap, glue } from "./gap.tsx";
import "./style.css";

const Fact = ({ v, fill, top }: { v: any; fill?: string; top?: string }) => <><p className="lp-n"><span>{top ?? (v.final ? t("Last page, double points") : t("Story {n} of {of}", { n: v.n, of: v.of }))}</span></p><h2 className="lp-q"><Gap text={v.text} fill={fill} /></h2></>;

export function Phone({ g, room }: GameProps) {
  const v = g.v;
  if (v.kind === "write") {
    if (v.done) return <Waiting g={g} room={room} title={t("Your lie has gone to print")} onEdit={() => void send({ k: "edit" })}><p className="lp-mine">{v.draft}</p></Waiting>;
    return <div className="lp-write"><Fact v={v} /><TextAnswer k={g.key} value={v.draft} max={40} placeholder={t("Your lie")} label={t("Print it!")} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })}
      extra={<><p className="lp-form">{t("Needed: {form}", { form: v.form })}</p><Btn kind="ghost" onClick={() => void send({ k: "lie" })}><Icon n="bulb" s={22} /> {t("Hand me a lie for half the points")}</Btn></>} /></div>;
  }
  if (v.kind === "vote") return <div className="lp-vote"><Fact v={v} top={v.final ? t("Where's the truth? Double points") : t("Which one is true?")} /><Choices items={v.cards.map((c: any) => ({ id: String(c.id), label: <span className="lp-opt"><b className="lp-num">{c.id + 1}</b><span>{glue(c.text)}</span></span>, off: c.mine, note: c.mine ? t("your lie") : undefined }))} picked={v.picked === null ? null : String(v.picked)} onPick={(id) => send({ v: Number(id) })} /></div>;
  if (v.kind === "lies") return <LookUp title={t("Who believed whom?")} sub={t("Lies are being exposed on the big screen")} />;
  if (v.kind !== "reveal") return <LookUp />;
  const did = [v.found && t("You found the truth"), v.fooled > 0 && t("You fooled {n} {n|person|people}", { n: v.fooled })].filter(Boolean).join(". ");
  return <div className="lp-end"><Fact v={v} fill={v.truth} /><p className="lp-gain">{v.gain > 0 ? `+${pts(v.gain)}` : t("No points")}</p><p className="lp-did">{did || t("It happens, those were good lies")}</p></div>;
}
