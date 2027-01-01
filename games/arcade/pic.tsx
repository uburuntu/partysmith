// The animated pictogram of every mini-game. All sizes are in em: set the font-size of the box.
import { dec, t } from "../../engine/web/i18n.ts";
import { INFO } from "./parts.ts";
import type { Mini, Shape } from "./parts.ts";
import { Cake } from "./cut.tsx";
import { Bird, OddPic, Px } from "./sprites.tsx";

export const INKS = ["#ff454e", "#459dff", "#ffe04a", "#36e588"];
export const PADS = ["bell", "clover", "moon", "heart"];
const PIE: Shape = { kind: "pie", p: (() => { const p: number[] = []; for (let i = 0; i <= 44; i++) { const a = 0.35 + ((Math.PI * 2 - 1.1) * i) / 44; p.push(50 + Math.cos(a) * 34, 37.5 + Math.sin(a) * 34); } return [...p, 53, 36]; })() };

export function Pic({ m, className = "" }: { m: Mini; className?: string }) {
  return (
    <div className={`ar-pic p-${m} ${className}`} aria-hidden="true">
      {m === "snow" && <><Px className="ar-peek" n="mole" size="6em" /><Px className="ar-kitty" n="cat" size="4em" /><Px n="hill" size="11em" /></>}
      {m === "color" && <><b>{t("BLUE")}</b>{INKS.map((c, i) => <i key={c} style={{ background: c, left: .5 + 2.6 * i + "em" }} />)}<Px n="hand" size="2.8em" /></>}
      {m === "math" && <><Px n="orange" size="4em" /><b>+</b><Px n="ball" size="4em" /><b>=?</b></>}
      {m === "catch" && <><Px n="orange" size="3em" /><i className="ar-curtain" /><i className="ar-line" /></>}
      {m === "pairs" && ["gift", "penguin", "penguin", "cactus"].map((n, i) => <span key={i} className="po"><Px n={n} box /><b>?</b></span>)}
      {m === "tap" && <><span className="pb" /><Px n="hand" className="ph" /></>}
      {m === "green" && <span className="pl"><i /><i /></span>}
      {m === "five" && <span className="pf"><i /><b>{dec(5, 2)}</b></span>}
      {m === "half" && <><Cake shape={PIE} /><span className="pk" /></>}
      {m === "count" && <><Bird k={0} size="6.6em" /><Bird k={1} size="3.4em" /><Bird k={2} size="3.4em" /></>}
      {m === "memo" && PADS.map((n, i) => <span key={n} className={`pm m${i}`}><Px n={n} box /></span>)}
      {m === "odd" && [0, 1, 2, 3].map((i) => <span key={i} className={i === 2 ? "po is-odd" : "po"}><OddPic pic="mole" tier={0} odd={i === 2} /></span>)}
    </div>
  );
}
/** The garland grows with the longest sequence in the room, not the secret colours. */
export function LivePic({ m, best }: { m: Mini; best: number }) {
  if (m === "memo") return <div className="ar-fir"><Px n="cactus" size="7em" />
    {[[5, 2], [3.6, 4], [6.4, 4], [2.6, 6], [5, 6], [7.4, 6], [1.8, 8], [5, 8], [8.2, 8]].map(([x, y], i) =>
      <i key={i} className={i < best ? "on" : ""} style={{ left: x + "em", top: y + "em", background: INKS[i % 4], animationDelay: `${-i * .22}s` }} />)}
    <Px n="star" size="2.5em" /></div>;
  if (m === "five") return <div className="ar-watch"><Pic m="five" /><Px n="penguin" size="4.4em" /><span><Px n="moon" size="2.3em" /></span></div>;
  return <Pic m={m} />;
}
export { INFO };
