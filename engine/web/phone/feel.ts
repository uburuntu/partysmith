// What a phone does in the hand. Android (Chrome, Samsung, Opera, Edge) vibrates in patterns. An iPhone never vibrates for a web page,
// whatever the browser; the one thing it gives is the tick of a system switch under a real finger, so every button there carries
// an invisible one (see jsx-runtime.ts). Firefox says yes and does nothing.
const PATTERNS = {
  tick: 8, tap: 12, pick: 18,
  send: [14, 40, 22], good: [25, 50, 25], win: [40, 40, 40, 40, 120], bad: [60, 40, 60],
  turn: [20, 60, 20], hurry: [30, 60, 30], full: [20, 30, 90],
} as const;
export type Feel = keyof typeof PATTERNS;

const KEY = "party.still";
let still = false, last = 0;
try { still = localStorage.getItem(KEY) === "1"; } catch { /* private mode */ }
const shakes = typeof navigator.vibrate === "function" && !/Firefox/.test(navigator.userAgent) && navigator.maxTouchPoints > 0;
const ticks = "switch" in HTMLInputElement.prototype && navigator.maxTouchPoints > 0;
/** Something to switch off. */
export const canFeel = shakes || ticks;
export const isStill = () => still;
export function setStill(on: boolean) {
  still = on; document.documentElement.classList.toggle("still", on);
  try { on ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch { /* until the page closes */ }
}
if (still) setStill(true);

export function feel(what: Feel) {
  if (still || !shakes) return;
  last = Date.now();
  try { navigator.vibrate(PATTERNS[what] as number | number[]); } catch { /* not allowed before the first tap */ }
}
// A switch under the finger stops an iPhone from scrolling, and even "presses" when the finger leaves after a swipe (WebKit bug 321591):
// swiping over the list of games would start one. So they work only while the whole page is on the screen, and on the reactions.
if (ticks) {
  const look = () => document.documentElement.classList.toggle("fits", document.documentElement.scrollHeight <= innerHeight + 2);
  addEventListener("resize", look); new ResizeObserver(look).observe(document.body); setInterval(look, 1000);
}
// Any button answers the finger, unless its game has just said something stronger.
document.addEventListener("click", (e) => { if (Date.now() - last > 400 && (e.target as Element).closest?.("button:not(:disabled), a[href]")) feel("tick"); });
