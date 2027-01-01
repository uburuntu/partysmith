import { t } from "../../engine/web/i18n.ts";
import { Avatar, Confetti, Count, find, Fit } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import "./style.css";

interface Needle { pid: string; value: number }
// Fan out the avatars, never the actual pointers. Even nine identical guesses at zero must fit.
function positions(sorted: Needle[], d: number) {
  const xs: number[] = [];
  // Merge overlapping runs, keeping each group centred on the guesses.
  for (let i = 0; i < sorted.length; i++) {
    let start = i, sum = sorted[i].value;
    while (start && sum / (i - start + 1) - (i - start) * d / 2 < xs[start - 1] + d) {
      sum += sorted[--start].value;
    }
    const x = Math.max(0, Math.min(100 - (i - start) * d, sum / (i - start + 1) - (i - start) * d / 2));
    for (let j = start; j <= i; j++) xs[j] = x + (j - start) * d;
  }
  for (let i = xs.length - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - d);
  return xs;
}

function Speaker({ right = false }: { right?: boolean }) {
  return <div className={`wv-speaker ${right ? "wv-right" : ""}`} aria-hidden="true"><i /></div>;
}

function Meter() {
  return <span className="wv-meter" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map(i => <i key={i} style={{ animationDelay: -i * .37 + "s" }} />)}</span>;
}

/** The practice round looks exactly like a real one. */
const phaseOf = (p: string) => p === "try" ? "guess" : p === "tried" ? "reveal" : p;

function Dial({ g, room, example, step }: GameProps & { example: boolean; step: number }) {
  const phase = phaseOf(g.phase), v = g.v, target = example ? 36 : v.target;
  const needles: Needle[] = v.needles ?? [];
  const step_ = Math.min(9, 100 / Math.max(1, needles.length - 1)), small = step_ < 9; // how far apart the faces stand, in percent
  const sorted = [...needles].sort((a, b) => a.value - b.value), xs = positions(sorted, step_);
  const open = phase === "reveal", scored = open && step >= 1;
  return <div className="wv-glass">
    <div className="wv-scale">
      {Array.from({ length: 101 }, (_, i) => <i key={i} style={{ left: i + "%" }} className={i % 10 === 0 ? "wv-major" : i % 5 === 0 ? "wv-mid" : ""}>{i % 10 === 0 && <b>{i}</b>}</i>)}
      <div className="wv-window">
        {open && [18, 10, 4].map(r => <i className={`wv-band wv-b${r}`} key={r} style={{ left: target - r + "%", width: 2 * r + "%" }} />)}
        {!example && <div className={`wv-blind ${open ? "wv-open" : ""}`}>
          {phase === "guess" && <div className="wv-legend">{t("Off by:")}{[4, 10, 18].map((r, i) => <span key={r}>{t("up to {n}", { n: r })} <b className={`wv-b${r}`}>+{[1000, 600, 300][i] * (v.last ? 2 : 1)}</b></span>)}</div>}
        </div>}
      </div>
      {target != null && <div className="wv-pin" style={{ left: target + "%" }}><b>{target}</b></div>}
      {needles.map(({ pid, value }, i) => {
        if (!open && i >= step) return null;
        const x = xs[sorted.findIndex(n => n.pid === pid)], p = find(room, pid);
        const gain = v.result?.gain[pid];
        return <div key={pid} className="wv-trace">
          <i className="wv-needle" style={{ left: value + "%", background: p?.color }} />
          <svg viewBox="0 0 1500 94" aria-hidden="true">
            <path d={`M${value * 15} 5 V23 L${x * 15} 82 V94`} stroke="#341c13" strokeWidth="12" fill="none" />
            <path d={`M${value * 15} 5 V23 L${x * 15} 82 V94`} stroke={p?.color ?? "white"} strokeWidth="6" fill="none" />
            <path d={`M${value * 15} 0 l-12 19 h24 Z`} stroke="#341c13" strokeWidth="4" fill={p?.color ?? "white"} />
          </svg>
          <div className={`wv-face ${small ? "is-small" : ""}`} style={{ left: x + "%" }}>
            <Avatar p={p} size={small ? Math.floor(step_ * 14) : 84} />
            {scored && gain ? <strong>+<Count to={gain} /></strong> : <b>{value}</b>}
          </div>
        </div>;
      })}
    </div>
    {!example && phase === "guess" && <div className="wv-locks"><Meter /><span>{t("Answered: {n}", { n: v.locked.length })}</span>{v.locked.map((pid: string) => <Avatar key={pid} p={find(room, pid)} size={v.locked.length > 9 ? 44 : 82} style={v.locked.length > 9 ? { marginLeft: 6 } : undefined} />)}</div>}
    {example && <div className="wv-locks"><Meter />{t("Somebody got the number 36 and wrote \"Burnt dinner\"")}</div>}
  </div>;
}

export function Tv({ g, room }: GameProps) {
  const v = g.v, example = g.phase === "clue", tuning = g.phase === "tune", result = v.result;
  const needles: Needle[] = v.needles ?? [];
  const times = tuning ? [...needles.map((_, i) => 180 + i * 340), g.timer.total - 1300] : [];
  const count = useStage(times, g.key, i => sfx(i <= needles.length ? "pop" : "drum"));
  const step = useStage(result ? [680, 1520] : [], g.key, i => {
    if (i === 1) sfx(result.hits ? "right" : "wrong");
    else if (result.sync || result.record) sfx("fanfare");
  });
  const poles: string[] = example ? [t("No big deal"), t("Disaster")] : v.trial ? v.poles.map((x: string) => t(x)) : v.poles;
  const author = find(room, v.author);
  const show = result && step >= 2;
  return <div key={example ? "example" : v.n} className={`wv ${example ? "wv-demo" : ""}`}>
    <div className="wv-case">
      <div className="wv-head">
        <Speaker />
        <div className="wv-label">
          <div className="wv-line">
            {example ? <><Meter />{v.second ? t("Second hint") : t("Example")}</> : <>
              {v.trial ? <span className="wv-no">{t("Practice round")}</span> : <><span className="wv-no">{v.last ? t("Last hint! Double points") : t("Hint {n}", { n: v.n })}</span>
              <Avatar p={author} size={56} />{author?.name}
              {result && step >= 1 && result.gain[v.author] > 0 && <strong>+<Count to={result.gain[v.author]} /></strong>}</>}
            </>}
          </div>
          <Fit max={100} min={32} className="wv-text">{example ? t("Burnt dinner") : v.trial ? t(v.text) : v.text}</Fit>
        </div>
        <Speaker right />
      </div>
      <div className="wv-poles"><span>{poles[0]}</span><i /><span>{poles[1]}</span></div>
      <Dial g={g} room={room} step={tuning ? count : step} example={example} />
    </div>
    <div className="wv-caption">
      {v.trial && result ? <><h2>{t("The number was")} {v.target}</h2><p>{t("The closer, the more points. Now everybody gets a number")}</p></> : example ? <>{v.draw ? t("Eight of the hints will be drawn for the game") : t("Everybody has a number from 0 to 100 in their phone. Describe it in words")}</> : show ? <>
        <h2>{result.sync ? t("The whole room is on the same wavelength! +{n} for everybody", { n: v.last ? 600 : 300 }) : result.hits ? t("It was {n}. Hits: {hits} of {of}", { n: v.target, hits: result.hits, of: result.total }) : needles.length ? t("It was {n}. Everybody missed!", { n: v.target }) : t("It was {n}. Nobody answered", { n: v.target })}</h2>
        {result.streak >= 2 && <p>{result.record ? `${t("Record!")} ` : ""}{t("{name}: {n} {n|hit|hits} in a row", { name: find(room, result.star)?.name ?? "", n: result.streak })}</p>}
      </> : !result && !tuning ? <><h2>{t("Which number from 0 to 100 is this?")}</h2><p>{t("Move the slider on your phone: 0 is \"{a}\", 100 is \"{b}\"", { a: poles[0], b: poles[1] })}</p></> : <><Meter />{tuning ? t("So what was it?") : t("It was {n}", { n: v.target })}</>}
    </div>
    {show && (result.sync || result.record) && <Confetti n={result.sync ? 80 : 34} />}
  </div>;
}
