import { msg } from "../../engine/shared/msg.ts";
import { t } from "../../engine/web/i18n.ts";
import { Avatar, Confetti, Drawing, find, Fit, fitFaces } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { usePic } from "../doodles/pic.ts";
import "./style.css";

interface PageV { kind: "text" | "pic"; pid: string | null; text?: string; pic?: string; lost?: boolean }
const SAY = [[msg("Write a line"), msg("About a cat, a neighbour, a tram. Somebody else has to draw it.")], [msg("Draw the line"), msg("It came from somebody here. No letters, no numbers.")], [msg("Guess the drawing"), msg("You're looking at somebody's drawing. Write what it shows.")], [msg("Draw again"), msg("Draw exactly what it says, even if it's odd.")], [msg("The last guess"), msg("How does the story end? Write what you see.")]];

/** The way of an album from hand to hand. */
function Making({ g }: Pick<GameProps, "g">) {
  const v = g.v, last = v.t === v.steps - 1 && v.t > 1, [h, p] = SAY[last ? 4 : v.t];
  return <div className="gs-make">
    {v.rounds > 1 && <p className="gs-round">{t("Lap {n} of {of}", { n: v.round, of: v.rounds })}</p>}
    <h1 key={v.t}>{t(h)}</h1><p className="gs-sub">{t(p)}</p>
    <div className="gs-way">{Array.from({ length: v.steps }, (_, i) => <div key={i} className={`gs-stop ${i === v.t ? "is-now" : i < v.t ? "is-past" : ""} ${i % 2 ? "is-pic" : ""}`}>
      <span>{i % 2 ? <svg viewBox="0 0 100 80"><path d="M8 66q14-34 28-18t16-14 18 20 22-32" /><circle cx="76" cy="18" r="9" /></svg> : <><i /><i /><i /></>}</span><b>{i === 0 ? t("Line") : i % 2 ? t("Drawing") : t("Guess")}</b></div>)}</div>
  </div>;
}
function Pic({ code, id, size, ms = 0 }: { code: string; id: string; size: number; ms?: number }) { return <Drawing strokes={usePic(code, id)} size={size} ms={ms} />; }
function Page({ p, room, size, ms }: { p: PageV; room: GameProps["room"]; size: number; ms?: number }) {
  if (p.kind === "text") return <div className="gs-text"><Fit max={size > 400 ? 104 : 44} min={size > 400 ? 44 : 22}>{p.text}</Fit></div>;
  return p.lost ? <div className="gs-text is-lost"><Fit max={size > 400 ? 80 : 38} min={22}>{t("This drawing got lost")}</Fit></div> : <Pic code={room.code} id={p.pic!} size={size} ms={ms} />;
}
function Album({ g, room }: GameProps) {
  const pages: PageV[] = g.v.pages, secs: number[] = g.v.secs;
  const at: number[] = []; secs.reduce((n, s) => { at.push(n * 1000); return n + s; }, 0.3);
  const i = Math.max(0, useStage(at, g.key, (n) => sfx(n === 1 ? "slide" : pages[n - 1].kind === "pic" ? "pop" : n === pages.length ? "laugh" : "whoosh")) - 1);
  const p = pages[i], who = find(room, p.pid);
  return <div className="gs-album">
    <div className="gs-main" key={i}>
      <div className={`gs-page is-${p.kind}`}><Page p={p} room={room} size={620} ms={3600} /></div>
      <div className="gs-by">{who ? <><Avatar p={who} size={110} /><p><span>{i === 0 ? t("It all began with") : p.kind === "pic" ? t("Drawn by") : t("Seen by")}</span><b>{who.name}</b></p></> : <p><span>{t("Made up by")}</span><b>{t("the TV")}</b></p>}</div>
    </div>
    <div className="gs-past">{pages.slice(0, i).map((q, k) => <div key={k} className={`gs-mini is-${q.kind}`}><Page p={q} room={room} size={170} /></div>)}</div>
  </div>;
}
function Spread({ g, room }: GameProps) {
  const pages: PageV[] = g.v.pages, fans: string[][] | undefined = g.v.fans, n = pages.length, w = n > 3 ? 320 : 460;
  const step = useStage(fans ? [500, 1500] : [], g.key, (k) => sfx(k === 1 ? "pop" : fans!.some((f) => f.length > 1) ? "laugh" : "ding"));
  const top = fans ? Math.max(1, ...fans.map((f) => f.length)) : 0;
  return <div className="gs-spread">
    <h2>{fans ? t("The funniest page") : t("Pick the funniest page")}</h2>
    <div className="gs-row">{pages.map((p, i) => <div key={i} className={`gs-col ${fans && step > 1 ? fans[i].length === top ? "is-top" : "is-low" : ""}`} style={{ width: w + 28 }}>
      <div className={`gs-page is-${p.kind}`} style={{ width: w + 24, height: w + 24 }}><Page p={p} room={room} size={w} /></div>
      <p className="gs-sign">{fans ? <><Avatar p={find(room, p.pid)} size={56} /><Fit max={34} min={18}>{find(room, p.pid)?.name ?? t("The TV")}</Fit></> : <b>{i + 1}</b>}</p>
      {fans && step > 0 && <div className="gs-fans">{fans[i].map((id, k) => <Avatar key={id} p={find(room, id)} size={fitFaces(fans[i].length, w, 128, 68)} style={{ animationDelay: `${k * 0.12}s` }} />)}{step > 1 && fans[i].length > 0 && p.pid && <strong>+{fans[i].length * 400}</strong>}</div>}
    </div>)}</div>
    {step > 1 && top > 2 && <Confetti n={40} />}
  </div>;
}
export function Tv({ g, room }: GameProps) {
  if (!g.v.pages) return <Making g={g} />;
  return g.phase === "album" ? <Album key={g.key} g={g} room={room} /> : <Spread key={g.key} g={g} room={room} />;
}
