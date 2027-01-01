// What a game sees of the engine. A game is pure logic over a JSON state:
// no sockets, no timers, no clocks except ctx.now.
import { cut, emojiOf } from "../shared/emoji.ts";
import { msg } from "../shared/msg.ts";
import type { Msg } from "../shared/msg.ts";
import type { Keep, Pace } from "../shared/types.ts";

/** `C`: the shape of the game's content file, see games/<id>/content.ts. */
export interface GameCtx<C = any> {
  /** The game's texts in the language of the room. */
  readonly content: C;
  readonly lang: string;
  /** Player ids taking part, in seat order. Late joiners are appended between phases. */
  readonly players: string[];
  readonly now: number;
  readonly scores: Record<string, number>;
  name(pid: string): string;
  /** Connected now, or gone for less than the grace period. */
  present(pid: string): boolean;
  /** Random number in [0, 1). */
  rnd(): number;
  int(n: number): number;
  shuffle<T>(xs: readonly T[]): T[];
  pickOne<T>(xs: readonly T[]): T;
  /** n random indexes into a list, avoiding everything this room has already seen. The event's own lines come before ours. */
  fresh(pool: string, list: readonly unknown[], n: number): number[];
  /**
   * Enter a phase. `seconds` is scaled by the room's pace when `input` is set.
   * With `input`, the phase ends early once nobody present is in `waiting()`.
   */
  phase(name: string, seconds: number, opts?: { input?: boolean; canExtend?: boolean }): void;
  /** Play a random take of a voice line on the TV. Returns its length in seconds (0 if missing). */
  say(line: string): number;
  /** The same take as a file name, for a screen that has to time it by itself: put it into `tv` and play it with `say` there. */
  line(line: string): string | null;
  /**
   * The host reads a text that is on the TV, once the line before it is over. Call it after `phase`: a phase without
   * input is stretched until the reading ends. Silent if the text has no recording. Never read what only a phone may see.
   */
  read(text: string): void;
  sfx(name: string): void;
  award(pid: string, points: number): void;
  /** Saves a moment for the evening page. Call it once everybody has seen it. */
  keep(x: Keep): void;
  /** Ends the game and shows the podium. Titles are fun awards, at most one per player. */
  finish(titles?: { pid: string; title: Msg }[]): void;
}

export interface GameDef<S = any, C = any> {
  /** Create the state and call ctx.phase(...) for the first phase. */
  start(ctx: GameCtx<C>): S;
  /** The current phase (`phase`) is over: timer ran out, everyone answered, or the host skipped. */
  next(s: S, phase: string, ctx: GameCtx<C>): void;
  /** Handle a phone action; return an error to reject it. Must tolerate garbage. */
  act(s: S, phase: string, pid: string, a: any, ctx: GameCtx<C>): Msg | void;
  /** Ids we still wait for in this phase. Only used in `input` phases. */
  waiting(s: S, phase: string, ctx: GameCtx<C>): string[];
  /** Public view for the TV. Never include secrets: anyone can look at the TV. */
  tv(s: S, phase: string, ctx: GameCtx<C>): unknown;
  /** Private view for one phone. */
  phone(s: S, phase: string, pid: string, ctx: GameCtx<C>): unknown;
  /** Large blobs (drawings) served separately over HTTP by id. */
  blob?(s: S, id: string): unknown;
}

/** One text answer per player with autosaved drafts: a half-typed answer still counts when time runs out. */
export interface TextInput { text: string; done: boolean; canned?: boolean }

/** One tidy line of at most `max` characters, an emoji counts as two. */
export function cleanText(x: unknown, max: number): string {
  if (typeof x !== "string") return "";
  const s = x.slice(0, max * 12).replace(/\p{Cs}/gu, "").replace(/(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200d|\u200d(?!\p{Extended_Pictographic})/gu, " ")
    .replace(/[\u0000-\u001f\u007f\u200b\u200c\u200e\u200f\u202a-\u202e]/g, " ").replace(/\s+/g, " ").trim();
  return cut(s, max).trim();
}

/** Handles {k:"draft"|"send"|"edit", text}. Returns an error string or undefined. */
export function textAct(box: Record<string, TextInput>, pid: string, a: any, max: number): Msg | void {
  const cur = box[pid];
  if (a?.k === "edit") { if (cur) cur.done = false; return; }
  const text = cleanText(a?.text, max);
  if (a?.k === "draft") { if (!cur?.done) box[pid] = { text, done: false }; return; }
  if (a?.k === "send") {
    if (!text) return msg("Write something first");
    box[pid] = { text, done: true };
    return;
  }
  return msg("Unknown action");
}

/** Case, accents (é, ё), punctuation, emoji and spacing don't matter when comparing answers. An answer of nothing but emoji is compared by them. */
export function norm(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}+/gu, "").replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim() || emojiOf(s).join(" ");
}

/** Words without a meaning of their own, in every language we ship. */
const SMALL = new Set([..."a an the of to in on at and or with for is are be it its my your his her from by as".split(" "), "в", "во", "на", "и", "с", "со", "у", "к", "ко", "о", "об", "из", "за", "по", "от", "до", "для", "а", "но", "под", "над", "не", "это", "очень"]);
/** The words that carry the meaning. */
export const words = (t: string) => { const all = norm(t).split(" ").filter(Boolean), big = all.filter((w) => !SMALL.has(w)); return big.length ? big : all; };
const ENDS = new Set(["", "s", "es", "e", "ed", "ing", "er", "y", "ies", "ied", "ier"]);
/** The same word in another form: "bake" and "baking", «кот» and «кота». English adds to the end, other languages change it. */
export function kin(a: string, b: string, lang = ""): boolean {
  if (a === b) return true;
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  if (lang === "en") {
    if (n < 3) return false;
    const end = (w: string) => { const e = w.slice(n); return e.length > 2 && e[0] === w[n - 1] ? e.slice(1) : e; }, x = end(a), y = end(b);
    return ENDS.has(x) && ENDS.has(y) && !(x + y === "e" || x + y === "y");
  }
  const long = Math.max(a.length, b.length);
  return n >= 3 && n >= long - (long > 5 ? 2 : 1);
}

export function cap(s: string): string { return s ? s[0].toUpperCase() + s.slice(1) : s; }

export const PACE: Record<Pace, number> = { calm: 1.5, normal: 1, fast: 0.7 };
