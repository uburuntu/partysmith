import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import { randomBytes } from "node:crypto";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { cap, kin, norm, textAct, words } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

/** `f`: a paint bucket emptied at the only point of `p`. */
export interface Stroke { c: string; w: number; p: number[]; f?: 1 }
/** `id` is the address of the drawing for everyone who may see it: random, so it says nothing about the task. */
interface Pic { id: string; pid: string; task: string; s: Stroke[]; done: boolean; round: number }
/** `by`: authors; empty for a decoy. */
interface Option { text: string; by: string[]; real: boolean }
interface S {
  round: number; rounds: number; pics: Pic[]; queue: number[]; i: number; halfway: boolean;
  fakes: Record<string, TextInput>; options: Option[]; votes: Record<string, number>; gain: Record<string, number>; truth: boolean; lag: number;
  stat: Record<"known" | "lies" | "eye" | "riddle" | "trust", Record<string, number>>;
}
type Ctx = GameCtx<Content>;
export const MAX_TITLE = 45, MAX_STROKES = 400, MAX_NUMBERS = 24_000, MAX_FILLS = 80; // each fill costs an old TV some 50 ms
const WHITE = "#ffffff";

// ---------- input ----------
/** Returns null for anything that isn't a drawing. An overfull sheet keeps what was drawn first. */
export function cleanStrokes(x: unknown): Stroke[] | null {
  if (!Array.isArray(x)) return null;
  const out: Stroke[] = [];
  let left = MAX_NUMBERS, fills = 0;
  for (const s of x.slice(0, MAX_STROKES)) {
    if (!s || typeof s !== "object" || typeof s.c !== "string" || !/^#[0-9a-f]{6}$/i.test(s.c) || !Number.isFinite(s.w) || !Array.isArray(s.p)) return null;
    const n = Math.min(s.p.length, left) & ~1;
    if (n < 2) { if (left < 2) break; return null; }
    const p: number[] = [];
    for (let i = 0; i < n; i++) { const v = s.p[i]; if (!Number.isFinite(v)) return null; p.push(Math.min(Math.max(Math.round(v), 0), 1000) || 0); }
    left -= n;
    const o: Stroke = { c: s.c.toLowerCase(), w: Math.min(Math.max(Math.round(s.w), 2), 90), p };
    if (s.f) { if (fills++ >= MAX_FILLS) continue; o.p = p.slice(0, 2); o.f = 1; }
    out.push(o);
  }
  return out;
}
/** White is the eraser: a sheet with nothing else on it is still blank. */
export const blank = (s: Stroke[]) => !s.some((x) => x.c !== WHITE);

/** Same words in any order or form, or one title inside the other. */
export function tooClose(a: string, b: string, lang = ""): boolean {
  const x = words(a), y = words(b);
  if (!x.length || !y.length) return false;
  if (norm(a).replaceAll(" ", "") === norm(b).replaceAll(" ", "")) return true;
  const inside = (p: string[], q: string[]) => p.every((w) => q.some((v) => kin(w, v, lang)));
  return inside(x, y) || inside(y, x);
}
const same = (t: string) => norm(t).split(" ").sort().join(" ");
/** Invented titles get the same look as the real ones. */
export const tidy = (t: string) => cap(t.replace(/[\s.,;:]+$/, "").replace(/^["«](.*)["»]$/, "$1").trim());

// ---------- flow ----------
const pic = (s: S) => s.pics[s.queue[s.i]];
const mine = (s: S, pid: string) => s.pics.find((p) => p.round === s.round && p.pid === pid);
const crowd = (s: S, ctx: Ctx) => ctx.players.filter((p) => p !== pic(s).pid);
const real = (s: S) => s.options.findIndex((o) => o.real);
/** Drawings played in one round. */
const MOST = 10;
const votersOf = (s: S, i: number) => Object.keys(s.votes).filter((p) => s.votes[p] === i);
const add = (m: Record<string, number>, k: string, n = 1) => { m[k] = (m[k] ?? 0) + n; };
/** Inventions that fooled somebody, the most successful last. */
const fooled = (s: S) => s.options.map((o, i) => ({ text: o.text, by: o.by, voters: votersOf(s, i), real: o.real })).filter((o) => !o.real && o.voters.length).sort((a, b) => a.voters.length - b.voters.length);
export const fakeSeconds = (n: number) => (n > 3 ? 2.4 : 3.2);

function give(s: S, pid: string, task: string) { s.pics.push({ id: randomBytes(12).toString("hex"), pid, task, s: [], done: false, round: s.round }); }
function deal(s: S, ctx: Ctx) {
  const tasks = ctx.fresh("doodles", ctx.content.tasks, ctx.players.length);
  ctx.players.forEach((p, i) => give(s, p, ctx.content.tasks[tasks[i]]));
  s.queue = []; s.i = -1; s.halfway = false;
  ctx.phase("draw", 130, { input: true, canExtend: true });
  ctx.say("doodles.draw");
}
function nextPic(s: S, ctx: Ctx) {
  const old = pic(s);
  if (old) old.s = []; // seen by everyone, no need to save it every second
  if (!s.halfway && s.queue.length > 5 && s.i + 1 === Math.ceil(s.queue.length / 2)) { s.halfway = true; ctx.phase("scores", 9); return; }
  s.i++;
  if (s.i >= s.queue.length) { ctx.phase("scores", 9); return; }
  s.fakes = {}; s.options = []; s.votes = {}; s.gain = {}; s.truth = false;
  ctx.phase("guess", 55, { input: true, canExtend: true });
  ctx.sfx("whoosh");
  ctx.say("doodles.guess");
}
function openVote(s: S, ctx: Ctx) {
  const task = pic(s).task, found = new Map<string, Option>();
  for (const [pid, f] of Object.entries(s.fakes)) {
    const text = tidy(f.text), key = same(text);
    // A half-typed draft may be too close to the truth: nobody had a chance to object to it.
    if (!key || tooClose(text, task, ctx.lang)) continue;
    const o = found.get(key);
    if (o) o.by.push(pid); else found.set(key, { text, by: [pid], real: false });
  }
  const list: Option[] = [{ text: task, by: [], real: true }, ...found.values()];
  if (list.length < 4) for (const i of ctx.fresh("doodles.decoys", ctx.content.decoys, 4)) if (list.length < 4 && !list.some((o) => tooClose(o.text, ctx.content.decoys[i], ctx.lang))) list.push({ text: ctx.content.decoys[i], by: [], real: false });
  s.options = ctx.shuffle(list);
  ctx.phase("vote", 30, { input: true });
  ctx.say("doodles.vote");
}
function count(s: S, ctx: Ctx) {
  const p = pic(s), right = votersOf(s, real(s));
  for (const v of right) { add(s.gain, v, 1000); add(s.stat.eye, v); }
  if (right.length) { add(s.gain, p.pid, Math.min(right.length * 500, 1500)); add(s.stat.known, p.pid, right.length); }
  for (const o of fooled(s)) {
    for (const a of o.by) { add(s.gain, a, o.voters.length * 500); add(s.stat.lies, a, o.voters.length); }
    for (const v of o.voters) { add(s.stat.riddle, p.pid); add(s.stat.trust, v); }
  }
  const n = fooled(s).length;
  if (!n) return showTruth(s, ctx);
  ctx.phase("reveal", n * fakeSeconds(n) + 0.6);
}
function showTruth(s: S, ctx: Ctx) {
  s.truth = true;
  const p = pic(s); ctx.keep({ k: "drawing", pid: p.pid, task: p.task, s: p.s, liked: votersOf(s, real(s)).length, of: Object.keys(s.votes).length });
  const voted = Object.keys(s.votes).length, right = votersOf(s, real(s)).length;
  // The line plays first, the title lands on the last beat of the drum (1.25 s long).
  s.lag = Math.min(Math.max(ctx.say(voted > 1 && !right ? "doodles.nobody" : voted > 1 && right === voted ? "doodles.all" : "doodles.truth"), 1.7), 4);
  ctx.phase("reveal", s.lag + 7);
}
function finish(s: S, ctx: Ctx) {
  const titles: { pid: string; title: Msg }[] = [];
  const best = (m: Record<string, number>, title: Msg) => {
    if (titles.length >= (ctx.players.length > 7 ? 3 : 4)) return; // as many as fit next to the podium
    const top = Math.max(0, ...Object.values(m));
    const pid = top > 0 && Object.keys(m).find((p) => m[p] === top && ctx.players.includes(p) && !titles.some((t) => t.pid === p));
    if (pid) titles.push({ pid, title });
  };
  best(s.stat.known, msg("The people's artist")); best(s.stat.lies, msg("Master of fake titles")); best(s.stat.eye, msg("Eagle eye")); best(s.stat.riddle, msg("Most mysterious artist")); best(s.stat.trust, msg("Trusting soul"));
  ctx.finish(titles);
}

const doodles: GameDef<S, Content> = {
  start(ctx) {
    const s: S = {
      round: 1, rounds: ctx.players.length > 4 ? 1 : 2, pics: [], queue: [], i: -1, halfway: false,
      fakes: {}, options: [], votes: {}, gain: {}, truth: false, lag: 0, stat: { known: {}, lies: {}, eye: {}, riddle: {}, trust: {} },
    };
    deal(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "draw") {
      s.queue = ctx.shuffle(s.pics.map((_, i) => i).filter((i) => s.pics[i].round === s.round && !blank(s.pics[i].s)));
      // Each drawing takes over a minute, so a full room plays ten of them. The others still get to the page of the night.
      for (const i of s.queue.splice(MOST)) { const p = s.pics[i]; ctx.keep({ k: "drawing", pid: p.pid, task: p.task, s: p.s, liked: 0, of: 0 }); p.s = []; }
      return s.queue.length ? nextPic(s, ctx) : finish(s, ctx);
    }
    if (phase === "guess") return openVote(s, ctx);
    if (phase === "vote") return count(s, ctx);
    if (phase === "reveal") {
      if (!s.truth) return showTruth(s, ctx);
      // Only now: the running scores on the screen would give the answer away.
      for (const p of Object.keys(s.gain)) ctx.award(p, s.gain[p]);
      return nextPic(s, ctx);
    }
    if (s.i + 1 < s.queue.length) return nextPic(s, ctx);
    if (s.round < s.rounds) { s.round++; return deal(s, ctx); }
    finish(s, ctx);
  },
  act(s, phase, pid, a, ctx) {
    if (phase === "draw") {
      const p = mine(s, pid);
      if (!p) { if (a?.k !== "join") return "late"; give(s, pid, ctx.content.tasks[ctx.fresh("doodles", ctx.content.tasks, 1)[0]]); return; }
      if (a?.k === "edit") { p.done = false; return; }
      if (a?.k !== "draft" && a?.k !== "send") return a?.k === "join" ? undefined : msg("Unknown action");
      if (a.k === "draft" && p.done) return;
      const strokes = cleanStrokes(a.s);
      if (!strokes) return msg("The drawing didn't arrive, try again");
      if (a.k === "send" && blank(strokes)) return msg("Draw at least something first");
      p.s = strokes; p.done = a.k === "send";
      return;
    }
    if (phase === "guess") {
      const p = pic(s);
      if (p.pid === pid) return msg("This one is yours, the others invent the titles");
      if (a?.k === "send" && typeof a.text === "string" && tooClose(a.text, p.task, ctx.lang)) return msg("Too close to the truth! Think of something else");
      return textAct(s.fakes, pid, a, MAX_TITLE);
    }
    if (phase === "vote") {
      const o = Number.isInteger(a?.v) ? s.options[a.v] : undefined;
      if (pic(s).pid === pid) return msg("This one is yours, the others choose");
      if (!o) return msg("That choice makes no sense");
      if (o.by.includes(pid)) return msg("That title is yours, pick another");
      s.votes[pid] = a.v;
      return;
    }
    return "late";
  },
  waiting(s, phase, ctx) {
    if (phase === "draw") return ctx.players.filter((p) => mine(s, p)?.done === false);
    if (phase === "guess") return crowd(s, ctx).filter((p) => !s.fakes[p]?.done);
    if (phase === "vote") return crowd(s, ctx).filter((p) => s.votes[p] === undefined);
    return [];
  },
  tv(s, phase) {
    if (phase === "draw") return { round: s.round, rounds: s.rounds };
    const p = pic(s);
    if (!p || phase === "scores") return {};
    const v = { pic: p.id, by: p.pid, n: s.i + 1, of: s.queue.length };
    if (phase === "guess") return v;
    if (phase === "vote") return { ...v, options: s.options.map((o) => o.text) };
    if (!s.truth) return { ...v, fakes: fooled(s).map((o) => ({ text: o.text, by: o.by, voters: o.voters })), per: fakeSeconds(fooled(s).length) };
    const right = votersOf(s, real(s));
    return {
      ...v, truth: p.task, lag: s.lag, right, bonus: Math.min(right.length * 500, 1500),
      rest: s.options.filter((o, i) => o.by.length && !votersOf(s, i).length).map((o) => ({ text: o.text, by: o.by })),
    };
  },
  phone(s, phase, pid) {
    if (phase === "draw") {
      const p = mine(s, pid);
      // Strokes are too heavy for every update: after a reload the phone fetches its own draft by `pic`.
      return p ? { kind: "draw", task: p.task, done: p.done, pic: p.id, has: p.s.length > 0, round: s.round, rounds: s.rounds } : { kind: "join" };
    }
    const p = pic(s);
    if (!p || phase === "scores") return {};
    const v = { by: p.pid, mine: p.pid === pid, pic: p.id };
    if (phase === "guess") return { ...v, kind: "guess", task: v.mine ? p.task : null, draft: s.fakes[pid]?.text ?? "", done: !!s.fakes[pid]?.done };
    if (phase === "vote") return { ...v, kind: "vote", picked: s.votes[pid] ?? null, options: s.options.map((o) => ({ text: o.text, own: o.by.includes(pid) })) };
    if (!s.truth) return { ...v, kind: "fakes" };
    const lies = fooled(s).filter((o) => o.by.includes(pid)).reduce((n, o) => n + o.voters.length, 0);
    return { ...v, kind: "truth", lag: s.lag, gain: s.gain[pid] ?? 0, right: s.votes[pid] === real(s), lies, known: v.mine ? votersOf(s, real(s)).length : 0, voted: s.votes[pid] !== undefined };
  },
  blob(s, id) { return s.pics.find((p) => p.id === id && p.s.length)?.s; },
};
export default doodles;
