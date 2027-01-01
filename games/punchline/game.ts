import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { textAct } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

interface Duel { text: string; ids: [string, string]; ans: Record<string, TextInput>; votes: Record<string, string>; gain: Record<string, number>; sweep: boolean }
interface S {
  round: number; duels: Duel[]; i: number;
  final: { text: string; ids: string[]; ans: Record<string, TextInput>; order: string[]; votes: Record<string, string>; gain: Record<string, number> } | null;
  wins: Record<string, number>; canned: Record<string, number>; sweeps: Record<string, number>;
}
type Ctx = GameCtx<Content>;
const MAX = 60;

function fill(text: string, ctx: Ctx, not: string[]): string {
  if (!text.includes("{name}")) return text;
  const pool = ctx.players.filter((p) => !not.includes(p));
  return text.replace("{name}", ctx.name(ctx.pickOne(pool.length ? pool : ctx.players)));
}
function deal(s: S, ctx: Ctx) {
  const ids = ctx.shuffle(ctx.players), n = ids.length;
  const pool = ctx.fresh("punchline", ctx.content.prompts, n);
  s.duels = pool.map((q, i) => { const pair: [string, string] = [ids[i], ids[(i + 1) % n]]; return { text: fill(ctx.content.prompts[q], ctx, pair), ids: pair, ans: {}, votes: {}, gain: {}, sweep: false }; });
  s.i = -1;
  ctx.phase("write", 100, { input: true, canExtend: true });
  ctx.say("punchline.write");
}
const has = (d: Duel, p: string) => !!d.ans[p]?.text;
const judges = (d: Duel, ctx: Ctx) => ctx.players.filter((p) => !d.ids.includes(p));
/** The first prompt this player still has to answer. */
const todo = (s: S, pid: string) => s.duels.findIndex((d) => d.ids.includes(pid) && !d.ans[pid]?.done);

function nextDuel(s: S, ctx: Ctx) {
  do s.i++; while (s.i < s.duels.length && !s.duels[s.i].ids.some((p) => has(s.duels[s.i], p)));
  const d = s.duels[s.i];
  if (!d) { ctx.phase("scores", 9); ctx.say(s.round === 1 ? "punchline.half" : "punchline.last"); return; }
  ctx.sfx("whoosh");
  if (!d.ids.every((p) => has(d, p)) || !judges(d, ctx).length) return settle(s, d, ctx);
  ctx.phase("vote", 25, { input: true });
  ctx.read(d.text);
}
function settle(s: S, d: Duel, ctx: Ctx) {
  const votes = Object.values(d.votes), n = votes.length;
  for (const p of d.ids) {
    const other = d.ids.find((q) => q !== p)!;
    const share = !has(d, p) ? 0 : !has(d, other) ? 0.6 : n ? votes.filter((v) => v === p).length / n : 0.5;
    d.gain[p] = Math.round(share * 1000 * s.round * (d.ans[p]?.canned ? 0.5 : 1));
    if (share === 1 && n > 1) { d.sweep = true; d.gain[p] += 250 * s.round; s.sweeps[p] = (s.sweeps[p] ?? 0) + 1; }
    if (share > 0.5) s.wins[p] = (s.wins[p] ?? 0) + 1;
    ctx.award(p, d.gain[p]);
  }
  for (const p of d.ids) { const v = votes.filter((x) => x === p).length; if (v > n / 2 && d.ans[p]?.text && !d.ans[p].canned) ctx.keep({ k: "joke", pid: p, q: d.text, a: d.ans[p].text, votes: v, of: n }); }
  ctx.phase("reveal", 9);
  if (d.sweep) ctx.say("punchline.sweep");
}

const punchline: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { round: 1, duels: [], i: -1, final: null, wins: {}, canned: {}, sweeps: {} };
    deal(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "write") { ctx.say("punchline.vote"); return nextDuel(s, ctx); }
    if (phase === "vote") return settle(s, s.duels[s.i], ctx);
    if (phase === "reveal") return nextDuel(s, ctx);
    if (phase === "scores") {
      if (s.round === 1) { s.round = 2; return deal(s, ctx); }
      s.final = { text: ctx.content.finals[ctx.fresh("punchline.final", ctx.content.finals, 1)[0]], ids: [...ctx.players], ans: {}, order: [], votes: {}, gain: {} };
      ctx.phase("fwrite", 75, { input: true, canExtend: true });
      ctx.say("punchline.final");
      ctx.read(s.final.text);
      return;
    }
    const f = s.final!;
    if (phase === "fwrite") {
      f.order = ctx.shuffle(f.ids.filter((p) => f.ans[p]?.text));
      if (f.order.length < 2) return this.next(s, "fvote", ctx);
      ctx.phase("fvote", 45, { input: true });
      return;
    }
    if (phase === "fvote") {
      const n = Math.max(Object.keys(f.votes).length, 1);
      for (const p of f.order) { f.gain[p] = Math.round((Object.values(f.votes).filter((v) => v === p).length / n) * 3000 * (f.ans[p].canned ? 0.5 : 1)); ctx.award(p, f.gain[p]); }
      const [first] = [...f.order].sort((a, b) => f.gain[b] - f.gain[a]), v = Object.values(f.votes).filter((x) => x === first).length;
      if (first && v && !f.ans[first].canned) ctx.keep({ k: "joke", pid: first, q: f.text, a: f.ans[first].text, votes: v, of: n });
      ctx.sfx("drum");
      ctx.phase("freveal", 14);
      return;
    }
    const best = (m: Record<string, number>) => Object.entries(m).sort((a, b) => b[1] - a[1])[0];
    const titles: { pid: string; title: Msg }[] = [];
    const add = (e: [string, number] | undefined, title: Msg) => { if (e && e[1] > 0 && !titles.some((t) => t.pid === e[0])) titles.push({ pid: e[0], title }); };
    add(best(s.sweeps), msg("Terror of the comedy club")); add(best(s.wins), msg("Duel champion")); add(best(f.gain), msg("The last word")); add(best(s.canned), msg("Jokes off the back of a truck"));
    ctx.finish(titles);
  },
  act(s, phase, pid, a, ctx) {
    if (phase === "write") {
      const d = s.duels[Number(a?.d)];
      if (!d || !d.ids.includes(pid)) return "late";
      if (a.k === "joke") { if (d.ans[pid]?.done) return; d.ans[pid] = { text: ctx.pickOne(ctx.content.canned), done: true, canned: true }; s.canned[pid] = (s.canned[pid] ?? 0) + 1; return; }
      return textAct(d.ans, pid, a, MAX);
    }
    if (phase === "vote") {
      const d = s.duels[s.i];
      if (d.ids.includes(pid)) return msg("This is your duel, the others vote");
      if (!d.ids.includes(a?.v)) return msg("That vote makes no sense");
      d.votes[pid] = a.v;
      return;
    }
    const f = s.final;
    if (phase === "fwrite" && f) {
      if (!f.ids.includes(pid)) f.ids.push(pid);
      if (a?.k === "joke") { f.ans[pid] = { text: ctx.pickOne(ctx.content.canned), done: true, canned: true }; s.canned[pid] = (s.canned[pid] ?? 0) + 1; return; }
      return textAct(f.ans, pid, a, MAX);
    }
    if (phase === "fvote" && f) {
      if (a?.v === pid) return msg("You can't vote for yourself");
      if (!f.order.includes(a?.v)) return msg("That vote makes no sense");
      f.votes[pid] = a.v;
      return;
    }
    return "late";
  },
  waiting(s, phase, ctx) {
    if (phase === "write") return ctx.players.filter((p) => todo(s, p) >= 0);
    if (phase === "vote") { const d = s.duels[s.i]; return judges(d, ctx).filter((p) => !d.votes[p]); }
    if (phase === "fwrite") return ctx.players.filter((p) => !s.final!.ans[p]?.done);
    if (phase === "fvote") return ctx.players.filter((p) => !s.final!.votes[p] && s.final!.order.some((q) => q !== p));
    return [];
  },
  tv(s, phase) {
    if (phase === "write") return { round: s.round };
    if (phase === "vote" || phase === "reveal") {
      const d = s.duels[s.i], show = phase === "reveal";
      return {
        round: s.round, n: s.i + 1, of: s.duels.length, text: d.text, show, sweep: show && d.sweep,
        cards: d.ids.map((p) => ({ text: d.ans[p]?.text ?? "", pid: show ? p : null, canned: show && !!d.ans[p]?.canned, gain: show ? d.gain[p] ?? 0 : 0, voters: show ? Object.keys(d.votes).filter((v) => d.votes[v] === p) : [] })),
        voted: Object.keys(d.votes).length,
      };
    }
    const f = s.final;
    if (phase === "fwrite") return { final: f?.text };
    if (f && (phase === "fvote" || phase === "freveal")) {
      const show = phase === "freveal";
      const order = show ? [...f.order].sort((a, b) => (f.gain[b] ?? 0) - (f.gain[a] ?? 0)) : f.order;
      return { final: f.text, show, answers: order.map((p) => ({ text: f.ans[p].text, pid: show ? p : null, gain: show ? f.gain[p] ?? 0 : 0, voters: show ? Object.keys(f.votes).filter((v) => f.votes[v] === p) : [] })) };
    }
    return {};
  },
  phone(s, phase, pid) {
    if (phase === "write") {
      const mine = s.duels.map((d, i) => ({ d, i })).filter((x) => x.d.ids.includes(pid));
      const i = todo(s, pid);
      return { kind: "write", of: mine.length, n: mine.findIndex((x) => x.i === i) + 1, d: i, text: s.duels[i]?.text ?? "", draft: s.duels[i]?.ans[pid]?.text ?? "", mine: mine.map((x) => ({ d: x.i, q: x.d.text, a: x.d.ans[pid]?.text ?? "" })) };
    }
    if (phase === "vote") {
      const d = s.duels[s.i];
      return { kind: "vote", text: d.text, mine: d.ids.includes(pid), picked: d.votes[pid] ?? null, cards: d.ids.map((p) => ({ id: p, text: d.ans[p].text })) };
    }
    if (phase === "reveal") { const d = s.duels[s.i]; return { kind: "reveal", mine: d.ids.includes(pid), gain: d.gain[pid] ?? 0 }; }
    const f = s.final;
    if (phase === "fwrite") return { kind: "fwrite", text: f!.text, draft: f!.ans[pid]?.text ?? "", done: !!f!.ans[pid]?.done };
    if (phase === "fvote") return { kind: "fvote", text: f!.text, picked: f!.votes[pid] ?? null, cards: f!.order.filter((p) => p !== pid).map((p) => ({ id: p, text: f!.ans[p].text })) };
    return { kind: "freveal", gain: f?.gain[pid] ?? 0 };
  },
};
export default punchline;
