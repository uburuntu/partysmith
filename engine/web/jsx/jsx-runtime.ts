// Every element of every screen is made here. It is React's own function with one addition: emoji in text become our pictures,
// so a game just writes {answer.text} and looks the same on a phone, on an old TV and in a browser without emoji.
import { Fragment, jsx as one, jsxs as many } from "react/jsx-runtime";
import { emojiKey, splitEmoji } from "../../shared/emoji.ts";

/** These hold plain text only. */
const PLAIN = new Set(["textarea", "option", "title", "text", "tspan", "style", "script"]);
// An element of its own name: a game's rules for img, span or i don't reach it.
const draw = (e: string, key: number) => one("party-emoji" as any, { role: "img", "aria-label": e, style: { backgroundImage: `url(/emoji/${emojiKey(e)}.webp)` } }, String(key));
function dress(c: any, key?: number): any {
  if (typeof c === "string") { const p = splitEmoji(c); return p.length < 2 ? c : one(Fragment, { children: p.map((s, i) => (i % 2 ? draw(s, i) : s)) }, key === undefined ? undefined : `emoji${key}`); }
  return Array.isArray(c) ? c.map(dress) : c;
}
const IPHONE = typeof HTMLInputElement === "function" && "switch" in HTMLInputElement.prototype && typeof navigator.vibrate !== "function" && navigator.maxTouchPoints > 0;
/** The same button with a system switch over it, see phone/feel.ts. The click goes on to the button as usual. */
const ticking = (p: any) => ({ ...p, children: [p.children, one("input", { type: "checkbox", switch: "", className: "tick-switch", tabIndex: -1, "aria-hidden": true, disabled: p.disabled } as any)] });
const wrap = (make: typeof one): typeof one => (type: any, props: any, key) => {
  if (IPHONE && type === "button") { const b = ticking(props); return many(type, { ...b, children: [dress(b.children[0]), b.children[1]] }, key); }
  const c = props?.children;
  if ((typeof type !== "string" && type !== Fragment) || PLAIN.has(type) || (typeof c !== "string" && !Array.isArray(c))) return make(type, props, key);
  const d = dress(c);
  return make(type, d === c ? props : { ...props, children: d }, key);
};
export const jsx = wrap(one), jsxs = wrap(many);
export { Fragment };
