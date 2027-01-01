// Twelve words on the screen. Everybody but the spy knows which one is secret. One hint each, a talk, a vote.
import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { cleanText, kin, textAct, words } from "../../engine/server/kit.ts";
import type { Content, Topic } from "./content.ts";

type Ctx = GameCtx<Content>;
type Numbers = Record<string, number>;
interface S {
  round: number; topic: number; word: number; spy: string; seats: string[]; clues: Record<string, TextInput>; ready: string[];
  votes: Record<string, string>; accused: string | null; caught: boolean; pick: number | null; fled: boolean; gain: Numbers;
  spied: Numbers; nose: Numbers; slip: Numbers; blamed: Numbers;
}
export const ROUNDS = 4;
const topic = (s: S, ctx: Ctx): Topic => ctx.content.topics[s.topic];
const grid = (s: S, ctx: Ctx) => topic(s, ctx).words;
const add = (m: Numbers, k: string, n = 1) => { m[k] = (m[k] ?? 0) + n; };

/** The same objections for everybody: an error must not tell the spy from the rest. */
export function objection(text: string, topic: Topic, lang = ""): Msg | undefined {
  const w = words(text);
  if (!w.length || text.split(" ").length > 2) return msg("Write one or two words");
  if (topic.words.some((x) => words(x).some((q) => w.some((p) => kin(p, q, lang))))) return msg("You can't use words from the screen");
}
function deal(s: S, ctx: Ctx) {
  const before = s.spy, least = Math.min(...ctx.players.map((p) => s.spied[p] ?? 0));
  // Not the same person twice in a row, otherwise anybody: a strict turn order could be calculated.
  const pool = ctx.players.filter((p) => p !== before && (s.spied[p] ?? 0) <= least + 1);
  s.round++; s.topic = ctx.fresh("impostor", ctx.content.topics, 1)[0]; s.word = ctx.int(grid(s, ctx).length); s.spy = ctx.pickOne(pool.length ? pool : ctx.players); add(s.spied, s.spy);
  s.seats = ctx.shuffle(ctx.players); s.clues = {}; s.ready = []; s.votes = {}; s.accused = null; s.caught = false; s.pick = null; s.fled = false; s.gain = {};
  ctx.phase("clue", 55, { input: true, canExtend: true });
  ctx.say(s.round === ROUNDS ? "impostor.last" : "impostor.clue");
}
const here = (s: S, ctx: Ctx) => s.seats.filter((p) => ctx.players.includes(p));
function settle(s: S, ctx: Ctx) {
  if (!s.fled) {
    const right = Object.keys(s.votes).filter((p) => s.votes[p] === s.spy);
    for (const p of right) { add(s.gain, p, 500); add(s.nose, p); }
    if (!s.caught) { add(s.gain, s.spy, 1000); add(s.slip, s.spy); }
    else if (s.pick === s.word) { add(s.gain, s.spy, 600); add(s.slip, s.spy); }
    else for (const p of here(s, ctx)) if (p !== s.spy) add(s.gain, p, 300);
    for (const p of Object.keys(s.gain)) ctx.award(p, s.gain[p]);
  }
  ctx.phase("result", 10);
  if (s.fled) return;
  ctx.say(!s.caught ? "impostor.away" : s.pick === s.word ? "impostor.stole" : "impostor.fail");
}

const impostor: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { round: 0, topic: 0, word: 0, spy: "", seats: [], clues: {}, ready: [], votes: {}, accused: null, caught: false, pick: null, fled: false, gain: {}, spied: {}, nose: {}, slip: {}, blamed: {} };
    deal(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase !== "result" && phase !== "scores" && !ctx.players.includes(s.spy)) { s.fled = true; return settle(s, ctx); }
    if (phase === "clue") { ctx.phase("talk", 90, { input: true, canExtend: true }); ctx.sfx("slide"); ctx.say("impostor.talk"); return; }
    if (phase === "talk") { ctx.phase("vote", 30, { input: true }); ctx.say("impostor.vote"); return; }
    if (phase === "vote") {
      const by: Numbers = {}; for (const p of Object.values(s.votes)) if (ctx.players.includes(p)) add(by, p);
      const top = Math.max(0, ...Object.values(by)), first = Object.keys(by).filter((p) => by[p] === top);
      s.accused = first.length === 1 ? first[0] : null; s.caught = s.accused === s.spy;
      if (s.accused && !s.caught) add(s.blamed, s.accused);
      ctx.phase("unmask", 8); ctx.sfx("drum"); return;
    }
    if (phase === "unmask") {
      if (!s.caught) return settle(s, ctx);
      ctx.phase("steal", 25, { input: true }); ctx.say("impostor.steal"); return;
    }
    if (phase === "steal") return settle(s, ctx);
    if (phase === "result" && (s.round === ROUNDS / 2 || s.round >= ROUNDS)) return ctx.phase("scores", 9);
    if (s.round < ROUNDS) return deal(s, ctx);
    const titles: { pid: string; title: Msg }[] = [];
    const best = (m: Numbers, title: Msg) => { const top = Math.max(0, ...ctx.players.map((p) => m[p] ?? 0)), pid = top && ctx.players.find((p) => m[p] === top && !titles.some((t) => t.pid === p)); if (pid) titles.push({ pid, title }); };
    best(s.nose, msg("Nose for impostors")); best(s.slip, msg("Uncatchable")); best(s.blamed, msg("Always looks guilty"));
    ctx.finish(titles);
  },
  act(s, phase, pid, a, ctx) {
    if (!ctx.players.includes(pid) || !s.seats.includes(pid)) return "late";
    if (phase === "clue") {
      if (a?.k === "send") { const e = objection(cleanText(a.text, 24), topic(s, ctx), ctx.lang); if (e) return e; }
      return textAct(s.clues, pid, a, 24);
    }
    if (phase === "talk") { if (a?.k !== "ready") return "late"; if (!s.ready.includes(pid)) s.ready.push(pid); return; }
    if (phase === "vote") {
      if (typeof a?.v !== "string" || a.v === pid || !here(s, ctx).includes(a.v)) return msg("Pick another person");
      s.votes[pid] = a.v; return;
    }
    if (phase === "steal") {
      if (pid !== s.spy) return msg("It's the impostor's turn");
      if (!Number.isInteger(a?.v) || !grid(s, ctx)[a.v]) return msg("That choice makes no sense");
      s.pick = a.v; return;
    }
    return "late";
  },
  waiting(s, phase, ctx) {
    const ids = here(s, ctx);
    if (phase === "clue") return ids.filter((p) => !s.clues[p]?.done);
    if (phase === "talk") return ids.filter((p) => !s.ready.includes(p));
    if (phase === "vote") return ids.filter((p) => !s.votes[p]);
    if (phase === "steal") return s.pick === null ? [s.spy] : [];
    return [];
  },
  tv(s, phase, ctx) {
    if (phase === "scores") return {};
    const v = { round: s.round, of: ROUNDS, topic: topic(s, ctx).name, words: grid(s, ctx) };
    if (phase === "clue") return v;
    const clues = here(s, ctx).map((pid) => ({ pid, text: s.clues[pid]?.text && !objection(s.clues[pid].text, topic(s, ctx), ctx.lang) ? s.clues[pid].text : "" }));
    if (phase === "talk" || phase === "vote") return { ...v, clues };
    const votes = clues.map((c) => ({ ...c, by: Object.keys(s.votes).filter((p) => s.votes[p] === c.pid) }));
    if (phase === "unmask") return { ...v, clues: votes, accused: s.accused, spy: s.spy, caught: s.caught };
    if (phase === "steal") return { ...v, spy: s.spy };
    return { ...v, spy: s.spy, word: s.word, pick: s.pick, caught: s.caught, fled: s.fled, gain: s.gain };
  },
  phone(s, phase, pid, ctx) {
    if (phase === "scores") return {};
    if (!s.seats.includes(pid)) return { kind: "late" };
    const isSpy = s.spy === pid, v = { spy: isSpy, topic: topic(s, ctx).name, word: isSpy ? null : grid(s, ctx)[s.word] };
    if (phase === "clue") return { ...v, kind: "clue", draft: s.clues[pid]?.text ?? "", done: !!s.clues[pid]?.done };
    if (phase === "talk") return { ...v, kind: "talk", ready: s.ready.includes(pid) };
    if (phase === "vote") return { ...v, kind: "vote", picked: s.votes[pid] ?? null, who: here(s, ctx).filter((p) => p !== pid).map((p) => ({ pid: p, text: s.clues[p]?.text ?? "" })) };
    if (phase === "steal") return isSpy ? { kind: "steal", words: grid(s, ctx), pick: s.pick } : { kind: "wait" };
    if (phase === "result") return { kind: "result", gain: s.gain[pid] ?? 0, spy: isSpy };
    return { kind: "wait" };
  },
};
export default impostor;
