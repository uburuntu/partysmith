// Scene changes: a cover in the style of the game closes, the scene behind it is swapped, the cover opens.
// The room the TV draws lags behind the real one only while the cover is closing.
import { useEffect, useRef, useState } from "react";
import type { RoomView } from "../../shared/types.ts";
import { sfx } from "./audio.ts";

const CLOSE = 420, OPEN = 620, PATIENCE = 700;
/** The new scene is built, its picture decoded and painted once: only then does the cover move again. */
async function ready(room: RoomView | null) {
  const g = room?.game, pic = g?.phase === "intro" ? new Image() : null, frame = () => new Promise((ok) => requestAnimationFrame(ok)), late = new Promise((ok) => setTimeout(ok, PATIENCE));
  if (pic) pic.src = `/games/${g!.id}/key.webp`;
  await Promise.race([late, (async () => { await pic?.decode?.().catch(() => {}); await frame(); await frame(); await frame(); })()]);
}
type Cut = { look: string; n: number; open: boolean } | null;
const scene = (r: RoomView | null) => !r ? "" : !r.game ? r.screen : `${r.game.id}:${r.game.phase === "intro" ? "intro" : r.game.phase === "scores" ? "scores" : "play"}`;

export function useCut(room: RoomView | null): [RoomView | null, Cut] {
  const [shown, setShown] = useState(room), [cut, setCut] = useState<Cut>(null);
  const real = useRef(room), busy = useRef(false), n = useRef(0), at = useRef(scene(room));
  real.current = room;
  useEffect(() => {
    if (busy.current) return; // the swap below takes the newest room anyway
    const next = scene(room);
    if (!at.current || !next || next === at.current) { at.current = next; setShown(room); return; }
    const from = at.current;
    busy.current = true;
    const look = room!.game?.id ?? (from.includes(":") ? from.split(":")[0] : "hub");
    setCut({ look, n: ++n.current, open: false });
    if (!next.endsWith(":intro")) sfx(room!.game ? "wipe" : `wipe.${look}`); // the server announces a new game itself
    const mine = n.current;
    setTimeout(() => {
      busy.current = false; at.current = scene(real.current); setShown(real.current);
      void ready(real.current).then(() => { setCut((c) => (c?.n === mine ? { ...c, open: true } : c)); setTimeout(() => setCut((c) => (c?.n === mine ? null : c)), OPEN + 80); });
    }, CLOSE);
  }, [room]);
  return [busy.current ? shown : scene(room) === at.current ? room : shown, cut];
}

export function Curtain({ cut }: { cut: Cut }) {
  if (!cut) return null;
  return <div key={cut.n} className={`cut c-${cut.look} ${cut.open ? "is-open" : ""}`} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ ["--i" as any]: i }} />)}</div>;
}
