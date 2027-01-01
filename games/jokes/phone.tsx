import { t } from "../../engine/web/i18n.ts";
import { pts, Icon } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { Btn, Choices, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import "./style.css";

export function Phone({ g, room }: GameProps) {
  const v = g.v;
  const joke = (d?: number) => <Btn kind="ghost" onClick={() => void send({ k: "joke", d })}><Icon n="bulb" s={22} /> {t("Hand me a joke for half the points")}</Btn>;
  if (v.kind === "write") {
    if (v.d < 0) return <Waiting g={g} room={room} title={v.of ? t("Jokes delivered") : t("Voting starts soon")} onEdit={v.of ? () => void send({ k: "edit", d: v.mine[v.mine.length - 1].d }) : undefined} />;
    return <><p className="jp-n">{t("Line {n} of {of}", { n: v.n, of: v.of })}</p><h2 className="jp-q">{v.text}</h2><TextAnswer k={g.key + v.d} value={v.draft} onDraft={(text) => void send({ k: "draft", d: v.d, text })} onSend={(text) => send({ k: "send", d: v.d, text })} extra={joke(v.d)} /></>;
  }
  if (v.kind === "fwrite") {
    if (v.done) return <Waiting g={g} room={room} onEdit={() => void send({ k: "edit" })} />;
    return <><p className="jp-n">{t("Final")}</p><h2 className="jp-q">{v.text}</h2><TextAnswer k={g.key} value={v.draft} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })} extra={joke()} /></>;
  }
  if (v.kind === "vote" && v.mine) return <LookUp title={t("Your duel is on the screen")} sub={t("Poker face, the others are deciding")} />;
  if (v.kind === "vote" || v.kind === "fvote") return <><p className="jp-n">{t("Which is funnier?")}</p><h2 className="jp-q">{v.text}</h2><Choices items={v.cards.map((c: any) => ({ id: c.id, label: c.text }))} picked={v.picked} onPick={(id) => send({ v: id })} /></>;
  if (v.gain > 0) return <LookUp title={`+${pts(v.gain)}`} sub={t("The crowd goes wild")} />;
  return <LookUp />;
}
