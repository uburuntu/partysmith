// The big screen, always 1920 x 1080: it is scaled as a whole.
import { t } from "partysmith/engine/web/i18n.ts";
import { Avatar, find, Fit, type GameProps } from "partysmith/engine/web/ui/common.tsx";
import { sfx, useStage } from "partysmith/engine/web/tv/kit.tsx";
import "./style.css";

export function Tv({ g, room }: GameProps) {
  const v = g.v, over = g.phase === "answer";
  // The answer comes in steps: the stamp, the story, the faces. `step` counts them.
  const step = useStage(over ? [900, 2200, 3000] : [], g.key, (i) => sfx(i === 1 ? "boom" : i === 2 ? "slide" : "pop"));
  return <div className="tr" key={v.n}>
    <p className="tr-n">{t("Story {n} of {of}", { n: v.n, of: v.of })}</p>
    <div className="tr-page">
      <Fit max={96} min={44} className="tr-text">{v.text}</Fit>
      {over && step >= 1 && <b className={`tr-stamp ${v.yes ? "tr-yes" : "tr-no"}`}>{v.yes ? t("True") : t("Nope")}</b>}
    </div>
    <p className="tr-story">{over ? step >= 2 && v.story : t("Did it happen? Answer on your phone")}</p>
    <div className="tr-faces">{over && step >= 3 && v.right.map((id: string) => <Avatar key={id} p={find(room, id)} size={v.right.length > 14 ? 64 : 88} />)}</div>
  </div>;
}
