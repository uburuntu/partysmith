import { t } from "../../engine/web/i18n.ts";
import { Avatar, Confetti, find, Fit } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import "./style.css";

interface Line { text: string; pids: string[] }
const Bulbs = () => <div className="ta-bulbs">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ animationDelay: `${(i % 3) * 0.3}s` }} />)}</div>;

function Write({ g }: GameProps) {
  const v = g.v;
  return <div className="ta"><Bulbs /><p className="ta-n">{v.double ? t("Last question, double points") : t("Question {n} of {of}", { n: v.n, of: v.of })}</p>
    <Fit className="ta-q" max={124} min={56}>{v.text}</Fit>
    <p className="ta-s">{t("Three answers on your phone. What will the others write?")}</p></div>;
}
function Row({ l, i, on, room }: { l: Line; i: number; on: boolean; room: GameProps["room"] }) {
  const most = 7;
  return <li className={`ta-row ${on ? "is-on" : ""} ${i ? "" : "is-first"}`}><b className="ta-i">{i + 1}</b>
    {on && <><Fit className="ta-t" max={54} min={28}>{l.text}</Fit><span className="ta-p">{l.pids.slice(0, l.pids.length > most ? most - 1 : most).map((id) => <Avatar key={id} p={find(room, id)} size={54} />)}{l.pids.length > most && <em>+{l.pids.length - most + 1}</em>}</span><b className="ta-c">{l.pids.length}</b></>}</li>;
}
function Board({ g, room }: GameProps) {
  const v = g.v, n = v.board.length, step = useStage([...v.opens, (v.opens[n - 1] ?? 400) + 1500], g.key, (k) => { if (k < n) sfx("ding"); else if (k === n) sfx(n > 1 ? "fanfare" : "reveal"); });
  const alone = v.alone as Line[];
  return <div className="ta is-board">{step >= n && n > 0 && <Confetti n={40} />}<Fit className="ta-q" max={58} min={32}>{v.text}</Fit>
    {n ? <ol className={`ta-board ${n < 5 ? "is-few" : ""}`}>{(v.board as Line[]).map((l, i) => <Row key={i} l={l} i={i} on={step > n - 1 - i} room={room} />)}</ol> : <h1 className="ta-none">{t("Everybody wrote something different")}</h1>}
    <div className={`ta-alone ${step > n ? "is-on" : ""}`}>{alone.length > 0 && <><p>{t("Nobody else wrote")}</p><div>{alone.map((l) => <span key={l.pids[0] + l.text}><Avatar p={find(room, l.pids[0])} size={40} />{l.text}</span>)}{v.more > 0 && <span>+{v.more}</span>}</div></>}</div></div>;
}
export function Tv({ g, room }: GameProps) { const V = g.phase === "write" ? Write : Board; return <V key={g.key} g={g} room={room} />; }
