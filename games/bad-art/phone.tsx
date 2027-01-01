import { letters, t } from "../../engine/web/i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Drawing, find, Fit, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps, Stroke } from "../../engine/web/ui/common.tsx";
import { Btn, Choices, DrawPad, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import { usePic } from "./pic.ts";
import "./style.css";


/** A very busy sheet: drop every other point of the long lines until it fits the server's limit. */
function pack(s: Stroke[]): Stroke[] {
  const size = (x: Stroke[]) => x.reduce((n, l) => n + l.p.length, 0);
  let out = s;
  for (let i = 0; i < 6 && size(out) > 23_000; i++) out = out.map((l) => (l.p.length < 12 ? l : { ...l, p: l.p.filter((_, k) => (k >> 1) % 2 === 0 || k >= l.p.length - 2) }));
  return out;
}

/** The biggest square that leaves the tools and both buttons on the screen. */
function usePad(): number {
  const calc = () => Math.max(230, Math.min(innerWidth - 24, innerHeight - 353, 528));
  const [n, set] = useState(calc);
  useEffect(() => { const f = () => set(calc()); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  return n;
}

/** Also used by the broken telephone: a task, a sheet that survives a reload, a button. */
export function Draw({ g, room }: GameProps) {
  const v = g.v, pad = usePad();
  const mine = useRef<Stroke[] | null>(v.has ? null : []);
  // After a reload the server has a draft we don't: load it once, before the pad appears.
  const saved = usePic(room.code, mine.current ? undefined : v.pic);
  if (saved && !mine.current) mine.current = saved;
  if (!mine.current) return <p className="dim">{t("Fetching your drawing")}</p>;
  if (v.done) return <Waiting g={g} room={room} title={t("Drawing delivered")} onEdit={() => void send({ k: "edit" })}><div className="dp-thumb is-mine"><Drawing strokes={mine.current} size={150} /></div></Waiting>;
  return (
    <div className="dp-draw" style={{ "--pad": pad + "px" } as CSSProperties}>
      <div className="dp-task"><span>{t("Draw this")}</span><Fit max={42} min={20} className="dp-task-t">{v.task}</Fit></div>
      <DrawPad k={v.pic} value={mine.current} onDraft={(s) => { mine.current = s; void send({ k: "draft", s: pack(s) }); }} onSend={(s) => { mine.current = s; return send({ k: "send", s: pack(s) }); }} />
    </div>
  );
}

function Truth({ g }: GameProps) {
  const v = g.v;
  const [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => set(true), v.lag * 1000 + 900); return () => clearTimeout(t); }, []); // not before the TV
  if (!on) return <LookUp />;
  const why = [
    v.right && t("You found the real title"), v.known > 0 && t("{n} {n|person|people} recognised your drawing", { n: v.known }),
    v.lies > 0 && t("{n} {n|person|people} fell for your title", { n: v.lies }),
  ].filter(Boolean) as string[];
  if (v.gain > 0) return <LookUp title={`+${pts(v.gain)}`} sub={why.map((w) => <span key={w} className="dp-why">{w}</span>)} />;
  return v.mine ? <LookUp title={t("Nobody understood you")} sub={t("It happens to great artists")} /> : <LookUp title={t("Missed")} sub={t("The next drawing will be clearer. Probably")} />;
}

export function Phone({ g, room }: GameProps) {
  const v = g.v;
  const show = v.kind === "guess" && !v.mine && !v.done;
  const strokes = usePic(room.code, show ? v.pic : undefined);
  const by = find(room, v.by)?.name;
  if (v.kind === "join") return <LookUp title={t("Everybody is drawing")} sub={t("There's still time, and a task for you too")}><Btn big onClick={() => void send({ k: "join" })}>{t("Get a task")}</Btn></LookUp>;
  if (v.kind === "draw") return <Draw key={v.pic} g={g} room={room} />;
  if (v.kind === "guess") {
    if (v.mine) return <LookUp title={t("This one is yours")} sub={t("The others are guessing. Don't give it away")}><p className="dp-secret">{t("Your task was:")} <b>{v.task}</b></p></LookUp>;
    if (v.done) return <Waiting g={g} room={room} title={t("Title accepted")} onEdit={() => void send({ k: "edit" })}><p className="dp-said">«{v.draft}»</p></Waiting>;
    return <>
      <div className="dp-ask"><div className="dp-thumb"><Drawing strokes={strokes} size={112} /></div><div><h2>{t("What is this?")}</h2><p>{t("Drawn by {name}. Invent a title people will believe", { name: by })}</p></div></div>
      <TextAnswer k={g.key} value={v.draft} max={45} placeholder={t("Your title")} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })} />
    </>;
  }
  if (v.kind === "vote") {
    if (v.mine) return <LookUp title={t("They're choosing a title")} sub={t("Watch the big screen and look mysterious")} />;
    return <><h2 className="dp-h">{t("Which title is real?")}</h2><Choices className="dp-opts" items={v.options.map((o: { text: string; own: boolean }, i: number) => ({ id: String(i), off: o.own, note: o.own ? t("your title") : undefined, label: <><b className={`dp-l c${i % 5}`}>{letters()[i]}</b>{o.text}</> }))} picked={v.picked === null ? null : String(v.picked)} onPick={(id) => send({ v: Number(id) })} /></>;
  }
  if (v.kind === "truth") return <Truth key={g.key} g={g} room={room} />;
  return <LookUp title={t("Who fooled whom?")} />;
}
