import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

interface Result {
  votes: Record<string, string>;
  /** The most popular people; empty when nobody voted. */
  tops: string[];
  /** Everybody present chose the same person. */
  all: boolean;
  /** Nobody got more than one vote: no crown, but every choice is as popular as any other. */
  split: boolean;
  /** Chose themselves and won. */
  self: string[];
  gain: Record<string, number>;
}
interface S {
  qs: number[]; i: number; votes: Record<string, string>; res: Result | null;
  crowns: Record<string, { title: string; share: number }[]>;
  hits: Record<string, number>; odd: Record<string, number>; selfs: Record<string, number>; got: Record<string, number>;
}
type Ctx = GameCtx<Content>;
const ROUNDS = 10, HALF = 5;
const HIT = 700, ALL = 300, SELF = 300;
// The host speaks on some questions only, otherwise ten rounds of the same lines get tiresome.
const TELL = [1, 4, 7, 10];
const inc = (m: Record<string, number>, p: string, by = 1) => { m[p] = (m[p] ?? 0) + by; };

/** The question on the table. */
const current = (s: S, ctx: Ctx) => ctx.content.questions[s.qs[s.i]];

function ask(s: S, ctx: Ctx) {
  s.votes = {}; s.res = null;
  ctx.phase("vote", 25, { input: true });
  ctx.sfx(s.i % 2 ? "slide" : "whoosh");
  ctx.read(current(s, ctx).text);
}
/** A vote for somebody who has left the room doesn't count, and its owner may vote again. */
const valid = (s: S, p: string, ctx: Ctx) => !!s.votes[p] && ctx.players.includes(s.votes[p]);

function settle(s: S, ctx: Ctx) {
  const voters = ctx.players.filter((p) => valid(s, p, ctx)), n = voters.length;
  const votes = Object.fromEntries(voters.map((p) => [p, s.votes[p]]));
  const count: Record<string, number> = {};
  for (const p of voters) { inc(count, votes[p]); inc(s.got, votes[p]); }
  const top = Math.max(0, ...Object.values(count));
  const tops = top ? ctx.players.filter((p) => count[p] === top) : [];
  const split = n > 1 && top === 1;
  const all = n > 1 && top === n && ctx.players.every((p) => votes[p] || !ctx.present(p));
  const self = split ? [] : tops.filter((p) => votes[p] === p);
  const gain: Record<string, number> = {};
  for (const p of voters) {
    if (!tops.includes(votes[p])) { inc(s.odd, p); continue; }
    gain[p] = HIT + (all ? ALL : 0) + (self.includes(p) ? SELF : 0);
    if (!split) inc(s.hits, p);
  }
  for (const p of self) inc(s.selfs, p);
  if (!split) for (const p of tops) (s.crowns[p] ??= []).push({ title: current(s, ctx).title, share: top / n });
  s.res = { votes, tops, all, split, self, gain };
  if (!split && n > 2 && top / n >= 0.6) ctx.keep({ k: "crown", pids: tops, q: current(s, ctx).text, title: current(s, ctx).title, votes: top, of: n });
  ctx.phase("reveal", n ? 10 : 5);
  if (all) ctx.say("which-one-of-us.all");
  else if (split) ctx.say("which-one-of-us.split");
  else if (n && TELL.includes(s.i + 1)) ctx.say("which-one-of-us.reveal");
}

function titles(s: S, ctx: Ctx): { pid: string; title: Msg }[] {
  const out: { pid: string; title: Msg }[] = [];
  const free = () => ctx.players.filter((p) => !out.some((t) => t.pid === p));
  const best = (m: Record<string, number>, title: Msg) => {
    const [p] = free().filter((q) => m[q] > 0).sort((a, b) => m[b] - m[a] || (s.crowns[a]?.length ?? 0) - (s.crowns[b]?.length ?? 0) || (ctx.scores[b] ?? 0) - (ctx.scores[a] ?? 0));
    if (p) out.push({ pid: p, title });
  };
  best(s.hits, msg("Knows everybody too well"));
  // Everyone gets the crown they won most convincingly; a title shared in a tie goes to one person if the other has a spare.
  const top = (p: string) => Math.max(0, ...(s.crowns[p] ?? []).map((c) => c.share));
  for (const p of free().filter((q) => s.crowns[q]?.length).sort((a, b) => s.crowns[a].length - s.crowns[b].length || top(b) - top(a))) {
    const mine = [...s.crowns[p]].sort((a, b) => b.share - a.share);
    out.push({ pid: p, title: (mine.find((c) => !out.some((t) => t.title === c.title)) ?? mine[0]).title });
  }
  best(s.selfs, msg("Genius of self-criticism"));
  best(s.odd, msg("A mind of their own"));
  const quiet = free().find((p) => !s.got[p]);
  if (quiet) out.push({ pid: quiet, title: msg("Mystery of the night") });
  // The podium's side column has room for this many next to the players below third place.
  const n = ctx.players.length;
  return out.slice(0, n > 7 ? 14 - n : 7);
}

const whichOneOfUs: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { qs: ctx.fresh("which-one-of-us", ctx.content.questions, ROUNDS), i: 0, votes: {}, res: null, crowns: {}, hits: {}, odd: {}, selfs: {}, got: {} };
    ask(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "vote") return settle(s, ctx);
    if (phase === "reveal") {
      // Paid out only now, so the points in the phone's header don't spoil the reveal.
      for (const [p, n] of Object.entries(s.res?.gain ?? {})) ctx.award(p, n);
      s.i++;
      if (s.i % HALF === 0) return ctx.phase("scores", 9);
      return ask(s, ctx);
    }
    if (s.i < s.qs.length) return ask(s, ctx);
    ctx.finish(titles(s, ctx));
  },
  act(s, phase, pid, a, ctx) {
    if (phase !== "vote") return "late";
    if (typeof a?.v !== "string" || !ctx.players.includes(a.v)) return msg("Pick one of the players");
    s.votes[pid] = a.v;
  },
  waiting(s, phase, ctx) { return phase === "vote" ? ctx.players.filter((p) => !valid(s, p, ctx)) : []; },
  tv(s, phase, ctx) {
    if (phase !== "vote" && phase !== "reveal") return {};
    const { text, title } = current(s, ctx);
    const base = { wide: true, n: s.i + 1, of: s.qs.length, text };
    if (phase === "vote" || !s.res) return { ...base, voted: ctx.players.filter((p) => valid(s, p, ctx)).length };
    const { votes, tops, all, split, self } = s.res;
    return { ...base, res: { title, votes, tops, all, split, self } };
  },
  phone(s, phase, pid, ctx) {
    if (phase !== "vote" && phase !== "reveal") return {};
    const { text, title } = current(s, ctx);
    if (phase === "vote" || !s.res) return { kind: "vote", n: s.i + 1, of: s.qs.length, text, picked: s.votes[pid] ?? null };
    const r = s.res, crown = !r.split && r.tops.includes(pid);
    return {
      kind: "reveal", crown, title: crown ? title : "", got: Object.values(r.votes).filter((v) => v === pid).length,
      voted: !!r.votes[pid], silent: !r.tops.length, gain: r.gain[pid] ?? 0, all: r.all, split: r.split, self: r.self.includes(pid),
    };
  },
};
export default whichOneOfUs;
