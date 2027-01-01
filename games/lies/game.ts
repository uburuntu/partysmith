import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { cap, cleanText, norm, textAct } from "../../engine/server/kit.ts";
import type { Content, Fact } from "./content.ts";

interface Option { text: string; by: string[]; canned: string[]; truth: boolean; voters: string[] }
interface S {
  facts: number[]; i: number;
  ans: Record<string, TextInput>;
  /** Prepared lies handed to a player this round: they pay half. */
  given: Record<string, string[]>;
  opts: Option[]; votes: Record<string, number>; gain: Record<string, number>;
  fooled: Record<string, number>; found: Record<string, number>; fell: Record<string, number>; helped: Record<string, number>; best: Record<string, number>;
}
type Ctx = GameCtx<Content>;
const MAX = 40, MIN_OPTIONS = 5, BREAKS = [2, 5]; // standings after the 3rd and the 6th fact
const fact = (s: S, ctx: Ctx): Fact => ctx.content.facts[s.facts[s.i]];
const last = (s: S) => s.i === s.facts.length - 1;
const bump = (m: Record<string, number>, p: string, n = 1) => { m[p] = (m[p] ?? 0) + n; };

// ---------- is it the truth in disguise? ----------
function lev(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
/** Same word in another case or with a typo. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const n = Math.min(a.length, b.length), d = Math.abs(a.length - b.length);
  if (n < 3) return false;
  let p = 0; while (p < n && a[p] === b[p]) p++;
  if (d <= (n < 5 ? 2 : 3) && p >= Math.max(3, n < 6 ? n - 1 : n - 2)) return true;
  return n >= 5 && n + d >= 6 && lev(a, b) <= (n >= 9 ? 2 : 1);
}
const words = (s: string) => { const w = norm(s).split(" ").filter(Boolean), long = w.filter((x) => x.length > 2); return long.length ? long : w; };
/** The answer contains the truth (or one of its synonyms), or is a piece of it. */
export function isTruth(text: string, f: Fact): boolean {
  const mine = words(text), glued = norm(text).replaceAll(" ", "");
  if (!mine.length) return false;
  if ([f.truth, ...f.accept].some((a) => glued === norm(a).replaceAll(" ", "") || words(a).every((w) => mine.some((m) => sameWord(m, w))))) return true;
  const truth = words(f.truth);
  return mine.some((m) => m.length > 4) && mine.every((m) => truth.some((w) => sameWord(m, w)));
}
/** One look for all options, so that typing habits don't give the truth away. */
export function tidy(text: string): string {
  let t = cleanText(text, MAX).replace(/[\s.,;:!?…]+$/u, "").replace(/^[\s.,;:!?…-]+/u, "");
  const q = /^[«"„“'](.*)[»"“”']$/u.exec(t);
  if (q && !/[«»"„“”]/u.test(q[1])) t = q[1].trim();
  if (t.length > 5 && t === t.toUpperCase()) t = t.toLowerCase();
  return cap(t);
}

// ---------- rounds ----------
function ask(s: S, ctx: Ctx) {
  s.i++; s.ans = {}; s.given = {}; s.opts = []; s.votes = {}; s.gain = {};
  ctx.phase("write", 65, { input: true, canExtend: true });
  if (last(s)) ctx.say("lies.final"); else if (s.i % 3 === 0) ctx.say("lies.write");
  ctx.read(fact(s, ctx).text);
}
function collect(s: S, ctx: Ctx) {
  const f = fact(s, ctx), opts: Option[] = [{ text: tidy(f.truth), by: [], canned: [], truth: true, voters: [] }];
  for (const [p, a] of Object.entries(s.ans)) {
    const text = tidy(a.text), key = norm(text);
    if (!key || isTruth(text, f)) continue; // a draft may have wandered into the truth
    let o = opts.find((x) => norm(x.text) === key);
    if (!o) opts.push(o = { text, by: [], canned: [], truth: false, voters: [] });
    o.by.push(p);
    if (s.given[p]?.some((x) => norm(x) === key)) { o.canned.push(p); bump(s.helped, p); }
  }
  for (const l of ctx.shuffle(f.lies)) {
    if (opts.length >= MIN_OPTIONS) break;
    if (!opts.some((o) => norm(o.text) === norm(l))) opts.push({ text: tidy(l), by: [], canned: [], truth: false, voters: [] });
  }
  s.opts = ctx.shuffle(opts);
  ctx.phase("vote", 30, { input: true });
  ctx.say("lies.vote");
}
/** Lies somebody believed, the most successful one last. */
const caught = (s: S) => s.opts.filter((o) => !o.truth && o.voters.length).sort((a, b) => a.voters.length - b.voters.length);
const pace = (n: number) => (n < 3 ? 4400 : n < 5 ? 3700 : 3000);

function count(s: S, ctx: Ctx) {
  const k = last(s) ? 2 : 1;
  for (const [p, i] of Object.entries(s.votes)) s.opts[i]?.voters.push(p);
  for (const o of s.opts) {
    if (o.truth) { for (const p of o.voters) { bump(s.gain, p, 1000 * k); bump(s.found, p); } continue; }
    for (const p of o.voters) bump(s.fell, p);
    if (o.voters.length) for (const p of o.by) {
      bump(s.gain, p, o.voters.length * (o.canned.includes(p) ? 250 : 500) * k);
      bump(s.fooled, p, o.voters.length);
      s.best[p] = Math.max(s.best[p] ?? 0, o.voters.length);
    }
  }
  const n = caught(s).length;
  if (!n) return truth(s, ctx);
  ctx.phase("lies", (n * pace(n) + 700) / 1000);
}
function truth(s: S, ctx: Ctx) {
  for (const [p, n] of Object.entries(s.gain)) ctx.award(p, n);
  for (const o of caught(s)) for (const p of o.by) if (!o.canned.includes(p)) ctx.keep({ k: "lie", pid: p, q: fact(s, ctx).text, a: o.text, truth: fact(s, ctx).truth, fooled: o.voters.length });
  ctx.phase("reveal", 11);
  ctx.say(s.opts.find((o) => o.truth)!.voters.length ? "lies.truth" : "lies.nobody");
  ctx.read("=" + fact(s, ctx).text);
}

const lies: GameDef<S, Content> = {
  start(ctx) {
    const s: S = { facts: ctx.fresh("lies", ctx.content.facts, 7), i: -1, ans: {}, given: {}, opts: [], votes: {}, gain: {}, fooled: {}, found: {}, fell: {}, helped: {}, best: {} };
    ask(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "write") return collect(s, ctx);
    if (phase === "vote") return count(s, ctx);
    if (phase === "lies") return truth(s, ctx);
    if (phase === "reveal" && (last(s) || BREAKS.includes(s.i))) return ctx.phase("scores", 9);
    if (!last(s)) return ask(s, ctx);
    const titles: { pid: string; title: Msg }[] = [];
    const add = (m: Record<string, number>, min: number, title: Msg) => {
      const e = Object.entries(m).filter(([p, n]) => n >= min && !titles.some((t) => t.pid === p)).sort((a, b) => b[1] - a[1])[0];
      if (e) titles.push({ pid: e[0], title });
    };
    add(s.fooled, 1, msg("Golden pen of lies")); add(s.found, 1, msg("Human lie detector")); add(s.fell, 2, msg("Most gullible reader")); add(s.best, 2, msg("Scoop of the day")); add(s.helped, 1, msg("The editor's best friend"));
    ctx.finish(titles.slice(0, ctx.players.length > 7 ? 3 : 4)); // more don't fit next to a long list of places
  },
  act(s, phase, pid, a, ctx) {
    if (phase === "write") {
      const f = fact(s, ctx);
      if (a?.k === "lie") {
        if (s.ans[pid]?.done) return;
        const taken = Object.entries(s.ans).filter(([p]) => p !== pid).map(([, x]) => norm(x.text)), had = s.given[pid] ?? [];
        const free = f.lies.filter((l) => !taken.includes(norm(l)));
        const fresh = free.filter((l) => !had.includes(l));
        const text = ctx.pickOne(fresh.length ? fresh : free.length ? free : f.lies);
        s.given[pid] = [...had, text];
        s.ans[pid] = { text: cap(text), done: true };
        return;
      }
      if (a?.k === "send" && isTruth(cleanText(a.text, MAX), f)) return msg("That's too close to the truth, think of something else");
      if (a?.k === "send" && !norm(cleanText(a.text, MAX))) return msg("Write something first");
      return textAct(s.ans, pid, a, MAX);
    }
    if (phase === "vote") {
      const o = Number.isInteger(a?.v) ? s.opts[a.v] : undefined;
      if (!o) return msg("That vote makes no sense");
      if (o.by.includes(pid)) return msg("That lie is yours, pick another");
      s.votes[pid] = a.v;
      return;
    }
    return "late";
  },
  waiting(s, phase, ctx) {
    if (phase === "write") return ctx.players.filter((p) => !s.ans[p]?.done);
    if (phase === "vote") return ctx.players.filter((p) => s.votes[p] === undefined);
    return [];
  },
  tv(s, phase, ctx) {
    if (s.i < 0) return {};
    const f = fact(s, ctx), v = { n: s.i + 1, of: s.facts.length, final: last(s), text: f.text };
    if (phase === "vote") return { ...v, options: s.opts.map((o) => o.text) };
    if (phase === "lies") { const c = caught(s); return { ...v, pace: pace(c.length), lies: c.map((o) => ({ text: o.text, voters: o.voters, by: o.by, canned: o.canned, pay: last(s) ? 1000 : 500 })) }; }
    if (phase === "reveal") { const o = s.opts.find((x) => x.truth)!; return { ...v, truth: f.truth, why: f.why, voters: o.voters, pay: last(s) ? 2000 : 1000, all: Object.keys(s.votes).length }; }
    return v;
  },
  phone(s, phase, pid, ctx) {
    if (s.i < 0) return {};
    const f = fact(s, ctx), v = { kind: phase, n: s.i + 1, of: s.facts.length, final: last(s), text: f.text };
    if (phase === "write") return { ...v, form: f.form, draft: s.ans[pid]?.text ?? "", done: !!s.ans[pid]?.done };
    if (phase === "vote") return { ...v, picked: s.votes[pid] ?? null, cards: s.opts.map((o, i) => ({ id: i, text: o.text, mine: o.by.includes(pid) })) };
    if (phase === "reveal") {
      const fooled = s.opts.filter((o) => o.by.includes(pid)).reduce((n, o) => n + o.voters.length, 0);
      return { ...v, truth: f.truth, why: f.why, gain: s.gain[pid] ?? 0, found: !!s.opts.find((o) => o.truth)?.voters.includes(pid), fooled };
    }
    return v;
  },
};
export default lies;
