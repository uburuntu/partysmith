import { t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import { Avatar, find, Fit, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { Btn, feel, Choices, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import "./style.css";

/** Looks the same from across the table whoever you are. */
function Secret({ v }: { v: any }) {
  return <div className="sp-card"><span>{v.spy ? t("You are the impostor") : t("The secret word")}</span><Fit max={38} min={20}>{v.spy ? t("You don't know the word") : v.word}</Fit></div>;
}
function Result({ g }: Pick<GameProps, "g">) {
  const v = g.v, [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => { set(true); if (v.gain) feel("good"); }, 1500); return () => clearTimeout(t); }, []);
  if (!on) return <LookUp />;
  return v.gain ? <LookUp title={`+${pts(v.gain)}`} sub={v.spy ? t("Nicely done, you snake") : t("The impostor didn't get past you")} /> : <LookUp title={t("No points")} sub={v.spy ? t("Blend in better next time") : t("The impostor outsmarted you")} />;
}
export function Phone({ g, room }: GameProps) {
  const v = g.v;
  if (v.kind === "late") return <LookUp title={t("An investigation is under way")} sub={t("You're in from the next case")} />;
  if (v.kind === "clue") {
    if (v.done) return <Waiting g={g} room={room} title={t("Hint accepted")} onEdit={() => void send({ k: "edit" })}><p className="sp-said">«{v.draft}»</p></Waiting>;
    return <><Secret v={v} />
      <p className="sp-p">{v.spy ? t("Look at the words on the screen and write something that fits many of them.") : t("Hint at it so that friends understand and the impostor doesn't.")}</p>
      <TextAnswer k={g.key} value={v.draft} max={24} placeholder={t("One or two words")} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })} /></>;
  }
  if (v.kind === "talk") return <><Secret v={v} /><p className="sp-p">{v.spy ? t("Argue with the others and don't give yourself away.") : t("Whose hint is strange? Argue out loud, but never say the word!")}</p>
    {v.ready ? <p className="sp-ok">{t("Waiting for the others")}</p> : <Btn big onClick={() => void send({ k: "ready" })}>{t("Time to vote")}</Btn>}</>;
  if (v.kind === "vote") return <><h2 className="sp-h">{v.spy ? t("Who will you blame?") : t("Who is the impostor?")}</h2>
    <Choices className={`sp-who ${v.who.length > 6 ? "is-many" : ""}`} picked={v.picked} onPick={(id) => send({ v: id })} items={v.who.map((p: { pid: string; text: string }) => ({ id: p.pid, label: <><Avatar p={find(room, p.pid)} size={v.who.length > 6 ? 38 : 46} /><b>{find(room, p.pid)?.name}</b></>, note: p.text || t("no hint") }))} /></>;
  if (v.kind === "steal") return <><h2 className="sp-h">{t("You're caught! Which word is the secret one?")}</h2>
    <div className="sp-grid">{v.words.map((w: string, i: number) => <button type="button" data-tap key={w} className={v.pick === i ? "is-on" : ""} onClick={() => { feel("pick"); void send({ v: i }); }}><Fit max={19} min={12}>{w}</Fit></button>)}</div></>;
  if (v.kind === "result") return <Result key={g.key} g={g} />;
  return <LookUp />;
}
