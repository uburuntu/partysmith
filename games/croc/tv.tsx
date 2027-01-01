import { t } from "../../engine/web/i18n.ts";
import { useEffect } from "react";
import { Avatar, Confetti, Count, find, Fit, useLeft } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { say } from "../../engine/web/tv/audio.ts";
import { net } from "../../engine/web/net.ts";
import "./style.css";

// The engine has no delayed cues. These takes follow the reel and the reveal locally.
const announce = (clip: string | null) => { if (clip) void say(clip); };
function Lights() {
  return <div className="cr-lights" aria-hidden="true">
    {Array.from({ length: 3 }, (_, i) => <div key={i}><i /><i /><i /><i /><i /></div>)}
  </div>;
}
function Face() {
  return <><i className="cr-eyes"><i /><i /></i><i className="cr-teeth"><i /><i /><i /><i /></i></>;
}
function Star({ g, room, big = false }: GameProps & { big?: boolean }) {
  const p = find(room, g.v.actor);
  return <div className="cr-star">
    <div className="cr-portrait"><Avatar p={p} size={big ? 430 : 180} /></div>
    <div className="cr-scarf"><Fit min={28} max={big ? 62 : 48}>{p?.name || t("Player")}</Fit></div>
  </div>;
}
const ticks = [160, 310, 460, 610, 760, 910, 1060, 1210, 1370, 1550, 1750, 1970, 2230, 2550, 2970, 3540];
function Spin({ g, room }: GameProps) {
  const v = g.v;
  const step = useStage(ticks, g.key, i => {
    if (i === ticks.length) { sfx("ding"); announce(v.lines.mode); }
    else if (i === ticks.length - 3) sfx("drum");
    else sfx("tick");
  });
  const on = step === ticks.length, idx = v.reel.indexOf(v.title) + step - ticks.length;
  const item = (d: number) => v.reel[(idx + d + 20) % v.reel.length];
  return <div className="cr-tv cr-spin">
    <div className="cr-side"><p className="cr-turn">{v.n === v.of ? t("Last turn") : t("Turn {n} of {of}", { n: v.n, of: v.of })}</p><Star g={g} room={room} big /></div>
    <div className="cr-side">
      <div className="cr-head cr-machine"><Face />
        <div className="cr-slot"><div key={step} className={on ? "cr-land" : "cr-roll"}>
          <span>{t(item(-1))}</span><strong>{t(item(0))}</strong><span>{t(item(1))}</span>
        </div></div>
      </div>
      <div className="cr-instruct">{on ? <p key="rule">{t(v.rule)}</p> : <p>{t("How will it be shown?")}</p>}</div>
    </div>
  </div>;
}
interface Play { word: string; pid: string | null; time: number; bonus: number }
function Clock({ g }: Pick<GameProps, "g">) {
  const seconds = Math.ceil(useLeft(g.timer) / 1000);
  useEffect(() => {
    if (!g.timer.endsAt) return;
    if (g.phase === "last") return;
    if (seconds === 10) announce(g.v.lines.ten);
    // TimerBadge in the shell ticks for the final five seconds.
    if (seconds <= 10 && seconds > 5) sfx("tick");
  }, [seconds]);
  return <div className={`cr-head cr-clock ${seconds <= 10 ? "cr-hot" : ""}`}><Face /><strong key={seconds}>{seconds}</strong></div>;
}
function Combo({ g }: Pick<GameProps, "g">) {
  const v = g.v, ms = v.until - net.now();
  if (!v.streak || ms <= 0) return null;
  return <div key={v.until} className="cr-combo" style={{ animationDelay: `${ms}ms` }}>
    <b>{v.streak} {t("in a row")}</b> {v.bonus ? t("+{n} for both", { n: v.bonus }) : v.streak === 1 ? t("Two more for the bonus") : t("One more for the bonus")}
    <i style={{ animationDuration: `${ms}ms` }} />
  </div>;
}
function Show({ g, room }: GameProps) {
  const v = g.v;
  return <div className="cr-tv cr-show">
    <div className="cr-side">
      <Star g={g} room={room} /><h2>{t(v.title)}</h2><p className="cr-rule">{t(v.rule)}</p>
      <Clock g={g} />
    </div>
    <div className="cr-side cr-board">
      <div className="cr-counter">{t("Guessed")} <b key={v.count}><Count from={Math.max(0, v.count - 1)} to={v.count} ms={230} /></b></div>
      <div className="cr-feed">
        {!v.count && <div className="cr-empty"><strong>{t("Shout it out!")}</strong><p>{t("200 points for a guess.")}<br />{t("150 for the performer.")}</p><p>{t("Get three in a row within 8 seconds of each other and you both get a bonus.")}</p></div>}
        {v.feed.map((p: Play) => <div className="cr-hit" key={p.word}>
          <Avatar p={find(room, p.pid)} size={96} /><Fit min={28} max={52}>{p.word}</Fit><b>+{200 + p.bonus}</b>
        </div>)}
      </div>
      <Combo g={g} />
    </div>
  </div>;
}
/** The performer is fixing the list on the phone. Everybody sees it here and can object before it counts. */
function Check({ g, room }: GameProps) {
  const v = g.v, words: (Play & { open?: boolean })[] = v.words, size = words.length > 14 ? `cr-dense cr-tiny ${words.length > 16 ? "cr-three" : ""}` : words.length > 6 ? "cr-dense" : "";
  return <div className="cr-tv cr-show">
    <div className="cr-side">
      <Star g={g} room={room} /><h2>{t("Time's up!")}</h2><p className="cr-rule">{t("Points for the wrong person? Say so now.")}</p>
      <Clock g={g} />
    </div>
    <div className="cr-side cr-board">
      <div className="cr-counter">{t("Guessed")} <b key={v.count}>{v.count}</b></div>
      <div className={`cr-list cr-check ${size}`}>
        {words.map((p, i) => <div key={`${i}${p.pid}`} className={`cr-slip ${p.pid ? "" : "cr-miss"}`}>
          {p.pid ? <Avatar p={find(room, p.pid)} size={size.includes("tiny") ? 50 : 72} /> : <b>?</b>}<Fit min={20} max={size ? 42 : 50}>{p.open ? t("The last word") : p.word}</Fit>
        </div>).reverse().slice(0, 27)}
      </div>
    </div>
  </div>;
}
function Result({ g, room }: GameProps) {
  const v = g.v, words: Play[] = v.words, pages = Math.ceil(words.length / 12);
  const step = useStage([1250, 2250, 3050], g.key, i => {
    if (i === 1) sfx("reveal");
    if (i === 2) sfx("pop");
    if (i === 3 && v.record) { sfx("fanfare"); announce(v.lines.record); }
    if (i === 3 && !v.count) announce(v.lines.zero);
  });
  const index = useStage(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => 1250 + (i + 1) * 7500 / pages), g.key, () => sfx("slide"));
  // Balance the pages: 13 words become 7 + 6, not a lone last card.
  const size = Math.ceil(words.length / Math.max(1, pages));
  const page = words.slice(index * size, (index + 1) * size);
  return <div className="cr-tv cr-result">
    {step >= 3 && v.record && <Confetti n={58} />}
    <div className="cr-side">
      <Star g={g} room={room} />
      <h2>{!step ? t("Time!") : <><Count to={v.count} /> {t("{n|word|words}", { n: v.count })}</>}</h2>
      {step >= 3 && v.record && <b className="cr-record">{t("Record of the night!")}</b>}
      {step >= 2 && v.top > 0 && <div className="cr-best">
        <p>{t("Most guesses")}</p>
        <div>{v.leaders.map((id: string) => <Avatar key={id} p={find(room, id)} size={v.leaders.length > 5 ? 58 : 96} />)}</div>
        <Fit min={26} max={40}>{v.leaders.map((id: string) => find(room, id)?.name).join(", ")}</Fit>
        <p>{v.leaders.length > 1 ? t("{n} {n|guess|guesses} each", { n: v.top }) : t("{n} {n|guess|guesses}", { n: v.top })}</p>
      </div>}
    </div>
    <div className="cr-side">
      <div className="cr-summary">{t(v.title)}{step > 0 && v.streak >= 3 && <b>{v.streak} {t("in a row")}</b>}</div>
      {!step ? <div className="cr-dots"><i /><i /><i /></div> : words.length ? <div className={`cr-list ${page.length > 6 ? "cr-dense" : ""} ${pages > 4 ? "cr-rapid" : ""}`} key={index}>
        {page.map((p, i) => <div key={p.word} className={`cr-slip ${p.pid ? "" : "cr-miss"}`} style={{ animationDelay: `${i * 65}ms` }}>
          {p.pid ? <Avatar p={find(room, p.pid)} size={72} /> : <b>?</b>}<Fit min={26} max={page.length > 6 ? 42 : 50}>{p.word}</Fit>
        </div>)}
      </div> : <p className="cr-rule">{t("Turn skipped")}</p>}
    </div>
  </div>;
}
export function Tv(props: GameProps) {
  const { g } = props;
  const View = g.phase === "spin" ? Spin : g.phase === "show" ? Show : g.phase === "last" ? Check : Result;
  return <><Lights /><View key={g.key} {...props} /></>;
}
