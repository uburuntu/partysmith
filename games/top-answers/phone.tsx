import { t } from "../../engine/web/i18n.ts";
import { useEffect, useRef, useState } from "react";
import { cut } from "../../engine/shared/emoji.ts";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { pts } from "../../engine/web/ui/common.tsx";
import { Btn, feel, LookUp, send, Waiting } from "../../engine/web/phone/kit.tsx";
import "./style.css";

/** Three short answers. Every pause in typing is saved as a draft, so the end of the time loses nothing. */
function Write({ g }: Pick<GameProps, "g">) {
  const [a, set] = useState<string[]>(g.v.a), [busy, setBusy] = useState(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), boxes = useRef<(HTMLInputElement | null)[]>([]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (i: number, text: string) => { const next = a.map((x, j) => (j === i ? text : x)); set(next); clearTimeout(timer.current); timer.current = setTimeout(() => void send({ k: "draft", a: next }), 500); };
  const go = async () => { if (busy || !a.some((x) => x.trim())) return; clearTimeout(timer.current); setBusy(true); try { await send({ k: "send", a }); } finally { setBusy(false); } };
  // Enter walks to the next empty line and sends from the last one.
  const enter = (i: number) => { const next = a.findIndex((x, j) => j > i && !x.trim()); if (next > 0) boxes.current[next]?.focus(); else void go(); };
  return <div className="tp"><h2>{g.v.text}</h2><p>{t("Write what most people will write")}</p>
    {a.map((x, i) => <label key={i}><b>{i + 1}</b><input ref={(e) => { boxes.current[i] = e; }} value={x} enterKeyHint={i < 2 ? "next" : "send"} autoComplete="off" placeholder={i ? t("Another one") : t("The most obvious answer")} onChange={(e) => change(i, cut(e.target.value, 26))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enter(i); } }} /></label>)}
    <Btn big disabled={busy || !a.some((x) => x.trim())} onClick={() => void go()}>{t("Send")}</Btn></div>;
}
function Board({ g }: Pick<GameProps, "g">) {
  const v = g.v, [on, set] = useState(false);
  useEffect(() => { const x = setTimeout(() => { set(true); if (v.gain) feel("good"); }, v.after); return () => clearTimeout(x); }, []);
  if (!on) return <LookUp />;
  if (!v.gain) return <LookUp title={t("No points")} sub={v.wrote ? t("You're too original for this game") : t("There was no answer from you")} />;
  return <LookUp title={`+${pts(v.gain)}`}><ul className="tp-mine">{v.mine.map((m: { text: string; n: number }) => <li key={m.text}><span>{m.text}</span><b>{t("{n} {n|person|people}", { n: m.n })}</b></li>)}</ul></LookUp>;
}
export function Phone({ g, room }: GameProps) {
  const v = g.v;
  if (v.kind === "board") return <Board key={g.key} g={g} />;
  if (v.done) return <Waiting g={g} room={room} title={t("Answers are in")} onEdit={() => void send({ k: "edit" })}><ul className="tp-mine">{v.a.filter(Boolean).map((x: string) => <li key={x}><span>{x}</span></li>)}</ul></Waiting>;
  return <Write key={g.key} g={g} />;
}
