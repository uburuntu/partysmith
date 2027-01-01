import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

type Ctx = GameCtx<Content>;
const N = 12, SECONDS = 22, BASE = 500, SPEED = 500;
/** Longest believable gap between two engine ticks (every 200 ms): anything above it was a pause or a restart. */
const GAP = 700;

interface Item { cat: string; q: string; opts: string[]; right: number; c: string }
interface Pick { v: number; ms: number }
interface Result { gain: number; bonus: number; streak: number }
interface Stat { right: number; wrong: number; first: number; ms: number; streak: number; best: number }
interface S {
  items: Item[]; i: number;
  /** Time this question has really been on screen, without pauses: `used` ms counted up to `seen`. */
  used: number; seen: number;
  picks: Record<string, Pick>; res: Record<string, Result>;
  stats: Record<string, Stat>; hero: string | null; said: Record<string, number>;
}

/**
 * The engine moves the deadline on pause but doesn't tell the game, so the question keeps its own stopwatch.
 * `waiting` runs on every tick of a live question and never while it is paused, which makes a pause one long gap; gaps are capped.
 */
function elapsed(s: S, ctx: Ctx): number {
  s.used += Math.min(Math.max(ctx.now - s.seen, 0), GAP);
  s.seen = ctx.now;
  return s.used;
}
const stat = (s: S, p: string): Stat => (s.stats[p] ??= { right: 0, wrong: 0, first: 0, ms: 0, streak: 0, best: 0 });
const last = (s: S) => s.i === N - 1;

/** One question per category, so everybody gets something of their own; easy ones first. With few categories they take turns. */
function draw(ctx: Ctx): Item[] {
  const cats = ctx.shuffle(ctx.content.categories), list = Array.from({ length: N }, (_, i) => cats[i % cats.length]);
  return list.map((cat) => ({ cat: cat.name, q: cat.questions[ctx.fresh(`twelve-strikes.${cat.name}`, cat.questions, 1)[0]] }))
    .sort((a, b) => a.q.level - b.q.level)
    .map(({ cat, q }) => { const opts = ctx.shuffle([q.right, ...q.wrong]); return { cat, q: q.q, opts, right: opts.indexOf(q.right), c: q.about }; });
}
function ask(s: S, ctx: Ctx) {
  s.i++; s.used = 0; s.seen = ctx.now; s.picks = {}; s.res = {};
  ctx.phase("ask", SECONDS, { input: true });
  ctx.sfx("clock");
  if (s.i === 6) ctx.say("twelve-strikes.half");
  if (last(s)) ctx.say("twelve-strikes.last");
  ctx.read(s.items[s.i].q);
}
const fastest = (s: S): string | null => {
  const right = s.items[s.i].right;
  return Object.keys(s.picks).filter((p) => s.picks[p].v === right).sort((a, b) => s.picks[a].ms - s.picks[b].ms)[0] ?? null;
};
function settle(s: S, ctx: Ctx) {
  const right = s.items[s.i].right, k = last(s) ? 2 : 1, first = fastest(s);
  const ids = [...new Set([...ctx.players, ...Object.keys(s.picks)])];
  for (const p of ids) {
    const a = s.picks[p], t = stat(s, p);
    if (a?.v !== right) { t.streak = 0; if (a) t.wrong++; s.res[p] = { gain: 0, bonus: 0, streak: 0 }; continue; }
    t.right++; t.streak++; t.best = Math.max(t.best, t.streak); t.ms += a.ms;
    if (p === first) t.first++;
    const speed = Math.round(SPEED * (1 - Math.min(a.ms / (SECONDS * 1000), 1)));
    const bonus = Math.min(t.streak - 1, 3) * 100 * k, gain = (BASE + speed) * k + bonus;
    s.res[p] = { gain, bonus, streak: t.streak };
    ctx.award(p, gain);
  }
  if (last(s)) s.hero = first;
  ctx.phase("reveal", last(s) ? 10 : 8);
  // Two takes of the same praise per game are plenty, and alone it would sound odd.
  const say = (line: string) => { if ((s.said[line] ?? 0) < 2) { s.said[line] = (s.said[line] ?? 0) + 1; ctx.say(line); } };
  const here = ctx.players.filter((p) => ctx.present(p) || s.picks[p]);
  if (here.length > 1 && !last(s)) { if (!first) say("twelve-strikes.nobody"); else if (here.every((p) => s.res[p]?.gain > 0)) say("twelve-strikes.all"); }
  ctx.read("=" + s.items[s.i].q);
}
function titles(s: S, ctx: Ctx) {
  const out: { pid: string; title: Msg }[] = [], room = ctx.players.length > 8 ? 3 : ctx.players.length > 7 ? 4 : 5; // the podium's side column is only so tall
  const give = (title: Msg, score: (t: Stat, p: string) => number) => {
    const best = ctx.players.filter((p) => s.stats[p] && !out.some((x) => x.pid === p)).map((pid) => ({ pid, n: score(s.stats[pid], pid) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n)[0];
    if (best && out.length < room) out.push({ pid: best.pid, title });
  };
  give(msg("Walking encyclopedia"), (t) => t.right);
  give(msg("Fastest thumb at the table"), (t) => t.first);
  give(msg("Chain reaction"), (t) => (t.best > 1 ? t.best : 0));
  give(msg("Hero of the last strike"), (_t, p) => (p === s.hero ? 1 : 0));
  give(msg("Fortune favours the bold"), (t) => t.wrong);
  give(msg("Wisdom takes its time"), (t) => (t.right ? t.ms / t.right : 0));
  return out;
}

const twelveStrikes: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { items: draw(ctx), i: -1, used: 0, seen: 0, picks: {}, res: {}, stats: {}, hero: null, said: {} };
    ask(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "ask") return settle(s, ctx);
    if (phase === "reveal" && (s.i + 1) % 4 === 0) { ctx.phase("scores", 9); return; }
    if (s.i + 1 < N) return ask(s, ctx);
    ctx.finish(titles(s, ctx));
  },
  act(s, phase, pid, a, ctx) {
    if (phase !== "ask") return "late";
    const v = a?.v;
    if (!Number.isInteger(v) || v < 0 || v > 3) return msg("That answer makes no sense");
    const had = s.picks[pid];
    if (had) return had.v === v ? undefined : msg("You've already answered");
    s.picks[pid] = { v, ms: elapsed(s, ctx) };
  },
  waiting(s, phase, ctx) {
    if (phase !== "ask") return [];
    elapsed(s, ctx);
    return ctx.players.filter((p) => !s.picks[p]);
  },
  tv(s, phase) {
    const it = s.items[s.i];
    const base = { n: s.i + 1, of: N, last: last(s), cat: it.cat, q: it.q, opts: it.opts };
    if (phase === "ask") return { ...base, input: true };
    if (phase !== "reveal") return {};
    const first = fastest(s);
    return {
      ...base, right: it.right, c: it.c, fast: first ? { pid: first, ms: s.picks[first].ms } : null,
      picks: it.opts.map((_, i) => Object.keys(s.picks).filter((p) => s.picks[p].v === i).sort((a, b) => s.picks[a].ms - s.picks[b].ms)),
    };
  },
  phone(s, phase, pid, ctx) {
    const it = s.items[s.i], mine = s.picks[pid]?.v ?? null;
    if (phase === "ask") return { kind: "ask", input: true, n: s.i + 1, of: N, last: last(s), cat: it.cat, q: it.q, opts: it.opts, picked: mine };
    if (phase !== "reveal") return {};
    const r = s.res[pid];
    return { kind: "reveal", ok: mine === it.right, mine, right: it.right, text: it.opts[it.right], c: it.c, gain: r?.gain ?? 0, bonus: r?.bonus ?? 0, streak: r?.streak ?? 0, fast: ctx.players.length > 1 && fastest(s) === pid };
  },
};
export default twelveStrikes;
