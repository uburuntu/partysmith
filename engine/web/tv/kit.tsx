// Building blocks for the TV half of a game. The stage is always 1920×1080 CSS pixels, scaled to fit.
import { num, t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { GameFrame, PublicPlayer, RoomView, Timer } from "../../shared/types.ts";
import { Avatar, Confetti, Count, find, Icon, useLeft } from "../ui/common.tsx";
import { sfx, step } from "./audio.ts";

export { sfx };

export function TimerBadge({ t, input }: { t: Timer; input: boolean }) {
  const ms = useLeft(t);
  const s = Math.ceil(ms / 1000);
  const hot = input && s <= 5 && ms > 0 && t.endsAt !== null;
  useEffect(() => { if (hot) sfx("tick"); }, [hot, s]);
  if (!t.total) return null;
  const k = Math.min(ms / t.total, 1), R = 44, L = 2 * Math.PI * R;
  return (
    <div className={`timer ${hot ? "hot" : ""} ${input ? "" : "quiet"}`}>
      <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r={R} className="t-back" /><circle cx="50" cy="50" r={R} className="t-line" strokeDasharray={L} strokeDashoffset={L * (1 - k)} transform="rotate(-90 50 50)" /></svg>
      {input && <b>{s}</b>}
    </div>
  );
}

/** Bottom strip: who is in, who has answered, who dropped off. */
export function PlayerStrip({ g, room, input }: { g: GameFrame; room: RoomView; input: boolean }) {
  // Every answer rings a note higher than the one before.
  const done = input ? g.players.length - g.waiting.length : 0, was = useRef({ key: "", done: 0 });
  useEffect(() => { const w = was.current; if (w.key === g.key && done > w.done) step(done - 1); was.current = { key: g.key, done }; }, [g.key, done]);
  return (
    <div className={`strip ${g.players.length > 14 ? "is-crowd" : g.players.length > 7 ? "is-many" : ""}`}>
      {g.players.map((id) => {
        const p = find(room, id);
        if (!p) return null;
        const wait = g.waiting.includes(id);
        return (
          <div key={id} className={`chip ${input ? (wait ? "is-wait" : "is-done") : ""} ${p.online ? "" : "is-off"}`}>
            <Avatar p={p} size={84} />
            {input && !wait && <span className="chip-ok"><Icon n="check" s={26} /></span>}
            {!p.online && <span className="chip-ok off"><Icon n="wifi" s={24} /></span>}
            <span className="chip-t"><span className="chip-n">{p.name}</span><span className="chip-s">{num(g.scores[id] ?? 0)}</span></span>
          </div>
        );
      })}
    </div>
  );
}

/** Themed standings between rounds: rows start in the old order and glide to the new one. */
export function Scoreboard({ g, room, title = t("Scores") }: { g: GameFrame; room: RoomView; title?: string }) {
  const [now, setNow] = useState(false);
  const prev = (id: string) => g.prev[id] ?? 0, cur = (id: string) => g.scores[id] ?? 0;
  const order = [...g.players].sort((a, b) => (now ? cur(b) - cur(a) : prev(b) - prev(a)) || g.players.indexOf(a) - g.players.indexOf(b));
  const best = (f: (id: string) => number) => [...g.players].sort((a, b) => f(b) - f(a));
  const lead = best(cur)[0], before = best(prev)[0];
  const fresh = g.players.length > 1 && lead !== before && prev(before) > 0 && prev(lead) < prev(before) && cur(lead) > cur(best(cur)[1]);
  const place = (f: (id: string) => number, id: string) => g.players.filter((x) => f(x) > f(id)).length;
  useEffect(() => { const t = setTimeout(() => { setNow(true); sfx(fresh ? "lead" : "slide"); }, 1300); return () => clearTimeout(t); }, []);
  const top = Math.max(1, ...g.players.map(cur));
  // From thirteen people on the table has two columns, the first half on the left.
  const two = g.players.length > 12, lines = two ? Math.ceil(g.players.length / 2) : g.players.length, h = Math.min(108, 760 / Math.max(lines, 1));
  return (
    <div className={`board ${two ? "is-two" : ""}`}>
      <h2 className="board-h">{title}</h2>
      {fresh && now && <><Confetti n={40} /><p className="board-new">{t("New leader: {name}", { name: find(room, lead)?.name ?? "" })}</p></>}
      <div className="board-rows" style={{ height: h * lines }}>
        {g.players.map((id) => {
          const i = order.indexOf(id), p = find(room, id), d = cur(id) - prev(id), v = now ? cur(id) : prev(id);
          return (
            <div key={id} className={`row ${i === 0 && now && cur(id) > 0 ? "is-top" : ""} ${now && prev(before) > 0 && place(cur, id) < place(prev, id) ? "is-climb" : ""}`} style={{ transform: `translate(${i < lines ? "0" : "calc(100% + 40px)"}, ${(i % lines) * h}px)`, height: h - 12 }}>
              <span className="row-n">{i + 1}</span>
              <Avatar p={p} size={h - 26} />
              <span className="row-name">{p?.name}</span>
              <span className="row-bar"><i style={{ transform: `scaleX(${Math.max(v / top, 0.012)})` }} /></span>
              <span className={`row-d ${now && d > 0 ? "on" : ""}`}>{d > 0 ? `+${num(d)}` : ""}</span>
              <span className="row-v"><Count from={prev(id)} to={now ? cur(id) : prev(id)} /></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Who({ p, size = 96, label }: { p?: PublicPlayer; size?: number; label?: string }) {
  return <span className="who"><Avatar p={p} size={size} /><span className="who-n">{label ?? p?.name}</span></span>;
}

/** Calls the effects once, `delays` ms after mount. Use for staged reveals. */
export function useStage(delays: number[], key: unknown, onStep?: (i: number) => void): number {
  const [n, set] = useState(0);
  const cb = useRef(onStep); cb.current = onStep;
  useEffect(() => {
    set(0);
    const ts = delays.map((d, i) => setTimeout(() => { set(i + 1); cb.current?.(i + 1); }, d));
    return () => ts.forEach(clearTimeout);
  }, [key]);
  return n;
}
