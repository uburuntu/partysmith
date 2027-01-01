import { t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import { Drawing, find, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { Btn, feel, Choices, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import { Draw } from "../doodles/phone.tsx";
import { usePic } from "../doodles/pic.ts";
import "./style.css";

function Pic({ code, id, size }: { code: string; id: string; size: number }) { return <Drawing strokes={usePic(code, id)} size={size} />; }

interface PageV { i: number; own: boolean; off: boolean; text: string | null; pic: string | null }
function Vote({ g, room }: GameProps) {
  const v = g.v;
  return <><h2 className="gp-h">{t("Which page is the funniest?")}</h2>
    <Choices className="gp-opts" picked={v.picked === null ? null : String(v.picked)} onPick={(id) => send({ v: +id })}
      items={v.pages.map((p: PageV) => ({ id: String(p.i), off: p.own || p.off, note: p.own ? t("your page") : undefined, label: <><b className="gp-n">{p.i + 1}</b>{p.text ? <span>{p.text}</span> : p.off ? <span>{t("This drawing got lost")}</span> : <span className="gp-pic"><Pic code={room.code} id={p.pic!} size={76} /></span>}</> }))} />
  </>;
}
function Laurels({ g }: Pick<GameProps, "g">) {
  const v = g.v, [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => { set(true); if (v.fans) feel("good"); }, 1300); return () => clearTimeout(t); }, []);
  if (!on) return <LookUp />;
  return v.fans ? <LookUp title={`+${pts(v.gain)}`} sub={t("{n} {n|person|people} picked your page", { n: v.fans })} /> : <LookUp title={t("On to the next one")} sub={t("Look at the big screen")} />;
}
export function Phone({ g, room }: GameProps) {
  const v = g.v;
  if (v.kind === "late") return <LookUp title={t("The albums are already going round")} sub={t("We'll open them soon and you can vote too")} />;
  if (v.kind === "draw") return <Draw key={v.pic} g={g} room={room} />;
  if (v.kind === "write" || v.kind === "tell") {
    if (v.done) return <Waiting g={g} room={room} title={v.kind === "write" ? t("Your line is on its way") : t("Written down")} onEdit={() => void send({ k: "edit" })}><p className="gp-said">«{v.draft}»</p></Waiting>;
    const answer = <TextAnswer k={`${g.key}.${v.ideas ?? 0}`} value={v.draft} max={60} placeholder={v.kind === "write" ? t("For example: A goose works as a bouncer") : t("This is a drawing of")} onDraft={(text) => void send({ k: "draft", text })} onSend={(text) => send({ k: "send", text })}
      extra={v.kind === "write" ? <Btn kind="soft" onClick={() => void send({ k: "idea" })}>{v.ideas ? t("Another idea") : t("Give me an idea")}</Btn> : undefined} />;
    if (v.kind === "write") return <><h2 className="gp-h">{t("Write a line")}</h2><p className="gp-p">{t("The next person will have to draw it")}</p>{answer}</>;
    return <><h2 className="gp-h">{v.pic ? t("What is in this drawing?") : t("This drawing got lost")}</h2>
      {v.pic ? <div className="gp-sheet"><Pic key={v.pic} code={room.code} id={v.pic} size={Math.max(170, Math.min(300, innerHeight - 440))} /></div> : <p className="gp-p">{t("Make up a new line, the story goes on from there")}</p>}{answer}</>;
  }
  if (v.kind === "vote") {
    const pages: PageV[] = v.pages;
    return pages.some((p) => !p.own && !p.off) ? <Vote g={g} room={room} /> : <LookUp title={t("The others are voting")} sub={t("{name}, this album is yours", { name: find(room, room.you)?.name ?? "" })} />;
  }
  if (v.kind === "laurels") return <Laurels key={g.key} g={g} />;
  return <LookUp title={t("Leafing through the album")} sub={t("Look at the big screen")} />;
}
