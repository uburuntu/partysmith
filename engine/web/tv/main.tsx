import { num, rich, t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Msg } from "../../shared/msg.ts";
import { msg } from "../../shared/msg.ts";
import type { GameId, Reaction, RoomView } from "../../shared/types.ts";
import { REACTIONS } from "../../shared/types.ts";
import { guessLang, lang, setLang } from "../i18n.ts";
import { gameOf, setup } from "../setup.ts";
import { api, net, useNet } from "../net.ts";
import { Avatar, Confetti, Count, find, Fit, Icon, Specks, spaced } from "../ui/common.tsx";
import { TV } from "virtual:tv";
import qrcode from "../vendor/qrcode.js";
import { hush, isMuted, music, onSound, read, say, stopReading, setMuted, sfx, soundReady, unlock } from "./audio.ts";
import { PlayerStrip, Scoreboard, TimerBadge } from "./kit.tsx";
import { Curtain, useCut } from "./cut.tsx";
import { MomentChip, MomentShow } from "./moment.tsx";
import { Wall } from "./wall.tsx";
import { guard } from "../ui/guard.tsx";
import { Thumb } from "../ui/thumb.tsx";
import { Name } from "../ui/name.tsx";
import { screens } from "../event.ts";
import { languageName } from "../phone/home.tsx";
import { keepAwake } from "../ui/awake.ts";
import { another, useAddress } from "./address.ts";
import "../ui/fonts.css";
import "../ui/base.css";
import "./tv.css";
import "./lobby.css";
import "./cut.css";

const KEY = "party.tv";

function Qr({ text, size }: { text: string; size: number }) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return <svg className="qr" width={size} height={size} viewBox={`-2 -2 ${n + 4} ${n + 4}`} shapeRendering="crispEdges"><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill="#101820" /></svg>;
}

/** 1920×1080 stage scaled to whatever the browser gives us. */
function Stage({ children, theme }: { children: ReactNode; theme: string }) {
  const [k, set] = useState(1);
  useEffect(() => {
    const f = () => set(Math.min(innerWidth / 1920, innerHeight / 1080));
    f(); addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  return <div className={`screen ${theme}`}><div className="stage" style={{ transform: `translate(-50%,-50%) scale(${k})` }}>{children}</div></div>;
}

function Intro({ id }: { id: GameId }) {
  const m = gameOf(id);
  return (
    <div className={`intro i-${id}`}>
      <i className="intro-pic" style={{ backgroundImage: `url(/games/${id}/key.webp)` }} />
      <div className="intro-in">
        <h1 className="intro-t">{t(m.title)}</h1>
        <p className="intro-s">{t(m.tagline)}</p>
        <ol className="intro-r">{m.rules.map((r, i) => <li key={i} style={{ animationDelay: `${1.2 + i * 1.1}s` }}><b>{i + 1}</b><span>{t(r)}</span></li>)}</ol>
      </div>
    </div>
  );
}

function Lobby({ room }: { room: RoomView }) {
  const at = useAddress();
  const ps = room.players;
  const need = Math.max(0, Math.min(...setup.games.map((g) => g.min)) - ps.length, ps.length ? 3 - ps.length : 0);
  const stars = ps.some((p) => room.stars[p.id]);
  return (
    <div className="lobby">
      <Specks n={24} />
      <div className="lob-join">
        <div className="lob-qr"><Qr text={`${at.origin}/?k=${room.code}`} size={378} /></div>
        <p className="lob-hint">{t("Point your phone's camera here")}</p>
        <p className="lob-url">{rich("or open {url}", { url: <b key="u" onClick={at.more ? another : undefined}>{at.host}</b> })}</p>
        {at.lost ? <p className="lob-net">{t("Phones can't open this address. Start the server with ADDRESS=http://<this computer's address>")}</p> : at.more && <p className="lob-net">{t("Doesn't open on a phone? Click the address for another one")}</p>}
        <p className="lob-code">{spaced(room.code)}</p>
      </div>
      <div className="lob-main">
        <h1 className="lob-t"><Name /></h1>
        <p className="lob-s">{!ps.length ? t("Phones out, everybody") : need ? t("{n} more {n|person|people} and we can start", { n: need }) : t("{name} is picking a game on the phone", { name: find(room, room.hostId)?.name ?? t("The host") })}</p>
        <div className={`lob-ps n${ps.length > 15 ? "-crowd" : ps.length > 10 ? "-many" : ps.length}`}>
          {ps.map((p) => (
            <div key={p.id} className="lob-p">
              <Avatar p={p} size={ps.length > 15 ? 80 : ps.length > 10 ? 104 : ps.length > 8 ? 124 : ps.length > 5 ? 138 : 184} />
              {p.id === room.hostId && <span className="lob-crown"><Icon n="crown" s={52} /></span>}
              <span className="lob-n">{p.name}</span>
              {stars && <span className="lob-star"><Icon n="star" s={26} />{room.stars[p.id] ?? 0}</span>}
            </div>
          ))}
          {!ps.length && <div className="lob-empty">{t("Players will show up here")}</div>}
        </div>
      </div>
      <div className="lob-games">
        {setup.games.map((m) => {
          const id = m.id, w = room.wishes[id] ?? [], ok = ps.length >= m.min;
          return (
            <button key={id} className={`card g-${id} ${w.length ? "is-hot" : ""} ${ok ? "" : "is-shut"}`} onClick={() => { unlock(); void net.cmd({ c: "start", game: id }); }}>
              <span className="card-i"><Thumb id={id} /><em>{t("{a}–{b} min", { a: m.minutes[0], b: m.minutes[1] })}</em><span className="card-w">{w.slice(0, 5).map((x) => <Avatar key={x} p={find(room, x)} size={46} />)}</span></span>
              <span className="card-t"><Fit max={30} min={14}>{t(m.title)}</Fit></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Podium({ room, night }: { room: RoomView; night: boolean }) {
  const res = room.history[room.history.length - 1];
  const rows = night
    ? (() => { const s = room.players.filter((p) => room.stars[p.id]).sort((a, b) => room.stars[b.id] - room.stars[a.id]); return s.map((p) => ({ pid: p.id, score: room.stars[p.id], place: s.findIndex((q) => room.stars[q.id] === room.stars[p.id]) + 1, stars: 0 })); })()
    : res?.places ?? [];
  // The finale keeps one title per person, the latest, so everybody gets a mention and it fits.
  const awards = night ? [...new Map(room.history.flatMap((h) => h.awards).map((a) => [a.pid, a])).values()] : res?.awards ?? [];
  const top = rows.slice(0, 3), rest = rows.slice(3);
  const lay = top.length === 3 ? [top[1], top[0], top[2]] : top;
  return (
    <div className={`podium ${night ? "is-night" : ""} ${rest.length > 12 ? "has-crowd" : ""}`}>
      <Confetti n={night ? 110 : 70} />
      <h1 className="pod-t">{night ? t("Champion of the night") : t(gameOf(res.game).title)}</h1>
      <div className="pod-steps">
        {lay.map((r) => {
          const p = find(room, r.pid);
          return (
            <div key={r.pid} className={`step s${r.place}`} style={{ animationDelay: `${[0, 1.7, 0.9, 0.2][r.place] ?? 0}s` }}>
              {r.place === 1 && r.score > 0 && <span className="step-c"><Icon n="crown" s={96} /></span>}
              <Avatar p={p} size={r.place === 1 ? 240 : 180} />
              <span className="step-n">{p?.name}</span>
              <span className="step-b"><b>{r.place}</b><span>{night ? <><Icon n="star" s={36} /> {r.score}</> : <Count to={r.score} delay={900} />}</span></span>
            </div>
          );
        })}
      </div>
      <div className={`pod-side ${rest.length > 12 ? "is-tight is-crowd" : rest.length + awards.length > 7 ? "is-tight" : ""}`}>
        {rest.length > 0 && <div className="pod-rest">{rest.map((r) => <div key={r.pid}><b>{r.place}</b><Avatar p={find(room, r.pid)} size={64} /><span>{find(room, r.pid)?.name}</span><i>{num(r.score)}</i></div>)}</div>}
        {awards.length > 0 && <div className="pod-aw"><h3>{night ? t("Titles of the night") : t("Special awards")}</h3>{awards.slice(-(rest.length > 12 ? 3 : rest.length > 5 ? 6 : 8)).map((a, i) => <div key={i} style={{ animationDelay: `${2.4 + i * 0.5}s` }}><Avatar p={find(room, a.pid)} size={64} /><span><b>{t(a.title)}</b><em>{find(room, a.pid)?.name}</em></span></div>)}</div>}
      </div>
      <p className="pod-hint">{night ? t("What a night!") : t("Stars count for the whole night. {name} picks what's next", { name: find(room, room.hostId)?.name ?? t("The host") })}</p>
    </div>
  );
}

/** Seconds in the air: the big ones are heavier. */
const flight = (s: number) => 3.2 + (s - 1) * 1.2;
function Reactions({ room }: { room: RoomView }) {
  const seen = useRef<number | null>(null);
  const [live, set] = useState<(Reaction & { x: number })[]>([]);
  useEffect(() => {
    const rs = room.reactions ?? [];
    if (seen.current === null) { seen.current = rs.length ? rs[rs.length - 1].id : 0; return; }
    const fresh = rs.filter((r) => r.id > seen.current!);
    if (!fresh.length) return;
    seen.current = fresh[fresh.length - 1].id;
    set((l) => [...l, ...fresh.map((f) => ({ ...f, x: 6 + Math.random() * 86 }))].slice(-40));
    for (const f of fresh) setTimeout(() => set((l) => l.filter((x) => x.id !== f.id)), flight(f.s) * 1000);
  }, [room.reactions]);
  return <div className="reacts">{live.map((r) => <span key={r.id} className={r.id % 2 ? "is-left" : ""} style={{ left: `${r.x}%`, animationDuration: `${flight(r.s)}s`, zIndex: Math.round(r.s * 10) }}>
    <img className={`r-${REACTIONS[r.r]}`} src={`/art/r/${REACTIONS[r.r]}.${r.k + 1}.webp`} alt="" style={{ width: 120 * r.s, height: 120 * r.s }} /><em>{find(room, r.pid)?.name}</em>
  </span>)}</div>;
}

/** Tells the room when somebody drops off or comes back. */
function Toasts({ room }: { room: RoomView }) {
  const was = useRef<Map<string, boolean> | null>(null);
  const met = useRef(new Set<string>());
  const [list, set] = useState<{ id: number; pid: string; text: string }[]>([]);
  const pending = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const add = (pid: string, text: string) => { const id = Math.random(); set((l) => [...l.slice(-2), { id, pid, text }]); setTimeout(() => set((l) => l.filter((x) => x.id !== id)), 4500); };
  useEffect(() => {
    const cur = new Map(room.players.map((p) => [p.id, p.online]));
    if (was.current) for (const [id, on] of cur) {
      const old = was.current.get(id);
      if (old === undefined) { if (on) add(id, t("is in")); } else if (old && !on) {
        // A quick app switch isn't news.
        pending.current.set(id, setTimeout(() => { pending.current.delete(id); add(id, t("dropped off. The seat is kept")); }, 6000));
      } else if (!old && on) { const wait = pending.current.get(id); if (wait) { clearTimeout(wait); pending.current.delete(id); } else if (met.current.has(id)) { add(id, t("is back")); sfx("join"); } else add(id, t("is in")); }
    }
    was.current = cur;
    for (const [id, on] of cur) if (on) met.current.add(id);
  }, [room.players]);
  if (!room.game) return null; // the lobby shows everyone anyway
  return <div className="toasts">{list.map((x) => { const p = find(room, x.pid); return p ? <div key={x.id}><Avatar p={p} size={56} /><span><b>{p.name}</b> {x.text}</span></div> : null; })}</div>;
}

function useCues(room: RoomView | null, onMoment: () => void, onPhoto: () => void) {
  const last = useRef(0), first = useRef(true);
  const key = room?.game?.key ?? "";
  useEffect(() => stopReading, [key]); // runs before the cues of the next phase
  useEffect(() => {
    if (!room?.cues) return;
    for (const c of room.cues) {
      if (c.id <= last.current) continue;
      last.current = c.id;
      if (first.current && net.now() - c.at > 2500) continue; // don't replay the past after a refresh
      if (c.kind === "sfx" && c.name === "moment") onMoment();
      else if (c.kind === "sfx" && c.name === "photo") onPhoto();
      else if (c.kind === "say") void say(c.name); else if (c.kind === "read") void read(c.name); else sfx(c.name);
    }
    first.current = false;
  }, [room?.cues]);
}

const PAUSE: Record<string, Msg> = { host: msg("The host paused the game. Snacks, hugs, a trip to the loo"), tv: msg("The screen is back"), empty: msg("Waiting for somebody to come back") };

function App() {
  const { state: live, status } = useNet();
  const [room, cut] = useCut(live);
  const [err, setErr] = useState("");
  const [, bump] = useState(0);
  const [test, setTest] = useState<number | undefined>();
  const [idle, setIdle] = useState(false);
  const [sure, setSure] = useState(false);
  const [shot, setShot] = useState(0);
  useCues(live, () => setTest(net.now() + 10_000), () => setShot((n) => n + 1));
  useEffect(() => { if (room?.screen !== "finale") setShot(0); }, [room?.screen]);
  useEffect(() => onSound(() => bump((x) => x + 1)), []);

  useEffect(() => { void begin(); }, []);
  async function begin(fresh = false) {
    setErr("");
    const asked = new URLSearchParams(location.search).get("room");
    let code = fresh ? "" : asked || localStorage.getItem(KEY) || "";
    try {
      if (code) await api(`/api/rooms/${code}`).catch((e) => { if (e.code === 404) code = ""; else throw e; });
      if (!code) code = (await api<{ code: string }>("/api/rooms", { method: "POST", body: JSON.stringify({ lang: lang() }) })).code;
      localStorage.setItem(KEY, code);
      history.replaceState(null, "", `?room=${code}`);
      net.open({ room: code, tv: "1" });
    } catch (e) { setErr((e as Error).message); setTimeout(() => void begin(fresh), 4000); }
  }
  useEffect(() => { if (status === "gone") { localStorage.removeItem(KEY); void begin(true); } }, [status]);

  // Any key or click unlocks sound; the pointer hides itself.
  useEffect(() => {
    let sleep: ReturnType<typeof setTimeout>;
    const wake = () => { setIdle(false); clearTimeout(sleep); sleep = setTimeout(() => setIdle(true), 3500); };
    const go = () => { unlock(); wakeful(); wake(); };
    wake();
    addEventListener("pointerdown", go); addEventListener("keydown", go); addEventListener("pointermove", wake);
    return () => { removeEventListener("pointerdown", go); removeEventListener("keydown", go); removeEventListener("pointermove", wake); };
  }, []);

  const g = room?.game ?? null;
  const at = useAddress();
  const tune = !room ? "" : room.paused === "host" ? "" : g ? g.id : room.screen === "lobby" ? "lobby" : room.screen === "finale" ? "finale" : "podium";
  useEffect(() => { void music(tune); }, [tune]);
  useEffect(() => { if (room?.paused) hush(); }, [room?.paused]);
  useEffect(() => {
    // The big pictures come one after another, once the lobby is on the screen.
    let on = true, n = 0;
    const next = () => { const g = setup.games[n++]; if (!on || !g) return; const i = new Image(); i.onload = i.onerror = next; i.src = `/games/${g.id}/key.webp`; };
    const wait = () => setTimeout(next, 800);
    if (document.readyState === "complete") wait(); else addEventListener("load", wait, { once: true });
    return () => { on = false; };
  }, []);

  if (!room) return <Stage theme="g-hub"><div className="boot"><h1 className="lob-t"><Name /></h1><p>{err || t("Turning the lights on")}</p></div></Stage>;
  const input = !!g && (g.waiting.length > 0 || g.canExtend || g.v?.input === true);
  const View = g && TV[g.id];
  if (g && !View) throw new Error(`no screen for ${g.id}`); // this page is older than the server: the guard loads it again
  const bare = !g || g.phase === "intro" || g.phase === "scores" || g.v?.wide;
  return (
    <Stage theme={`g-${g ? g.id : room.screen === "podium" ? room.history[room.history.length - 1].game : "hub"} ${g?.id === "fib" && g.phase === "write" ? "is-front" : ""} ${idle ? "no-cursor" : ""}`}>
      {!g && room.screen === "lobby" && <Lobby room={room} />}
      {!g && room.screen === "podium" && <Podium room={room} night={false} />}
      {!g && room.screen === "finale" && <Wall room={room} shot={shot} qr={<Qr text={`${at.origin}/evening#${room.page}`} size={236} />} />}
      {g && View && <>
        <div className="bg" />
        {g.phase === "intro" ? <Intro id={g.id} /> : g.phase === "scores" ? <Scoreboard key={g.key} g={g} room={room} /> : <main className={`tv-main ${bare ? "is-wide" : ""}`}><View key={g.id} g={g} room={room} /></main>}
        {g.phase !== "intro" && <header className="tv-top"><span className="tv-name">{t(gameOf(g.id).title)}</span><span className="tv-code">{at.host} <b>{spaced(room.code)}</b></span></header>}
        {g.phase !== "intro" && g.phase !== "scores" && <TimerBadge t={g.timer} input={input} />}
        {!bare && <PlayerStrip g={g} room={room} input={input} />}
      </>}
      <Curtain cut={cut} />
      <Reactions room={live ?? room} />
      <Toasts room={room} />
      <div className="corner">
        <MomentChip at={room.momentAt} />
        {!g && room.screen === "lobby" && room.history.length > 0 && <button className="mini is-wide" onClick={() => void net.cmd({ c: "finale" })}>{t("Photo and results")}</button>}
        {!g && room.screen === "finale" && <button className="mini is-wide" onClick={() => void net.cmd({ c: "lobby" })}>{t("Back to the games")}</button>}
        {!g && room.screen === "lobby" && setup.langs.length > 1 && <button className="mini is-wide" onClick={() => void net.cmd({ c: "lang", lang: setup.langs[(setup.langs.indexOf(room.lang) + 1) % setup.langs.length] })}>{languageName(room.lang)}</button>}
        {!g && room.screen === "lobby" && screens.Corner && <screens.Corner tv />}
        {!g && room.screen === "lobby" && <button className="mini is-wide" onBlur={() => setSure(false)} onClick={() => { if (room.players.length && !sure) return setSure(true); setSure(false); void begin(true); }}>{sure ? t("Sure? The scores stay in the old one") : t("New room")}</button>}
        <button className="mini" aria-label={t("Sound")} onClick={() => setMuted(!isMuted())}><Icon n={isMuted() ? "mute" : "sound"} s={34} /></button>
        {g && <button className="mini" aria-label={t("Pause")} onClick={() => void net.cmd({ c: room.paused ? "resume" : "pause" })}><Icon n={room.paused ? "play" : "pause"} s={34} /></button>}
      </div>
      {room.paused && room.paused !== "moment" && <div className="veil"><div className="veil-in"><h2>{t("Pause")}</h2><p>{t(PAUSE[room.paused])}</p></div></div>}
      {!soundReady() && <button className="unlock" onClick={unlock}><Icon n="sound" s={44} /> {t("Press OK to turn the sound on")}</button>}
      {status === "connecting" && <div className="lost"><Icon n="wifi" s={34} /> {t("Reconnecting")}</div>}
      <MomentShow at={room.momentAt} test={test} onDone={() => setTest(undefined)} />
    </Stage>
  );
}

// TVs dim after a few still minutes.
const wakeful = () => keepAwake(true);

void setLang(guessLang()).then(() => guard("tv", () => createRoot(document.getElementById("root")!), <App />));
