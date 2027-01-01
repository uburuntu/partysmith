// Everybody writes three answers to the same question. An answer is worth as much as the number of people who gave it,
// so the room itself is the survey. The hard part is seeing that "a phone", "phones" and "mobile" are one answer.
import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef } from "../../engine/server/kit.ts";
import { cap, cleanText, kin, norm, words } from "../../engine/server/kit.ts";
import type { Content, Question } from "./content.ts";

type Ctx = GameCtx<Content>;
type Numbers = Record<string, number>;
/** One line of the board: how most people spelled it, and who gave it. */
export interface Line { text: string; pids: string[] }
interface S {
  qs: number[]; i: number; wrote: Record<string, { a: string[]; done: boolean }>;
  board: Line[]; alone: Line[]; gain: Numbers; hits: Numbers; firsts: Numbers; odd: Numbers;
}
export const ROUNDS = 6, EACH = 3, ROWS = 6, MAX = 26, POINTS = 100;
/** When the lines open, in ms from the start of the board: the best one last, after a pause. */
export const opens = (rows: number): number[] => Array.from({ length: rows }, (_, i) => 1300 + i * 1500 + (i === rows - 1 && rows > 1 ? 700 : 0));
const add = (m: Numbers, k: string, n = 1) => { m[k] = (m[k] ?? 0) + n; };
const question = (s: S, ctx: Ctx): Question => ctx.content.questions[s.qs[s.i]];
const last = (s: S) => s.i === s.qs.length - 1;

const typo = (a: string, b: string) => { // one slip in a long word
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++miss > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return miss + (a.length - i) + (b.length - j) <= 1;
};
/** Two wordings of one answer: the same words in any order and form, or both in one group of `same`. */
export function alike(a: string, b: string, q: Question, lang = ""): boolean {
  const fits = (x: string, y: string) => { const p = words(x), r = words(y); return p.length === r.length && p.every((w) => r.some((v) => kin(w, v, lang) || typo(w, v))); };
  return norm(a) === norm(b) || fits(a, b) || (q.same ?? []).some((g) => g.some((x) => fits(x, a)) && g.some((x) => fits(x, b)));
}
/** All answers as lines, the most popular first. Nobody counts twice in one line. */
export function tally(given: { pid: string; text: string }[], q: Question, lang = ""): Line[] {
  const groups: { pid: string; text: string }[][] = [];
  for (const g of given) { const home = groups.find((x) => x.some((o) => alike(o.text, g.text, q, lang))); if (!home) groups.push([g]); else if (!home.some((o) => o.pid === g.pid)) home.push(g); }
  return groups.map((g) => {
    const by: Numbers = {}; for (const x of g) add(by, norm(x.text));
    const top = Math.max(...Object.values(by));
    return { text: cap(g.find((x) => by[norm(x.text)] === top)!.text), pids: g.map((x) => x.pid) };
  }).sort((a, b) => b.pids.length - a.pids.length);
}
function ask(s: S, ctx: Ctx) {
  s.wrote = {}; s.board = []; s.alone = []; s.gain = {};
  ctx.phase("write", 60, { input: true, canExtend: true }); ctx.sfx("whoosh");
  ctx.say(last(s) ? "top-answers.last" : "top-answers.ask"); ctx.read(question(s, ctx).text);
}
function open(s: S, ctx: Ctx) {
  const all = tally(ctx.players.flatMap((pid) => (s.wrote[pid]?.a ?? []).filter((t) => norm(t)).map((text) => ({ pid, text }))), question(s, ctx), ctx.lang);
  s.board = all.filter((l) => l.pids.length > 1).slice(0, ROWS); s.alone = all.filter((l) => l.pids.length === 1);
  s.board.forEach((l, i) => l.pids.forEach((p) => { add(s.gain, p, l.pids.length * POINTS * (last(s) ? 2 : 1)); add(s.hits, p); if (!i) add(s.firsts, p); }));
  for (const l of s.alone) add(s.odd, l.pids[0]);
  const n = s.board.length;
  ctx.phase("board", n ? opens(n)[n - 1] / 1000 + 7.5 : 8);
  ctx.say(n ? "top-answers.board" : "top-answers.alone");
}

const topAnswers: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { qs: ctx.fresh("top-answers", ctx.content.questions, ROUNDS), i: 0, wrote: {}, board: [], alone: [], gain: {}, hits: {}, firsts: {}, odd: {} };
    ask(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "write") return open(s, ctx);
    if (phase === "board") {
      // Paid out after the board, so the points on the phones don't give the answers away.
      for (const [p, n] of Object.entries(s.gain)) ctx.award(p, n);
      s.i++;
      if (s.i === ROUNDS / 2 || s.i >= s.qs.length) return ctx.phase("scores", 9);
    }
    if (s.i < s.qs.length) return ask(s, ctx);
    const titles: { pid: string; title: Msg }[] = [];
    const best = (m: Numbers, title: Msg) => { const most = Math.max(0, ...ctx.players.map((p) => m[p] ?? 0)), pid = most && ctx.players.find((p) => m[p] === most && !titles.some((t) => t.pid === p)); if (pid) titles.push({ pid, title }); };
    best(s.hits, msg("Voice of the people")); best(s.odd, msg("One of a kind")); best(s.firsts, msg("Reads minds"));
    ctx.finish(titles);
  },
  act(s, phase, pid, a, ctx) {
    if (phase !== "write" || !ctx.players.includes(pid)) return "late";
    const cur = s.wrote[pid];
    if (a?.k === "edit") { if (cur) cur.done = false; return; }
    if (a?.k !== "send" && a?.k !== "draft") return msg("Unknown action");
    if (!Array.isArray(a.a) || (a.k === "draft" && cur?.done)) return;
    const mine = Array.from({ length: EACH }, (_, i) => cleanText(a.a[i], MAX));
    if (a.k === "send") {
      const full = mine.filter((t) => norm(t));
      if (!full.length) return msg("Write something first");
      if (full.some((t, i) => full.some((o, j) => j < i && alike(t, o, question(s, ctx), ctx.lang)))) return msg("Two of your answers are the same");
    }
    s.wrote[pid] = { a: mine, done: a.k === "send" };
  },
  waiting(s, phase, ctx) { return phase === "write" ? ctx.players.filter((p) => !s.wrote[p]?.done) : []; },
  tv(s, phase, ctx) {
    if (phase === "scores") return {};
    const v = { n: s.i + 1, of: s.qs.length, text: question(s, ctx).text, double: last(s) };
    if (phase === "write") return v;
    return { ...v, board: s.board, opens: opens(s.board.length), alone: s.alone.slice(0, 10), more: Math.max(0, s.alone.length - 10) };
  },
  phone(s, phase, pid, ctx) {
    if (phase === "scores") return {};
    if (phase === "write") return { kind: "write", text: question(s, ctx).text, a: s.wrote[pid]?.a ?? ["", "", ""], done: !!s.wrote[pid]?.done };
    const n = s.board.length;
    return { kind: "board", after: n ? opens(n)[n - 1] + 900 : 1500, gain: s.gain[pid] ?? 0, mine: s.board.filter((l) => l.pids.includes(pid)).map((l) => ({ text: l.text, n: l.pids.length })), wrote: !!s.wrote[pid]?.a.some((t) => norm(t)) };
  },
};
export default topAnswers;
