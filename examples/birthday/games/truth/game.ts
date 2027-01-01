// The rules. Nothing here knows about sockets, timers or screens: a phase begins, people act, a phase ends.
import type { GameDef } from "partysmith/engine/server/kit.ts";
import { msg } from "partysmith/engine/shared/msg.ts";
import type { Content } from "./content.ts";

/** Plain JSON: it is saved all the time, so a restart of the server loses nothing. */
interface S { order: number[]; i: number; votes: Record<string, { yes: boolean; at: number }>; began: number; gain: Record<string, number>; right: Record<string, number> }

const game: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { order: ctx.fresh("truth", ctx.content.facts, 6), i: 0, votes: {}, began: 0, gain: {}, right: {} };
    ask(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "ask") {
      const fact = ctx.content.facts[s.order[s.i]];
      s.gain = {};
      for (const [pid, v] of Object.entries(s.votes)) if (v.yes === fact.true) { s.gain[pid] = v.at < 6000 ? 1200 : 1000; s.right[pid] = (s.right[pid] ?? 0) + 1; }
      ctx.phase("answer", 9);
      return;
    }
    for (const [pid, n] of Object.entries(s.gain)) ctx.award(pid, n); // after the answer was on the screen, or the phones would give it away
    if (++s.i < s.order.length) return ask(s, ctx);
    const best = ctx.players.reduce((a, b) => ((s.right[b] ?? 0) > (s.right[a] ?? 0) ? b : a));
    ctx.finish(s.right[best] ? [{ pid: best, title: msg("Knows too much") }] : []);
  },
  act(s, phase, pid, a, ctx) {
    if (phase !== "ask" || !ctx.players.includes(pid)) return "late";
    if (typeof a?.yes !== "boolean") return msg("Unknown action");
    s.votes[pid] = { yes: a.yes, at: ctx.now - s.began };
  },
  waiting: (s, phase, ctx) => (phase === "ask" ? ctx.players.filter((p) => !s.votes[p]) : []),
  // The TV is public: the truth goes there only when the vote is over.
  tv(s, phase, ctx) {
    const f = ctx.content.facts[s.order[s.i]], v = { n: s.i + 1, of: s.order.length, text: f.text };
    return phase === "ask" ? v : { ...v, yes: f.true, story: f.story, right: Object.keys(s.gain) };
  },
  phone(s, phase, pid, ctx) {
    if (phase === "ask") return { kind: "ask", text: ctx.content.facts[s.order[s.i]].text, mine: s.votes[pid] ? String(s.votes[pid].yes) : null };
    return { kind: "answer", gain: s.gain[pid] ?? 0 };
  },
};
export default game;

function ask(s: S, ctx: Parameters<typeof game.start>[0]) {
  s.votes = {}; s.began = ctx.now;
  ctx.phase("ask", 25, { input: true, canExtend: true });
  ctx.sfx("whoosh");
  ctx.read(ctx.content.facts[s.order[s.i]].text);
}
