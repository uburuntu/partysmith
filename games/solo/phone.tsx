import { t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import { find, Fit, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { Btn, feel, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import "./style.css";

const Label = ({ top, word }: { top: string; word: string }) => <div className="ol-label"><span>{top}</span><Fit max={42} min={22}>{word}</Fit></div>;
function Result({ g }: Pick<GameProps, "g">) {
  const v = g.v, [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => { set(true); if (v.gain) feel("good"); }, 900); return () => clearTimeout(t); }, []);
  if (!on) return <LookUp />;
  if (v.gain) return <LookUp title={`+${pts(v.gain)}`} sub={v.me ? t("You guessed the word") : t("Your hint helped")} />;
  return <LookUp title={t("No points")} sub={v.me ? t("That was a tough one") : v.burnt ? t("Your hint burned") : v.ok ? t("You'll make it next time") : t("The word wasn't guessed")} />;
}
export function Phone({ g, room }: GameProps) {
  const v = g.v, who = find(room, v.who)?.name;
  if (v.kind === "rest") return <LookUp title={t("You're guessing")} sub={v.soon ? t("The hints are coming") : t("The others are writing hints. The word is in their phones, so no peeking!")} />;
  if (v.kind === "hint") {
    if (v.done) return <Waiting g={g} room={room} title={t("Hint accepted")} onEdit={() => void send({ k: "edit" })}><p className="ol-said">{v.draft}</p></Waiting>;
    return <><Label top={t("{name} is guessing. The word:", { name: who })} word={v.word} /><p className="ol-p">{t("One word as a hint. If somebody writes the same one, both burn.")}</p>
      <TextAnswer k={g.key} value={v.draft} max={22} placeholder={t("One word")} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })} /></>;
  }
  if (v.kind === "burn") return <LookUp title={v.burnt ? t("Your hint burned") : v.wrote ? t("Your hint survived") : t("Comparing the hints")} sub={v.burnt ? t("Somebody wrote the same thing") : undefined} />;
  if (v.kind === "guess") return <><h2 className="ol-h">{t("What's the word?")}</h2><div className="ol-hints">{v.hints.map((h: string) => <span key={h}>{h}</span>)}</div>
    <p className="ol-p">{v.n === 0 ? t("Three tries. 1000 points on the first") : v.n === 1 ? t("Wrong. Two more tries, now for {n}", { n: v.prize }) : t("Last try, for {n}", { n: v.prize })}</p>
    <TextAnswer k={`${g.key}.${v.n}`} value="" max={30} placeholder={t("Your answer")} onSend={(text) => send({ k: "send", text })} extra={<Btn kind="ghost" onClick={() => void send({ k: "pass" })}>{t("I give up")}</Btn>} /></>;
  if (v.kind === "watch") return v.word ? <><Label top={t("The word")} word={v.word} /><LookUp title={t("{name} is thinking", { name: who })} sub={t("Don't say it and don't help")} /></> : <LookUp title={t("You're in from the next word")} />;
  if (v.kind === "result") return <Result key={g.key} g={g} />;
  return <LookUp />;
}
