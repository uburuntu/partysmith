import { t } from "../../engine/web/i18n.ts";
import { Avatar, Confetti, find, Fit } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import "./style.css";

interface Hint { pid: string; text: string }
const Match = ({ lit, spent }: { lit?: boolean; spent?: boolean }) => <svg className={`so-match ${lit ? "is-lit" : ""} ${spent ? "is-spent" : ""}`} viewBox="0 0 60 190"><rect x="25" y="66" width="11" height="120" /><ellipse cx="30.5" cy="60" rx="11" ry="16" /><path d="M30 2C46 24 52 36 46 50 42 60 19 60 15 50 10 36 26 28 30 2Z" /></svg>;
function Signs({ hints, room, burnt = [], fire, gain }: { hints: Hint[]; room: GameProps["room"]; burnt?: (string | Hint)[]; fire?: boolean; gain?: Record<string, number> }) {
  const n = hints.length + burnt.length;
  return <div className={`so-signs ${n > 12 ? "is-crowd" : n > 6 ? "is-many" : ""}`}>
    {hints.map((h, i) => <div key={h.pid} className="so-sign" style={{ animationDelay: `${i * 0.14}s` }}><div><Fit max={58} min={20}>{h.text}</Fit></div><p><Avatar p={find(room, h.pid)} size={n > 12 ? 40 : 62} />{gain?.[h.pid] ? <b>+{gain[h.pid]}</b> : find(room, h.pid)?.name}</p></div>)}
    {burnt.map((b, i) => { const pid = typeof b === "string" ? b : b.pid; return <div key={pid} className={`so-sign is-burnt ${fire ? "is-fire" : ""}`} style={{ animationDelay: `${(hints.length + i) * 0.14}s` }}><div>{typeof b === "string" ? <Match lit={fire} spent={!fire} /> : <Fit max={50} min={20}>{b.text}</Fit>}</div><p><Avatar p={find(room, pid)} size={n > 12 ? 40 : 62} />{find(room, pid)?.name}</p></div>; })}
  </div>;
}
function Hinting({ g, room }: GameProps) {
  const v = g.v, p = find(room, v.who);
  return <div className="so so-hint"><div className="so-hero"><div className="so-blind"><Avatar p={p} size={330} /><i /></div><Fit max={60} min={30}>{p?.name}</Fit></div>
    <div className="so-text"><p className="so-n">{t("Word {n} of {of}", { n: v.n, of: v.of })}</p><h1>{t("{name} is guessing", { name: p?.name ?? "" })}</h1><p>{t("The others see the word on their phones and write a one-word hint. Matching hints burn.")}</p>
      <div className={`so-box ${v.writers > 11 ? "is-crowd" : ""}`}>{Array.from({ length: v.writers }, (_, i) => <Match key={i} lit={i < v.ready.length} />)}</div></div></div>;
}
function Burn({ g, room }: GameProps) {
  const v = g.v, step = useStage([700, 2300], g.key, (n) => { if (n === 1) sfx("pop"); else if (v.burnt.length) sfx("burn"); else sfx("ding"); });
  const n = v.burnt.length;
  return <div className="so"><h1 className="so-h">{step < 2 ? t("Comparing the hints") : n ? t("Matched and burned: {n}", { n }) : v.alive.length ? t("Not a single match!") : t("No hints")}</h1><Signs hints={v.alive} burnt={v.burnt} fire={step > 1} room={room} /></div>;
}
function Guess({ g, room }: GameProps) {
  const v = g.v, p = find(room, v.who);
  return <div className="so"><h1 className="so-h">{t("{name}, what's the word?", { name: p?.name ?? "" })}</h1><Signs hints={v.alive} room={room} />
    <div className="so-tries"><Avatar p={p} size={92} />{v.tries.map((t: string, i: number) => <s key={i}>{t}</s>)}<span>{Array.from({ length: 3 }, (_, i) => <Match key={i} lit={i < v.left} spent={i >= v.left} />)}</span></div></div>;
}
function Result({ g, room }: GameProps) {
  const v = g.v, step = useStage([500, 1500], g.key, (n) => { if (n === 1) sfx("reveal"); else sfx(v.ok ? "fanfare" : "aww"); }), p = find(room, v.who);
  if (v.gone) return <div className="so"><h1 className="so-h">{t("Nobody to guess, on to the next word")}</h1></div>;
  return <div className="so">{step > 1 && v.ok && <Confetti n={46} />}<p className="so-n">{t("The word was")}</p><div className="so-word">{step > 0 && <Fit max={150} min={60}>{v.word}</Fit>}</div>
    <p className="so-sum"><Avatar p={p} size={84} />{v.ok ? <>{v.tries.length === 1 ? t("{name}: right on the first try", { name: p?.name ?? "" }) : t("{name}: right", { name: p?.name ?? "" })}{step > 1 && <b>+{v.gain[v.who]}</b>}</> : v.tries.length ? <>{p?.name}: {v.tries.join(", ")}</> : t("{name}: no answer", { name: p?.name ?? "" })}</p>
    <Signs hints={v.alive} burnt={v.burntHints} room={room} gain={step > 1 ? v.gain : undefined} /></div>;
}
export function Tv({ g, room }: GameProps) {
  const V = g.phase === "hint" ? Hinting : g.phase === "burn" ? Burn : g.phase === "guess" ? Guess : Result;
  return <V key={g.key} g={g} room={room} />;
}
