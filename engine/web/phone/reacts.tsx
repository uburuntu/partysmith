// The row of reactions. A tap sends one; a finger that stays makes it grow, and at full size it flies off by itself.
// The button always shows the one that will be sent, and after each there is another variation.
import { t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import { MAX_REACTION, REACTION_KINDS, REACTIONS } from "../../shared/types.ts";
import { net } from "../net.ts";
import { feel } from "./feel.ts";

const CALM = 180, GROW = 1400; // ms: still a tap; then from normal to full size
const url = (name: string, k: number) => `/art/r/${name}.${k + 1}.webp`;
const other = (k: number) => (k + 1 + Math.floor(Math.random() * (REACTION_KINDS - 1))) % REACTION_KINDS;

function One({ name, r }: { name: string; r: number }) {
  const [k, setK] = useState(() => Math.floor(Math.random() * REACTION_KINDS)), next = useRef(other(k));
  const pic = useRef<HTMLImageElement>(null), hold = useRef<{ from: number; raf: number; step: number } | null>(null);
  useEffect(() => { next.current = other(k); new Image().src = url(name, next.current); }, [k]);
  useEffect(() => () => cancelAnimationFrame(hold.current?.raf ?? 0), []);
  const size = () => { const ms = hold.current ? performance.now() - hold.current.from - CALM : 0; return 1 + (MAX_REACTION - 1) * Math.min(Math.max(ms / GROW, 0), 1); };
  const stop = () => { cancelAnimationFrame(hold.current?.raf ?? 0); hold.current = null; if (pic.current) pic.current.style.transform = ""; };
  const send = (s: number) => {
    stop(); net.react(r, k, s); feel(s >= MAX_REACTION ? "full" : "tap"); setK(next.current);
    const el = pic.current; if (el) { el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); }
  };
  const grow = () => {
    const h = hold.current, el = pic.current; if (!h || !el) return;
    const s = size(), step = Math.floor((s - 1) * 5), shake = s > 1.9 ? Math.sin(performance.now() / 18) * (s - 1.9) * 9 : 0;
    if (step > h.step) { h.step = step; feel("tick"); }
    el.style.transform = `translateY(${-30 * (s - 1)}px) rotate(${shake}deg) scale(${s})`;
    if (s >= MAX_REACTION) send(s); else h.raf = requestAnimationFrame(grow);
  };
  return <button type="button" aria-label={t("Reaction")} onContextMenu={(e) => e.preventDefault()}
    onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); hold.current = { from: performance.now(), raf: 0, step: 0 }; pic.current?.classList.remove("hit"); grow(); }}
    onPointerUp={() => { if (hold.current) send(size()); }} onPointerCancel={stop}
    onClick={(e) => { if (e.detail === 0) send(1); /* a keyboard or a screen reader */ }}>
    <img ref={pic} src={url(name, k)} alt="" draggable={false} />
  </button>;
}
export const Reacts = () => <div className="rbar">{REACTIONS.map((name, r) => <One key={name} name={name} r={r} />)}</div>;
