import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

type Ctx = GameCtx<Content>;
/** What the wheel can land on, and which words suit it: a statue can't show "peels a potato", a trumpet can be heard. */
const MODES = {
  mime: { title: msg("Mime"), rule: msg("Show it with gestures, without a word"), from: ["pose", "poseAndSound", "act", "actAndSound"] },
  talk: { title: msg("Explain"), rule: msg("Explain it in words, but not with parts of the word itself"), from: ["pose", "poseAndSound", "act", "actAndSound"] },
  sound: { title: msg("Noises"), rule: msg("Only noises, no words and no gestures"), from: ["poseAndSound", "actAndSound"] },
  three: { title: msg("Three words"), rule: msg("Three words at most for each one"), from: ["pose", "poseAndSound", "act", "actAndSound"] },
  statue: { title: msg("Statue"), rule: msg("Freeze in one pose for each word"), from: ["pose", "poseAndSound"] },
} satisfies Record<string, { title: Msg; rule: Msg; from: (keyof Content)[] }>;
type Mode = keyof typeof MODES;
const modes = Object.keys(MODES) as Mode[];
const pools = new WeakMap<Content, Record<Mode, string[]>>();
function pool(mode: Mode, ctx: Ctx): string[] {
  let p = pools.get(ctx.content);
  if (!p) pools.set(ctx.content, p = Object.fromEntries(modes.map((k) => [k, MODES[k].from.flatMap((g) => ctx.content[g])])) as Record<Mode, string[]>);
  return p[mode];
}
/** `open`: the word the bell interrupted, nobody has said yet whether it was guessed. */
interface Play { word: string; pid: string | null; time: number; streak: number; bonus: number; open?: boolean }
interface State {
  /** What the host will say on the TV, which follows the wheel and the clock by itself. */
  lines: Record<string, string | null>;
  order: string[]; modes: Mode[]; i: number; used: string[];
  word: string; log: Play[]; rev: number;
  record: number; best: Record<string, number>; ears: Record<string, number>; streaks: Record<string, number>;
}
const actor = (s: State) => s.order[s.i];
const hits = (s: State) => s.log.filter(p => p.pid);
const last = (s: State) => s.log[s.log.length - 1];
const skips = (s: State) => 3 - s.log.filter(p => !p.pid).length;

function spin(s: State, ctx: Ctx) {
  while (s.i < s.order.length && (!ctx.players.includes(actor(s)) || !ctx.present(actor(s)))) s.i++;
  if (s.i >= s.order.length) return ctx.phase("scores", 9);
  s.log = []; s.rev = 0; s.word = "";
  s.lines = Object.fromEntries([["mode", s.modes[0]], ["ten", "ten"], ["record", "record"], ["zero", "zero"]].map(([k, l]) => [k, ctx.line(`charades.${l}`)]));
  ctx.phase("spin", 9);
  ctx.say(s.i + 1 === s.order.length ? "charades.last" : "charades.next");
}
function draw(s: State, ctx: Ctx) {
  const mode = s.modes[0], words = pool(mode, ctx);
  // The same prompt may belong to several decks. Never recycle a revealed word in this game.
  const available = words.filter(w => !s.used.includes(w));
  if (!available.length) { s.word = ""; return result(s, ctx); }
  const candidate = words[ctx.fresh(`charades.${mode}`, words, 1)[0]];
  s.word = s.used.includes(candidate) ? ctx.pickOne(available) : candidate;
  s.used.push(s.word);
}
function show(s: State, ctx: Ctx) {
  if (!ctx.players.includes(actor(s)) || !ctx.present(actor(s))) return result(s, ctx);
  ctx.phase("show", 60, { input: true });
  ctx.say("charades.go");
  draw(s, ctx);
}
const here = (s: State, ctx: Ctx) => ctx.players.includes(actor(s)) && ctx.present(actor(s));
/**
 * Nothing is corrected during the turn: that would eat the performer's minute. After the bell they say who got the
 * last word and fix wrong taps, with the whole list on the TV so that everybody can object.
 */
function check(s: State, ctx: Ctx) {
  if (!here(s, ctx) || (!s.word && !s.log.length)) return result(s, ctx);
  if (s.word) s.log.push({ word: s.word, pid: null, time: ctx.now, streak: 0, bonus: 0, open: true });
  s.word = ""; s.rev++;
  ctx.phase("last", 45, { input: true });
  ctx.sfx("drum"); ctx.say("charades.who");
}
function pay(ctx: Ctx, s: State, sign: number) {
  for (const p of s.log) if (p.pid) {
    if (ctx.players.includes(p.pid)) ctx.award(p.pid, sign * (200 + p.bonus));
    ctx.award(actor(s), sign * (150 + p.bonus));
  }
}
/** One changed answer can make or break a streak, so the whole turn is counted again. */
function recount(s: State, ctx: Ctx, change: () => void) {
  pay(ctx, s, -1);
  change();
  s.log.forEach((p, i) => {
    const prev = s.log[i - 1];
    p.streak = !p.pid ? 0 : prev?.pid && p.time - prev.time <= 8000 ? prev.streak + 1 : 1;
    p.bonus = Math.min(150, Math.max(0, p.streak - 2) * 50);
  });
  pay(ctx, s, 1);
  s.rev++;
}
function result(s: State, ctx: Ctx, checked = false) {
  if (s.word) s.log.push({ word: s.word, pid: null, time: ctx.now, streak: 0, bonus: 0 });
  s.word = "";
  for (const p of s.log) delete p.open;
  const pid = actor(s), won = hits(s);
  s.best[pid] = Math.max(s.best[pid] ?? 0, won.length);
  for (const p of won) {
    s.ears[p.pid!] = (s.ears[p.pid!] ?? 0) + 1;
    s.streaks[pid] = Math.max(s.streaks[pid] ?? 0, p.streak);
  }
  ctx.phase("result", 9);
  if (!checked) ctx.say("charades.stop");
  ctx.sfx("drum");
}
function titles(s: State, ctx: Ctx) {
  const out: { pid: string; title: Msg }[] = [];
  function best(map: Record<string, number>, title: Msg, min = 1) {
    const high = Math.max(min, ...ctx.players.map(p => map[p] ?? 0));
    const pid = ctx.players.find(p => map[p] === high && !out.some(t => t.pid === p));
    if (pid) out.push({ pid, title });
  }
  best(s.best, msg("Star of the stage"));
  best(s.ears, msg("Sharpest ear"));
  best(s.streaks, msg("Longest streak"), 3);
  return out;
}
function info(s: State) {
  const mode = s.modes[0], { title, rule } = MODES[mode];
  return { n: s.i + 1, of: s.order.length, actor: actor(s), mode, title, rule };
}
const charades: GameDef<State, Content> = {
  start(ctx) {
    const seats = ctx.shuffle(ctx.players).slice(0, 8);
    const order = seats.length <= 4 ? seats.concat(seats) : seats;
    const cycle = ctx.shuffle(modes), rest = ctx.shuffle(modes);
    if (cycle[cycle.length - 1] === rest[0]) rest.push(rest.shift()!);
    const s: State = { lines: {}, order, modes: cycle.concat(rest), i: 0, used: [], word: "", log: [], rev: 0, record: 0, best: {}, ears: {}, streaks: {} };
    spin(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "spin") return show(s, ctx);
    if (phase === "show") return check(s, ctx);
    if (phase === "last") return result(s, ctx, true);
    if (phase === "result") {
      s.record = Math.max(s.record, hits(s).length);
      s.modes.shift(); // Skipped seats don't consume a mode.
      s.i++;
      if (s.i === Math.ceil(s.order.length / 2) || s.i === s.order.length) return ctx.phase("scores", 9);
    }
    if (s.i >= s.order.length) return ctx.finish(titles(s, ctx));
    spin(s, ctx);
  },
  act(s, phase, pid, a, ctx) {
    if (pid !== actor(s) || !ctx.players.includes(pid)) return msg("It's not your turn");
    if (phase === "spin" && a?.k === "start") return show(s, ctx);
    if ((phase !== "show" && phase !== "last") || a?.rev !== s.rev) return "late";
    const guesser = a.pid !== pid && ctx.players.includes(a.pid);
    if (phase === "last") {
      if (a.k === "done") return result(s, ctx, true);
      const p = a.k === "fix" && Number.isInteger(a.i) ? s.log[a.i] : undefined;
      if (!p || (a.pid !== null && !guesser)) return msg("Pick who got it");
      recount(s, ctx, () => { p.pid = a.pid; delete p.open; });
      ctx.sfx(a.pid ? "right" : "slide");
      return;
    }
    const skip = a.k === "skip";
    if (skip && skips(s) <= 0) return msg("No skips left");
    if (!skip && (a.k !== "hit" || !guesser)) return msg("Pick who got it");
    recount(s, ctx, () => s.log.push({ word: s.word, pid: skip ? null : a.pid, time: ctx.now, streak: 0, bonus: 0 }));
    ctx.sfx(skip ? "whoosh" : last(s).bonus ? "ding" : "right");
    draw(s, ctx);
  },
  waiting(s, phase, ctx) { return (phase === "show" || phase === "last") && ctx.players.includes(actor(s)) ? [actor(s)] : []; },
  tv(s, phase) {
    if (phase === "scores") return {};
    const base = { ...info(s), wide: true, lines: s.lines };
    if (phase === "spin") return { ...base, reel: modes.map(m => MODES[m].title) };
    const won = hits(s), count = won.length;
    if (phase === "last") return { ...base, count, words: s.log.map(p => p.open ? { ...p, word: "" } : p) };
    if (phase === "show") return { ...base, count, feed: won.slice(-4).reverse(), streak: last(s)?.streak ?? 0, bonus: last(s)?.bonus ?? 0, until: (last(s)?.time ?? 0) + 8000 };
    const by: Record<string, number> = {};
    for (const p of won) by[p.pid!] = (by[p.pid!] ?? 0) + 1;
    const top = Math.max(0, ...Object.values(by));
    return { ...base, count, words: s.log, top, leaders: Object.keys(by).filter(id => by[id] === top), record: count > s.record, streak: Math.max(0, ...won.map(p => p.streak)) };
  },
  phone(s, phase, pid) {
    if (phase === "scores") return {};
    const mine = actor(s) === pid, base = { ...info(s), mine, input: phase === "spin" && mine };
    if (phase === "spin") return base;
    if (phase === "last" && mine) return { ...base, rev: s.rev, words: s.log.map(({ word, pid, open }) => ({ word, pid, open: !!open })) };
    if (phase === "show" && mine) return { ...base, word: s.word, rev: s.rev, skips: skips(s) };
    const won = hits(s).filter(p => mine || p.pid === pid);
    return { ...base, count: won.length, gain: won.reduce((n, p) => n + (mine ? 150 : 200) + p.bonus, 0) };
  },
};
export default charades;
