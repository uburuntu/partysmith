import { t } from "../../engine/web/i18n.ts";
import { useEffect, useRef, useState } from "react";
import { Avatar, Count, find, Fit, useLeft } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { SNOW_COUNT, SNOW_MS, TAP_MS } from "./parts.ts";
import type { Mini } from "./parts.ts";
import { Cake } from "./cut.tsx";
import { INFO, LivePic, PADS, Pic } from "./pic.tsx";
import { Bird, Px } from "./sprites.tsx";
import "./style.css";

/** The race has its own clock, the shell's would show how long we wait for stragglers. */
function useOwnClock(on: boolean) {
  useEffect(() => { document.documentElement.classList.toggle("ar-own-clock", on); return () => document.documentElement.classList.remove("ar-own-clock"); }, [on]);
}

function Ready({ m, i, of }: { m: Mini; i: number; of: number }) {
  return (
    <div className="ar-ready">
      <div className="ar-rp"><Pic m={m} /></div>
      <div className="ar-rt">
        <p className="ar-n">{t("Event {n} of {of}", { n: i + 1, of })}</p>
        <h1>{t(INFO[m].title)}</h1>
        <p className="ar-how">{t(INFO[m].how)}</p>
        {m === "count" && <div className="ar-who"><span><Bird k={0} size={150} /><b>{t("Count these")}</b></span>{[1, 2, 3].map((k) => <span key={k} className="no"><Bird k={k} size={104} still /></span>)}<span className="no"><b>{t("Not these")}</b></span></div>}
      </div>
    </div>
  );
}

function Race({ g, room }: GameProps) {
  const go = g.phase === "go", p = g.v.p ?? {};
  const ms = useLeft(g.timer), past = go ? 0 : Math.max(g.timer.total - ms, 0), k = Math.min(past / TAP_MS, 1), left = Math.ceil((TAP_MS - past) / 1000);
  const light = !go ? 3 : g.timer.total - ms < 800 ? 0 : g.timer.total - ms < 1600 ? 1 : 2;
  const over = !go && k >= 1;
  useOwnClock(true);
  useEffect(() => { if (go) sfx("tick"); }, [go, light]);
  useEffect(() => { if (!go && left <= 3 && left > 0) sfx("tick"); if (over) sfx("fanfare"); }, [left, over]);
  const n = (id: string) => p[id]?.n ?? 0, top = Math.max(1, ...g.players.map(n)), h = Math.min(132, 780 / Math.max(g.players.length, 1)), a = h < 60 ? h * .9 : Math.min(h - 34, 84);
  return (
    <div className={`ar-race ${g.players.length > 12 ? "is-crowd" : ""} ${go || over ? "" : "is-on"} ${room.paused ? "is-paused" : ""}`}>
      <div className="ar-rh">
        {go ? <><span className="ar-lights">{[0, 1, 2].map((i) => <i key={i} className={light >= i ? "on" : ""} />)}</span><b>{t("Get ready")}</b></> : over ? <b>{t("Finish!")}</b> : <><b key={left} className="ar-num">{left}</b><span className="ar-rbar"><i style={{ transform: `scaleX(${1 - k})` }} /></span></>}
      </div>
      <div className="ar-lanes" style={{ height: h * g.players.length }}>
        <div className="ar-finish" />
        {g.players.map((id, i) => {
          const q = find(room, id), x = (n(id) / top) * k * 1100;
          return (
            <div key={id} className="ar-lane" style={{ top: i * h, height: h }}>
              <span className="ar-ln">{q?.name}</span>
              <span className="ar-dash" />
              <span className={`ar-sled ${n(id) ? "is-go" : ""}`} style={{ transform: `translateX(${x}px)` }}>
                <i className="ar-spray" /><Px n="snail" size={a * 1.75} pal={{ 1: q?.color ?? "#ff4fa8", 2: "#ffffff" }} />
                <Avatar p={q} size={a} style={{ left: a * 0.42, bottom: a * 0.42 }} />
              </span>
              <b className="ar-num">{n(id)}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Show({ g, room }: GameProps) {
  // Joining halfway (a refreshed TV) must show the same moment of the flight.
  const left = useLeft(g.timer), [t0] = useState(() => g.timer.total - left);
  return (
    <div className={`ar-sky ${room.paused ? "is-paused" : ""}`}>
      {g.v.birds.map((b: any, i: number) => (
        <span key={i} className={`ar-fly ${b.dir < 0 ? "is-l" : ""}`} style={{ top: 14 + b.lane * 126, animationDuration: `${b.dur}ms`, animationDelay: `${b.at - t0}ms` }}>
          <span className="ar-bob" style={{ animationDelay: `${-(i % 7) * 0.13}s` }}><Bird k={b.k} size={132} /></span>
        </span>
      ))}
      <p className="ar-cap"><Bird k={0} size={74} still /> {t("Count only the red birds")}</p>
    </div>
  );
}

function SnowClock({ g }: Pick<GameProps, "g">) {
  useOwnClock(true);
  const left = useLeft(g.timer), ms = SNOW_COUNT * SNOW_MS - (g.timer.total - left);
  return <b className="ar-snow-clock">{ms > 0 ? t("{s} s", { s: Math.ceil(ms / 1000) }) : t("Stop!")}</b>;
}

function marker(m: Mini, i: number) {
  if (m === "snow") return "mole";
  if (m === "memo") return PADS[i % PADS.length];
  if (m === "math") return ["orange", "ball", "gift"][i % 3];
  if (m === "catch") return "orange";
  if (m === "pairs") return "gift";
  return null;
}

/** Everybody's progress: how many attempts, lights or grids are behind them. */
function Lanes({ g, room }: GameProps) {
  const v = g.v, m = v.mini as Mini, p = v.p ?? {}, max = v.max as number;
  const done = g.players.filter((id) => p[id]?.done).length, was = useRef(done);
  useEffect(() => { if (done > was.current) sfx("ding"); was.current = done; }, [done]);
  const two = g.players.length > 12, h = Math.min(116, 720 / Math.max(Math.ceil(g.players.length / (two ? 2 : 1)), 1)), s = two ? Math.min(h - 34, Math.floor(290 / max) - 8) : Math.min(h - 40, max > 3 ? 62 : 72, Math.floor(690 / max) - 12);
  return (
    <div className={`ar-play ${room.paused ? "is-paused" : ""}`}>
      <div className="ar-side"><LivePic m={m} best={Math.max(0, ...g.players.map((id) => p[id]?.n ?? 0))} /><h2>{t(INFO[m].title)}</h2><p>{t(INFO[m].how)}</p>{m === "snow" && <SnowClock g={g} />}</div>
      <div className={`ar-prog ${two ? "is-two" : ""}`}>
        {g.players.map((id) => {
          const q = find(room, id), r = p[id];
          return (
            <div key={id} className={`ar-pl ${r?.done ? "is-done" : ""}`} style={{ height: h - 16 }}>
              <Avatar p={q} size={h - 32} /><span className="ar-pn">{q?.name}</span>
              <span className="ar-pips">{Array.from({ length: max }, (_, i) => {
                const on = i < (r?.n ?? 0), bad = r?.bad?.[i], icon = marker(m, i);
                if (icon && on) return <i key={i} className="ar-mark" style={{ width: s, height: s }}><Px n={icon} box /></i>;
                return <i key={i} className={`${on ? "on" : ""} ${bad ? "bad" : ""} c${i % 4}`} style={{ width: s, height: s }}>{on && (bad ? <Px n="cross" /> : max <= 3 ? <Px n="check" /> : null)}</i>;
              })}</span>
              <span className="ar-pd">{r?.done && <Px n="check" size={two ? 26 : 44} />}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Result({ g, room }: GameProps) {
  const v = g.v, m = v.mini as Mini, rows = v.rows as any[], n = rows.length, gap = Math.min(420, 2600 / Math.max(n, 1));
  const step = useStage(rows.map((_, i) => 700 + i * gap + (i === n - 1 ? 350 : 0)), g.key, (i) => sfx(i === n && rows[0].pts > 100 ? "right" : "pop"));
  const two = n > 12, h = Math.min(116, 790 / Math.max(Math.ceil(n / (two ? 2 : 1)), 1));
  return (
    <div className={`ar-play ${n > 7 ? "is-many" : ""}`}>
      <div className={`ar-side ${v.news?.length ? "ar-with-news" : ""}`}>
        {m === "count" ? <><Bird k={0} size={300} /><h2>{t("Red birds")}</h2><b className="ar-truth">{v.truth}</b></>
          : m === "half" ? <>{v.shapes.map((sh: any, i: number) => <span key={i} className="ar-cuts"><Cake shape={sh} />{v.cuts.map((c: any) => c.x[i] === undefined ? null : <i key={c.pid} style={{ left: c.x[i] + "%", background: find(room, c.pid)?.color }} />)}</span>)}<p>{t("The coloured lines show the cuts")}</p></>
          : <><Pic m={m} /><h2>{t(INFO[m].title)}</h2></>}
        {v.news?.length > 0 && <div className="ar-news">{step >= n && v.news.map(({ pid, text }: { pid: string; text: string }, i: number) =>
          <div key={i} style={{ animationDelay: `${i * .45}s` }}><b>{t(text)}</b>{pid && <Fit max={40} min={26}>{find(room, pid)?.name}</Fit>}</div>)}</div>}
      </div>
      <div className={`ar-prog ${two ? "is-two" : ""}`} style={two ? { height: h * Math.ceil(n / 2) } : undefined}>
        {rows.map((r, i) => {
          const q = find(room, r.pid), on = step >= n - i;
          return (
            <div key={r.pid} className={`ar-row ${on ? "on" : ""} ${r.place === 1 && r.pts > 100 ? "is-top" : ""} ${r.tried ? "" : "is-out"}`} style={{ height: h - 16 }}>
              <span className="ar-bar"><i style={{ transform: `scaleX(${on ? r.pts / 1000 : 0})` }} /></span>
              <b className="ar-place">{r.tried ? r.place : ""}</b><Avatar p={q} size={h - 32} /><span className="ar-pn">{q?.name}</span>
              <span className="ar-val"><b>{t(r.val)}</b>{r.note && <em>{t(r.note)}</em>}</span>
              <strong>{on && r.pts > 0 ? <>+<Count to={r.pts} ms={600} /></> : ""}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Tv({ g, room }: GameProps) {
  const v = g.v, m = v?.mini as Mini;
  if (!m) return null;
  if (g.phase === "ready") return <Ready key={g.key} m={m} i={v.i} of={v.of} />;
  if (g.phase === "show") return <Show key={g.key} g={g} room={room} />;
  if (g.phase === "result") return <Result key={g.key} g={g} room={room} />;
  if (m === "tap") return <Race g={g} room={room} />;
  if (m === "count") return <div className="ar-ask"><Bird k={0} size={330} /><h1>{t("How many red birds were there?")}</h1><p className="ar-how">{t("Enter the number on your phone")}</p></div>;
  return <Lanes key={g.key} g={g} room={room} />;
}
