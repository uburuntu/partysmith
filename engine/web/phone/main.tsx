import { num, t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { cut } from "../../shared/emoji.ts";
import type { Command, GameId, JoinInfo, Pace, RoomView } from "../../shared/types.ts";
import type { Msg } from "../../shared/msg.ts";
import { msg } from "../../shared/msg.ts";
import { canFeel, isStill, setStill } from "./feel.ts";
import { Reacts } from "./reacts.tsx";
import { MAX_NAME } from "../../shared/types.ts";
import { guessLang, setLang } from "../i18n.ts";
import { gameOf, setup } from "../setup.ts";
import { api, net, useNet } from "../net.ts";
import { Avatar, Confetti, find, Icon, pts, Specks, spaced, useLeft } from "../ui/common.tsx";
import { PHONE } from "virtual:phone";
import { Btn, feel, LookUp, Sheet } from "./kit.tsx";
import { AvatarGrid, Cropper, JoinForm, PhotoButton, uploadPhoto } from "./join.tsx";
import { Home, languageName } from "./home.tsx";
import { onToast, toast, toastText } from "./toast.ts";
import { store } from "./store.ts";
import { keepAwake } from "../ui/awake.ts";
import { guard } from "../ui/guard.tsx";
import { Thumb } from "../ui/thumb.tsx";
import { screens } from "../event.ts";
import "../ui/fonts.css";
import "../ui/base.css";
import "./phone.css";

// The TV's own browser opened the short address: send it to the big screen.
if (/web0s|webos|smart-?tv|tizen|bravia|hbbtv/i.test(navigator.userAgent) && !location.search.includes("k=")) location.replace("/tv");

const cmd = async (c: Command) => { const r = await net.cmd(c); if (!r.ok) toast(t(r.err ?? "That didn't work")); return r.ok; };

/** A title with a long word gets smaller letters, so that it isn't cut in the middle. */
const long = (title: string) => { const n = Math.max(...title.split(" ").map((w) => w.length)); return n > 9 ? { fontSize: Math.round(180 / n) } : undefined; };

function Toast() {
  const [, b] = useState(0);
  useEffect(() => onToast(() => b((x) => x + 1)), []);
  const text = toastText();
  return <div role="status">{text && <div className="toast">{text}</div>}</div>; // always there: a screen reader only notices what changes inside
}

function Left({ room }: { room: RoomView }) {
  const g = room.game!;
  const ms = useLeft(g.timer), s = Math.ceil(ms / 1000);
  const mine = g.waiting.includes(room.you!);
  const hot = mine && s <= 10 && g.timer.endsAt !== null;
  useEffect(() => { if (hot && s === 10) feel("hurry"); }, [hot, s]);
  if (!g.waiting.length && !g.canExtend) return null;
  return <span className={`left ${hot ? "hot" : ""}`}><Icon n="clock" s={18} />{s}</span>;
}

/** Whoever came first runs the evening by default, but may not want to. */
function Pass({ room }: { room: RoomView }) {
  const [open, setOpen] = useState(false), others = room.players.filter((p) => p.id !== room.you && p.online);
  if (!others.length) return null;
  if (!open) return <Btn kind="ghost" onClick={() => setOpen(true)}><Icon n="crown" s={22} /> {t("Let somebody else be the host")}</Btn>;
  return <div className="pass"><p>{t("Who picks the games now?")}</p><div>{others.map((p) => <button type="button" key={p.id} onClick={async () => { feel("tap"); if (await cmd({ c: "crown", pid: p.id })) toast(t("{name} picks the games now", { name: p.name })); setOpen(false); }}><Avatar p={p} size={58} /><b>{p.name}</b></button>)}</div><Btn kind="ghost" onClick={() => setOpen(false)}>{t("Cancel")}</Btn></div>;
}

function Lobby({ room, boss }: { room: RoomView; boss: boolean }) {
  const [sel, setSel] = useState<GameId | null>(null);
  const n = room.players.filter((p) => p.online).length;
  const paces: [Pace, string][] = [["calm", t("Relaxed")], ["normal", t("Normal")], ["fast", t("Fast")]];
  return (
    <div className="lob">
      <h1>{boss ? t("Pick a game") : t("What shall we play?")}</h1>
      <p className="lob-p">{boss ? t("Tap a game to start it") : t("Put a heart on what you fancy. {name} starts the game", { name: find(room, room.hostId)?.name ?? t("the host") })}</p>
      <div className="glist">
        {setup.games.map((m) => {
          const id = m.id, w = room.wishes[id] ?? [], on = w.includes(room.you!), open = sel === id;
          return (
            <div key={id} className={`gcard g-${id} ${open ? "is-open" : ""}`}>
              <button type="button" className="gcard-b" aria-expanded={open} onClick={() => setSel(open ? null : id)}>
                <Thumb id={id} />
                <b style={long(t(m.title))}>{t(m.title)}</b><span>{t(m.tagline)}</span>
                {w.length > 0 && <span className="gcard-w">{w.slice(0, 8).map((x) => <Avatar key={x} p={find(room, x)} size={30} />)}</span>}
              </button>
              <button type="button" className={`wish ${on ? "on" : ""}`} aria-label={t("I want this game")} aria-pressed={on} onClick={() => { feel("tap"); void cmd({ c: "wish", game: id }); }}><Icon n="heart" s={28} /></button>
              {open && <div className="gcard-d"><p>{t("{a}–{b} minutes", { a: m.minutes[0], b: m.minutes[1] })}. {m.min > 1 ? t("From {n} {n|player|players}", { n: m.min }) : t("Works alone too")}</p>{boss && <Btn big disabled={n < m.min} onClick={() => void cmd({ c: "start", game: id })}>{n < m.min ? t("{n} more {n|person|people} needed", { n: m.min - n }) : t("Start the game")}</Btn>}</div>}
            </div>
          );
        })}
      </div>
      {boss && <div className="pace"><p>{t("Pace")}</p><div>{paces.map(([p, name]) => <button type="button" key={p} aria-pressed={room.pace === p} className={room.pace === p ? "on" : ""} onClick={() => void cmd({ c: "pace", pace: p })}>{name}</button>)}</div></div>}
      {boss && setup.langs.length > 1 && <div className="pace"><p>{t("Language of the games")}</p><div>{setup.langs.map((l) => <button type="button" key={l} lang={l} aria-pressed={room.lang === l} className={room.lang === l ? "on" : ""} onClick={() => void cmd({ c: "lang", lang: l })}>{languageName(l)}</button>)}</div></div>}
      {boss && room.players.length > 1 && <Pass room={room} />}
      {boss && room.history.length > 0 && <Btn kind="soft" onClick={() => void cmd({ c: "finale" })}><Icon n="star" s={22} /> {t("Group photo and results")}</Btn>}
      {screens.Corner && <screens.Corner tv={false} />}
    </div>
  );
}

function Podium({ room, boss }: { room: RoomView; boss: boolean }) {
  const me = room.you!, night = room.screen === "finale", last = room.history[room.history.length - 1];
  const r = last?.places.find((p) => p.pid === me);
  const mine = (night ? room.history.flatMap((h) => h.awards) : last?.awards ?? []).filter((a) => a.pid === me);
  const rank = [...room.players].filter((p) => (room.stars[p.id] ?? 0) > (room.stars[me] ?? 0)).length + 1;
  return (
    <div className="pod">
      <Avatar p={find(room, me)} size={132} />
      <h1>{night ? t("Place {n} of the night", { n: rank }) : r ? (r.place === 1 ? t("You won!") : t("Place {n}", { n: r.place })) : t("Game over")}</h1>
      {!night && r && <p>{t("{pts}, and for the night +{stars}", { pts: pts(r.score), stars: r.stars })} <Icon n="star" s={18} /></p>}
      {night && <p>{t("{n} {n|star|stars}", { n: room.stars[me] ?? 0 })}</p>}
      {mine.map((a, i) => <div key={i} className="pod-a"><Icon n="crown" s={24} /> {t(a.title)}</div>)}
      {night && boss && <Btn big onClick={() => void cmd({ c: "photo" })}><Icon n="camera" s={26} /> {t("Three, two, one, photo")}</Btn>}
      {room.page && <a className="btn b-soft pod-page" href={`/evening#${room.page}`} target="_blank" rel="noreferrer">{t("Page of the night")}</a>}
      {boss ? <div className="pod-b"><Btn big={!night} kind={night ? "soft" : "main"} onClick={() => void cmd({ c: "lobby" })}>{t("Pick the next game")}</Btn><Btn kind="soft" onClick={() => void cmd({ c: "again" })}>{t("Play it again")}</Btn>{!night && room.history.length > 1 && <Btn kind="ghost" onClick={() => void cmd({ c: "finale" })}>{t("Results of the night")}</Btn>}</div> : <p className="dim">{t("{name} is picking what's next", { name: find(room, room.hostId)?.name ?? t("The host") })}</p>}
    </div>
  );
}

function Menu({ room, boss, onClose, onLeft }: { room: RoomView; boss: boolean; onClose: () => void; onLeft: () => void }) {
  const me = find(room, room.you)!;
  const [tab, setTab] = useState<"" | "me" | "people">("");
  const [name, setName] = useState(me.name);
  const [file, setFile] = useState<File | null>(null);
  const [sure, setSure] = useState("");
  const [, calm] = useState(isStill());
  const g = room.game;
  const ask = (k: string, f: () => void) => () => { if (sure === k) { setSure(""); f(); } else setSure(k); };
  let body: ReactNode;
  if (tab === "me") body = <>
    <h2>{t("Name and face")}</h2>
    <div className="join-me"><Avatar p={me} size={110} /></div>
    <input className="name" value={name} aria-label={t("Your name")} onChange={(e) => setName(cut(e.target.value, MAX_NAME))} />
    {name.trim() !== me.name && <Btn disabled={!name.trim()} onClick={async () => { if (await cmd({ c: "profile", name })) toast(t("Name saved")); }}>{t("Save the name")}</Btn>}
    <PhotoButton onFile={setFile}>{t("Use a photo")}</PhotoButton>
    <AvatarGrid value={me.avatar.kind === "char" ? me.avatar.id : null} onPick={(n) => void cmd({ c: "profile", char: n })} />
    <Btn kind="ghost" onClick={() => setTab("")}>{t("Back")}</Btn>
  </>;
  else if (tab === "people") body = <>
    <h2>{t("Players")}</h2>
    <div className="ppl">{room.players.map((p) => <div key={p.id}><Avatar p={p} size={52} /><b>{p.name}{p.id === room.hostId && <Icon n="crown" s={18} />}<em>{p.online ? "" : t("offline")}</em></b>{p.id !== me.id && <><button type="button" onClick={() => void cmd({ c: "crown", pid: p.id })}>{t("Make host")}</button><button type="button" className="bad" onClick={ask("k" + p.id, () => void cmd({ c: "kick", pid: p.id }))}>{sure === "k" + p.id ? t("Sure?") : t("Remove")}</button></>}</div>)}</div>
    <Btn kind="ghost" onClick={() => setTab("")}>{t("Back")}</Btn>
  </>;
  else body = <>
    <h2>{t("Room {code}", { code: spaced(room.code) })}</h2>
    {boss && g && <div className="menu-g">
      <Btn kind="soft" onClick={() => { void cmd({ c: room.paused ? "resume" : "pause" }); onClose(); }}><Icon n={room.paused ? "play" : "pause"} s={22} /> {room.paused ? t("Carry on") : t("Pause")}</Btn>
      <Btn kind="soft" onClick={() => { void cmd({ c: "skip", key: g.key }); onClose(); }}><Icon n="next" s={22} /> {t("Skip this step")}</Btn>
      <Btn kind="danger" onClick={ask("quit", () => { void cmd({ c: "quit" }); onClose(); })}>{sure === "quit" ? t("Sure? No results will be saved") : t("End the game")}</Btn>
    </div>}
    <Btn kind="soft" onClick={() => setTab("me")}><Icon n="pencil" s={22} /> {t("Name and face")}</Btn>
    {boss && <Btn kind="soft" onClick={() => setTab("people")}><Icon n="crown" s={22} /> {t("Players and host")}</Btn>}
    {boss && !g && setup.moment && <Btn kind="soft" onClick={() => { void cmd({ c: "moment" }); onClose(); }}><Icon n="star" s={22} /> {t("Rehearse the big moment")}</Btn>}
    {canFeel && <Btn kind="soft" onClick={() => { setStill(!isStill()); calm(isStill()); if (!isStill()) feel("good"); }}><Icon n={isStill() ? "mute" : "sound"} s={22} /> {isStill() ? t("Vibration is off") : t("Vibration is on")}</Btn>}
    <Btn kind="ghost" onClick={ask("leave", async () => { await cmd({ c: "leave" }); onLeft(); })}><Icon n="exit" s={22} /> {sure === "leave" ? t("Sure you want to leave for good?") : t("Leave the room")}</Btn>
    <p className="dim">{t("You can simply close the page: your seat and points are kept.")}</p>
    {setup.privacy && <p className="dim"><a href={setup.privacy} target="_blank" rel="noreferrer">{t("Rules, privacy, report")}</a></p>}
  </>;
  return <><Sheet name={t("Menu")} at={tab} onClose={onClose}><button type="button" className="sheet-x" aria-label={t("Close")} onClick={onClose}><Icon n="close" /></button>{body}</Sheet>
    {file && <Cropper file={file} onClose={() => setFile(null)} onDone={async (b) => { setFile(null); try { await uploadPhoto(room.code, store.seat(room.code)!.token, b); toast(t("Photo is in")); } catch (e) { toast((e as Error).message); } }} />}
  </>;
}

/** Between rounds: what the round brought, the place, and who is next to catch. */
function Standing({ g, room, me, place }: { g: NonNullable<RoomView["game"]>; room: RoomView; me: string; place: number }) {
  const cur = (p: string) => g.scores[p] ?? 0, got = cur(me) - (g.prev[me] ?? 0);
  const was = g.players.filter((p) => (g.prev[p] ?? 0) > (g.prev[me] ?? 0)).length + 1, began = g.players.some((p) => (g.prev[p] ?? 0) > 0), up = began ? was - place : 0;
  const ahead = g.players.filter((p) => cur(p) > cur(me)).sort((a, b) => cur(a) - cur(b))[0];
  const behind = g.players.filter((p) => cur(p) < cur(me)).sort((a, b) => cur(b) - cur(a))[0];
  useEffect(() => { const wait = setTimeout(() => feel(place === 1 && cur(me) ? "win" : got > 0 ? "good" : "tap"), 1300); return () => clearTimeout(wait); }, []);
  return (
    <div className="ph-score">
      {place === 1 && cur(me) > 0 && <Confetti n={34} />}
      <Avatar p={find(room, me)} size={110} />
      <h1>{t("Place {n}", { n: place })}</h1><p>{pts(cur(me))}</p>
      {got > 0 && <b className="got">+{num(got)}</b>}
      {up > 0 && <p className="ph-up">{t("Up {n} {n|place|places}", { n: up })}</p>}
      {ahead ? <p className="ph-next"><Avatar p={find(room, ahead)} size={34} /><span>{t("{name} is {n} ahead", { name: find(room, ahead)?.name ?? "", n: cur(ahead) - cur(me) })}</span></p>
        : behind && <p className="ph-next"><Avatar p={find(room, behind)} size={34} /><span>{t("{name} is {n} behind", { name: find(room, behind)?.name ?? "", n: cur(me) - cur(behind) })}</span></p>}
    </div>
  );
}

const PAUSED: Record<string, [Msg, Msg]> = {
  host: [msg("Pause"), msg("Time to refill your glass")], tv: [msg("The big screen went off"), msg("The game will wait. Open it on the TV again")],
  empty: [msg("Pause"), msg("Getting back into the game")], moment: [setup.moment?.title || msg("Hooray!"), setup.moment?.phones || msg("Look at the big screen, the game will wait")],
};

function Room({ room, status, onLeft }: { room: RoomView; status: string; onLeft: () => void }) {
  const [menu, setMenu] = useState(false);
  const me = find(room, room.you), g = room.game, boss = room.hostId === room.you;
  const View = g && PHONE[g.id];
  if (g && !View) throw new Error(`no screen for ${g.id}`); // this page is older than the server: the guard loads it again
  const busy = !!g && (g.waiting.length > 0 || g.canExtend);
  useEffect(() => { window.scrollTo(0, 0); }, [g?.key, room.screen]);
  const turn = !!g && g.waiting.includes(room.you!);
  useEffect(() => { if (turn) feel("turn"); }, [g?.key, turn]);
  if (!me) return null;
  const theme = g ? g.id : room.screen === "podium" ? room.history[room.history.length - 1].game : "hub";
  const place = g ? g.players.filter((p) => (g.scores[p] ?? 0) > (g.scores[me.id] ?? 0)).length + 1 : 0;
  return (
    <div className={`phone g-${theme}`}>
      <div className="ph-bg" />
      <header className="ph-top">
        <button type="button" className="ph-me" onClick={() => setMenu(true)}><Avatar p={me} size={42} /><span><b>{me.name}{boss && <Icon n="crown" s={16} />}</b><em>{g ? pts(g.scores[me.id] ?? 0) : t("{n} {n|star|stars}", { n: room.stars[me.id] ?? 0 })}</em></span></button>
        {g && <Left room={room} />}
        <button type="button" className="ph-menu" aria-label={t("Menu")} onClick={() => setMenu(true)}><Icon n="menu" s={28} /></button>
      </header>
      <main className="ph-main">
        {!g && room.screen === "lobby" && <Lobby room={room} boss={boss} />}
        {!g && room.screen !== "lobby" && <Podium room={room} boss={boss} />}
        {g && g.phase === "intro" && <div className="ph-intro"><h1>{t(gameOf(g.id).title)}</h1><ol>{gameOf(g.id).rules.map((r, i) => <li key={i}>{t(r)}</li>)}</ol>{boss && <Btn big onClick={() => void cmd({ c: "skip", key: g.key })}>{t("Everybody got it, let's go")}</Btn>}</div>}
        {g && g.phase === "scores" && <Standing key={g.key} g={g} room={room} me={me.id} place={place} />}
        {g && g.phase !== "intro" && g.phase !== "scores" && View && (g.players.includes(me.id) ? <View key={g.id} g={g} room={room} /> : <LookUp title={t("You're in from the next round")} />)}
        {g && g.canExtend && turn && <button type="button" className="more" onClick={() => void cmd({ c: "more" })}><Icon n="clock" s={18} /> {t("30 more seconds for everybody")}</button>}
        {g && !busy && boss && g.phase !== "intro" && !room.paused && g.v?.input !== true && <button type="button" className="more" onClick={() => void cmd({ c: "skip", key: g.key })}><Icon n="next" s={18} /> {t("Next")}</button>}
      </main>
      {!busy && g?.v?.input !== true && g?.phase !== "intro" && <Reacts />}
      {room.paused && g && <div className="ph-veil"><h1>{t(PAUSED[room.paused][0])}</h1><p>{t(PAUSED[room.paused][1])}</p>{boss && room.paused !== "tv" && <Btn big onClick={() => void cmd({ c: "resume" })}>{t("Carry on")}</Btn>}{boss && room.paused === "tv" && <Btn kind="ghost" onClick={() => void cmd({ c: "quit" })}>{t("End the game")}</Btn>}</div>}
      {!g && !room.tvOnline && <div className="ph-note">{t("The TV isn't connected. Open {url} on it", { url: `${location.host}/tv` })}</div>}
      {status !== "on" && <div className="ph-lost" role="status"><Icon n="wifi" s={20} /> {t("Reconnecting")}</div>}
      {menu && <Menu room={room} boss={boss} onClose={() => setMenu(false)} onLeft={onLeft} />}
    </div>
  );
}

function App() {
  const { state: room, status } = useNet();
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get("k")?.replace(/\D/g, "").slice(0, 6) || store.last());
  const [info, setInfo] = useState<JoinInfo | null>(null);
  const [err, setErr] = useState("");
  const [try_, again] = useState(0);
  const away = useRef(false);

  useEffect(() => {
    if (!code) return;
    let on = true;
    history.replaceState(null, "", `/?k=${code}`);
    const seat = store.seat(code);
    if (seat) { net.open({ room: code, token: seat.token }); return; }
    setErr("");
    api<JoinInfo>(`/api/rooms/${code}`).then((i) => { if (on) { void setLang(i.lang); setInfo(i); } }).catch((e) => {
      if (!on) return;
      setErr(e.message);
      if (e.code === 404 || e.code === 429) { setCode(""); history.replaceState(null, "", "/"); } else setTimeout(() => on && again((x) => x + 1), 3000);
    });
    return () => { on = false; };
  }, [code, try_]);

  useEffect(() => {
    if (status !== "gone") return;
    if (net.why === "replaced") { away.current = true; return; }
    store.dropSeat(code);
    setInfo(null);
    if (net.why === "noroom") { setErr(t("That room is closed. Enter the code from the screen")); setCode(""); history.replaceState(null, "", "/"); }
    else if (net.why === "left") { setCode(""); history.replaceState(null, "", "/"); }
    else { toast(t("You left the room")); again((x) => x + 1); }
  }, [status]);

  // Keep the screen on while playing.
  useEffect(() => {
    // The video costs battery, so only where the browser gives no Wake Lock: old phones and plain http in a home network.
    const lock = () => keepAwake(!("wakeLock" in navigator), true);
    document.addEventListener("visibilitychange", lock); addEventListener("pointerup", lock);
    return () => { document.removeEventListener("visibilitychange", lock); removeEventListener("pointerup", lock); };
  }, []);

  let body: ReactNode;
  if (status === "gone" && net.why === "replaced") body = <main className="join"><h1 className="join-t">{t("The game is open in another window")}</h1><p className="join-s">{t("You can only play in one")}</p><Btn big onClick={() => { const s = store.seat(code); if (s) net.open({ room: code, token: s.token }); }}>{t("Play here")}</Btn></main>;
  else if (!code) body = <Home err={err} onCode={(c) => { setErr(""); setCode(c); }} />;
  else if (room && status !== "gone") body = <Room room={room} status={status} onLeft={() => {}} />;
  else if (info) body = <JoinForm info={info} onOther={() => { setInfo(null); setCode(""); history.replaceState(null, "", "/"); }} onIn={(id, token) => { store.setSeat(code, id, token); net.open({ room: code, token }); }} />;
  else body = <main className="join"><Specks n={18} /><h1 className="join-t">{setup.name}</h1><p className="join-s">{err || t("Coming in")}</p></main>;
  return <>{body}<Toast /></>;
}

void setLang(guessLang()).then(() => guard("phone", () => createRoot(document.getElementById("root")!), <App />));
