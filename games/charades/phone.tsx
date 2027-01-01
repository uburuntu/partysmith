import { t } from "../../engine/web/i18n.ts";
import { useEffect, useRef, useState } from "react";
import { Avatar, find, Fit, pts, useLeft } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { feel, send } from "../../engine/web/phone/kit.tsx";
import type { Feel } from "../../engine/web/phone/feel.ts";
import "./style.css";

/** The same wall of faces during the turn and for fixing an answer after it. */
function Faces({ g, room, tap }: GameProps & { tap: (pid: string) => void }) {
  const others = g.players.filter(id => id !== g.v.actor);
  const cols = others.length < 5 && others.length !== 3 ? 2 : 3;
  const rows = Math.ceil(others.length / cols);
  return <div className={`cp-grid cp-rows-${rows}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
    {others.map(id => {
      const p = find(room, id);
      return <button type="button" data-tap key={id} onClick={() => tap(id)}>
        <Avatar size={110} p={p} /><Fit max={19} min={10}>{p?.name}</Fit>
      </button>;
    })}
  </div>;
}
/** A double tap can straddle a fast server acknowledgement and land on the next word or screen. */
function useTap() {
  const last = useRef(-Infinity);
  return (fn: () => void, what: Feel = "pick") => {
    const now = performance.now();
    if (now - last.current < 450) return;
    last.current = now; feel(what); fn();
  };
}
function Controls({ g, room }: GameProps) {
  const v = g.v, tap = useTap();
  return <div className="cr-phone cp-play">
    <p className="cp-mode">{t(v.title)}</p>
    <div className="cp-card"><Fit key={v.rev} min={19} max={46}>{v.word}</Fit></div>
    <p className="cp-label">{t("Who got it?")}</p>
    <Faces g={g} room={room} tap={pid => tap(() => void send({ k: "hit", pid, rev: v.rev }), "good")} />
    <div className="cp-actions">
      <p>{t("Tapped the wrong name? You can fix it after the bell.")}</p>
      <button type="button" data-tap disabled={!v.skips} onClick={() => tap(() => void send({ k: "skip", rev: v.rev }))}>{t("Skip ({n})", { n: v.skips })}</button>
    </div>
  </div>;
}
interface Word { word: string; pid: string | null; open: boolean }
/** After the bell: first the word it interrupted, then the whole list, where any answer can be changed. */
function Check({ g, room }: GameProps) {
  const v = g.v, words: Word[] = v.words, tap = useTap();
  const [pick, setPick] = useState(-1);
  const i = pick >= 0 ? pick : words.findIndex(w => w.open), w = words[i];
  const fix = (pid: string | null) => tap(() => { setPick(-1); void send({ k: "fix", i, pid, rev: v.rev }); }, "good");
  if (w) return <div className="cr-phone cp-play">
    <p className="cp-mode">{t("Time's up!")}</p>
    <div className="cp-card"><Fit key={i} min={19} max={46}>{w.word}</Fit></div>
    <p className="cp-label">{w.open ? t("Who got this word in time?") : t("Who got it?")}</p>
    <Faces g={g} room={room} tap={fix} />
    <div className="cp-actions">
      {!w.open && <button type="button" data-tap onClick={() => tap(() => setPick(-1))}>{t("Back")}</button>}
      <button type="button" data-tap onClick={() => fix(null)}>{w.open ? t("Nobody made it") : t("Nobody")}</button>
    </div>
  </div>;
  return <div className="cr-phone cp-play">
    <p className="cp-mode">{t("Is everything right?")}</p>
    <p className="cp-label">{t("Tap a word to change who got it.")}</p>
    <div className="cp-list">{words.map((x, n) => <button type="button" data-tap key={n} className={x.pid ? "" : "cp-none"} onClick={() => tap(() => setPick(n))}>
      {x.pid ? <Avatar size={38} p={find(room, x.pid)} /> : <i>?</i>}<b>{x.word}</b><span>{x.pid ? find(room, x.pid)?.name : t("Nobody")}</span>
    </button>).reverse()}</div>
    <div className="cp-actions"><button type="button" data-tap onClick={() => tap(() => void send({ k: "done", rev: v.rev }))}>{t("All correct")}</button></div>
  </div>;
}
function Ready({ g }: Pick<GameProps, "g">) {
  const v = g.v, landed = useLeft(g.timer) <= 5460;
  return <>
    {v.mine && <h2>{t("You're on!")}</h2>}
    <div className="cp-note">{landed ? <><b>{t(v.title)}</b><p>{t(v.rule)}</p></> : <p>{t("Watch the wheel")}</p>}</div>
    {!v.mine && <p>{t("Shout your guesses!")}</p>}
    {v.mine && <><p>{t("When somebody gets it, tap their name. Keep your screen to yourself.")}</p>
      <button type="button" className="btn b-main is-big" data-tap disabled={!landed} onClick={() => { feel("pick"); void send({ k: "start" }); }}>{t("Start!")}</button></>}
  </>;
}
export function Phone({ g, room }: GameProps) {
  const v = g.v, p = find(room, v.actor);
  useEffect(() => { if (v.mine && g.phase === "spin") feel("turn"); }, [g.key]);
  useEffect(() => { if (!v.mine && v.count && g.phase === "show") feel("good"); }, [v.count]);
  if (v.mine && g.phase === "show") return <Controls g={g} room={room} />;
  if (v.mine && g.phase === "last") return <Check g={g} room={room} />;
  return <div className="cr-phone cp-watch">
    <Avatar p={p} size={130} />
    {!v.mine && <><p>{g.phase === "result" ? t("Turn over") : g.phase === "last" ? t("Checking the answers") : t("Performing")}</p><Fit max={34} min={19}>{p?.name}</Fit></>}
    {g.phase === "spin" ? <Ready g={g} /> : g.phase === "last" ? <><h2>{t("Time's up!")}</h2><div className="cp-note"><p>{t("The list is on the screen. Something wrong? Say so now.")}</p></div></> : g.phase === "show" ? <>
      <div className="cp-note"><b>{t(v.title)}</b><p>{t(v.rule)}</p></div>
      <h2>{t("Shout it out!")}</h2><p key={v.count} className="cp-total">{t("Your answers: {n}", { n: v.count })}</p>
    </> : <>
      {v.mine && <h2>{t("Your turn is over")}</h2>}
      <div className="cp-note"><p>{v.mine ? t("Words guessed: {n}", { n: v.count }) : t("Your answers: {n}", { n: v.count })}</p><b>{v.gain ? `+${pts(v.gain)}` : t("No points")}</b></div>
      <p>{t("All the words are on the screen")}</p>
    </>}
  </div>;
}
