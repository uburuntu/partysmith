// Finding emoji in what guests typed. One emoji may be several characters: a family is three people and two invisible joiners.
const ONE = String.raw`\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?`;
const ALL = new RegExp(String.raw`\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3|${ONE}(?:[\u{E0020}-\u{E007F}]+|(?:\u200D${ONE})+)?`, "gu");
/** ©, ™ or ↔ are letters unless the phone asked for a picture. */
const drawn = (e: string) => e.length > 1 || /\p{Emoji_Presentation}/u.test(e);
/** Cheap: most texts have none. */
const maybe = (s: string) => /[\u20E3\u203C-\u3299\uD83C-\uD83E]/.test(s);

/** "1f468-200d-1f373": code points without the invisible fe0f. */
export const emojiKey = (e: string) => [...e].map((c) => c.codePointAt(0)!.toString(16)).filter((c) => c !== "fe0f").join("-");
/** Text and emoji by turns: "hi 👋 all" → ["hi ", "👋", " all"]. Odd places are emoji. */
export function splitEmoji(s: string): string[] {
  if (!maybe(s)) return [s];
  const out: string[] = []; let at = 0;
  for (const m of s.matchAll(ALL)) if (drawn(m[0])) { out.push(s.slice(at, m.index), m[0]); at = m.index + m[0].length; }
  out.push(s.slice(at));
  return out;
}
/** How long a text looks: an emoji takes two places, however many characters it is made of. */
export const sizeOf = (s: string) => splitEmoji(s).reduce((n, x, i) => n + (i % 2 ? 2 : x.length), 0);
/** The beginning that fits into `max` places. An emoji is never cut in half. */
export function cut(s: string, max: number): string {
  let out = "", left = max;
  for (const [i, x] of splitEmoji(s).entries()) {
    const n = i % 2 ? 2 : x.length;
    if (n > left) return i % 2 ? out : out + x.slice(0, left).replace(/[\uD800-\uDBFF]$/, "");
    out += x; left -= n;
  }
  return out;
}
/** Nothing but a few emoji: worth drawing large. */
export const onlyEmoji = (s: string) => { const p = splitEmoji(s); return p.length > 1 && p.length < 9 && p.every((x, i) => i % 2 || !x.trim()); };
/** Every emoji of a text, without skin tones: 👍 and 👍🏽 are the same answer. */
export const emojiOf = (s: string) => splitEmoji(s).filter((_, i) => i % 2).map((e) => e.replace(/\p{Emoji_Modifier}|\uFE0F/gu, ""));
