import { t } from "../../engine/web/i18n.ts";
import { useEffect, useRef, useState } from "react";
import { Count, Fit, Icon } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { feel, LookUp, send, TextAnswer, Waiting } from "../../engine/web/phone/kit.tsx";
import "./style.css";

function Scale({ poles, value, guess, onTurn }: { poles: string[]; value: number; guess?: number | null; onTurn?: (n: number, flush: boolean) => void }) {
  return <div className="wv-radio">
    <div className="wv-ends">{poles.map(p => <Fit key={p} min={14} max={21}>{p}</Fit>)}</div>
    <div className="wv-track">
      <div className="wv-ticks">
        {[0, 25, 50, 75, 100].map(n => <b key={n} style={{ left: n + "%" }}>{n}</b>)}
        {guess != null && <i className="wv-mark" style={{ left: guess + "%" }} />}
        <i className="wv-pointer" style={{ left: value + "%" }}><b>{value}</b></i>
      </div>
    </div>
    {onTurn && <div className="wv-rail">
      <input aria-label={t("Tuning dial")} type="range" min="0" max="100" value={value}
        onChange={e => onTurn(+e.currentTarget.value, false)} onPointerUp={e => onTurn(+e.currentTarget.value, true)} />
    </div>}
  </div>;
}

/** The number in words: what kind of clue it calls for. */
export function hint(poles: string[], n: number): string {
  const [a, b] = poles.map(p => t("“{a}”", { a: p }));
  return n <= 12 ? t("nearly the very end, {pole}", { pole: a }) : n < 40 ? t("closer to {pole}, but not all the way", { pole: a }) : n <= 60 ? t("about the middle") : n < 88 ? t("closer to {pole}, but not all the way", { pole: b }) : t("nearly the very end, {pole}", { pole: b });
}

function Tuner({ g }: Pick<GameProps, "g">) {
  const v = g.v;
  const [value, set] = useState<number>(v.value ?? 50);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), latest = useRef(value);
  const last = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const save = () => {
    last.current = Date.now();
    void send({ k: "draft", v: latest.current });
  };
  const turn = (n: number, flush: boolean) => {
    if (Math.floor(n / 10) !== Math.floor(latest.current / 10)) feel("tick");
    set(n); latest.current = n;
    clearTimeout(timer.current);
    const wait = 160 - (Date.now() - last.current);
    if (flush || wait <= 0) save();
    else timer.current = setTimeout(save, wait);
  };
  const locked = v.locked && value === v.value;
  return <>
    <Scale poles={v.poles} value={value} onTurn={turn} />
    <p className="wv-hint">{locked ? t("Got it. You can still move it") : t("What's the number? Move the slider")}</p>
    <button type="button" className="btn b-main is-big" data-tap disabled={locked} onClick={() => {
      clearTimeout(timer.current); feel("send"); void send({ k: "lock", v: value });
    }}>{locked ? <><Icon n="check" s={24} />{t("Got it")}</> : t("My answer: {n}", { n: value })}</button>
  </>;
}

function Result({ g }: Pick<GameProps, "g">) {
  const v = g.v;
  const [ready, set] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => { set(true); if (v.gain) feel(v.sync ? "win" : "good"); }, 900);
    return () => clearTimeout(timer);
  }, []);
  if (!ready) return <LookUp />;
  const caption = v.mine ? t("Hits from your hint: {n}", { n: v.hits }) : v.value == null ? t("No answer") : t("Your answer: {n}", { n: v.value });
  return <div className="wv-phone">
    <h2>{v.sync ? t("The whole room is on the same wavelength!") : t("The number: {n}", { n: v.target })}</h2>
    <Scale poles={v.poles} value={v.target} guess={v.value} />
    <p className="wv-hint">{caption}</p>
    {v.trial ? <p className="wv-tell">{v.gain ? t("In the game that would be {n} {n|point|points}.", { n: v.gain }) : t("The closer to the number, the more points.")} {t("Now you get your own number and write the hint yourself.")}</p> : v.gain > 0 && <strong className="wv-gain">+<Count to={v.gain} /></strong>}
  </div>;
}

export function Phone({ g: game, room }: GameProps) {
  // The practice round comes from the rules, not from the content, so it is translated here.
  const g = game.v.trial ? { ...game, v: { ...game.v, poles: game.v.poles.map((x: string) => t(x)), text: t(game.v.text) } } : game;
  const v = g.v;
  if (v.kind === "clue") {
    if (v.done) return <Waiting g={g} room={room} title={t("Hint accepted")} onEdit={() => void send({ k: "edit" })}><p>{v.draft}</p></Waiting>;
    return <div className="wv-phone">
      <h2>{t("Your secret number:")} {v.target}</h2>
      <p className="wv-tell">{t("That's {where}. Write what you would put there: the others will read it and guess the number.", { where: hint(v.poles, v.target) })}</p>
      <Scale poles={v.poles} value={v.target} />
      <p className="wv-hint">{t("One or two words, no digits")}</p>
      <TextAnswer k={g.key} value={v.draft} max={30} placeholder={t("Your hint")} onDraft={text => void send({ k: "draft", text })} onSend={text => send({ k: "send", text })} />
    </div>;
  }
  if (v.kind === "guess") return <div className="wv-phone">
    <p className="wv-kicker">{v.trial ? t("A practice round. The hint:") : v.last ? t("Last hint! Double points") : v.mine ? t("Your hint") : t("The hint")}</p>
    <Fit className="wv-word" max={36} min={18}>{v.text}</Fit>
    {v.mine ? <><Scale poles={v.poles} value={v.target} /><p className="wv-hint">{t("Your number: {n}. Poker face while the others guess", { n: v.target })}</p></> : <Tuner key={g.key} g={g} />}
  </div>;
  if (v.kind === "reveal") return <Result key={g.key} g={g} />;
  return <LookUp title={g.phase === "tune" ? t("Look at the big screen") : t("You're in from the next hint")} />;
}
