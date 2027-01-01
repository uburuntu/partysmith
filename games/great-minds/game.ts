// One person guesses a word, everybody else writes a one-word hint. Equal hints burn, so think of something nobody else will.
import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { cleanText, kin, norm, textAct } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

type Ctx = GameCtx<Content>;
type Numbers = Record<string, number>;
interface Hint { pid: string; text: string }
interface S {
  order: string[]; i: number; word: string; writers: string[]; hints: Record<string, TextInput>; alive: Hint[]; burnt: Hint[];
  tries: string[]; ok: boolean; gone: boolean; gain: Numbers; stat: Record<"head" | "help" | "fire", Numbers>;
}
export const PRIZE = [1000, 700, 400];
const guesser = (s: S) => s.order[s.i];
const add = (m: Numbers, k: string, n = 1) => { m[k] = (m[k] ?? 0) + n; };
const near = (a: string, b: string) => { // one typo in a long word
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++miss > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return miss + (a.length - i) + (b.length - j) <= 1;
};
export const hits = (guess: string, word: string, lang = "") => { const w = norm(word); return norm(guess).split(" ").some((g) => g === w || kin(g, w, lang) || near(g, w)); };
export function objection(text: string, word: string, lang = ""): Msg | undefined {
  const w = norm(text).split(" ");
  if (!w[0] || w.length > 1) return msg("One word only");
  const t = norm(word); if (kin(w[0], t, lang) || w[0].includes(t) || (w[0].length > 3 && t.includes(w[0]))) return msg("Too close to the word itself");
}
function turn(s: S, ctx: Ctx) {
  while (s.i < s.order.length && (!ctx.players.includes(guesser(s)) || !ctx.present(guesser(s)))) s.i++;
  if (s.i >= s.order.length) return ctx.phase("scores", 9);
  s.word = ctx.content.words[ctx.fresh("great-minds", ctx.content.words, 1)[0]]; s.writers = ctx.players.filter((p) => p !== guesser(s));
  s.hints = {}; s.alive = []; s.burnt = []; s.tries = []; s.ok = false; s.gone = false; s.gain = {};
  ctx.phase("hint", 45, { input: true, canExtend: true }); ctx.sfx("slide");
  ctx.say(s.i === s.order.length - 1 ? "great-minds.last" : "great-minds.hint");
}
function burn(s: S, ctx: Ctx) {
  const all = s.writers.filter((p) => s.hints[p]?.text && !objection(s.hints[p].text, s.word, ctx.lang)).map((pid) => ({ pid, text: s.hints[pid].text }));
  const twin = (h: Hint) => all.some((o) => o !== h && kin(norm(o.text), norm(h.text), ctx.lang));
  s.alive = ctx.shuffle(all.filter((h) => !twin(h))); s.burnt = all.filter(twin);
  for (const h of s.burnt) add(s.stat.fire, h.pid);
  ctx.phase("burn", 6.5);
  ctx.say(s.burnt.length ? "great-minds.burn" : all.length ? "great-minds.clean" : "great-minds.none");
}
function settle(s: S, ctx: Ctx) {
  if (s.ok) {
    const g = guesser(s); add(s.gain, g, PRIZE[s.tries.length - 1]); add(s.stat.head, g);
    for (const h of s.alive) { add(s.gain, h.pid, 400); add(s.stat.help, h.pid); }
    for (const p of Object.keys(s.gain)) ctx.award(p, s.gain[p]);
  }
  ctx.phase("result", 9); if (!s.gone) ctx.say(s.ok ? "great-minds.yes" : "great-minds.no");
}

const greatMinds: GameDef<S, Content> = {
  start(ctx) {
    const seats = ctx.shuffle(ctx.players).slice(0, 8);
    const s: S = { order: seats.length > 4 ? seats : [...seats, ...seats], i: 0, word: "", writers: [], hints: {}, alive: [], burnt: [], tries: [], ok: false, gone: false, gain: {}, stat: { head: {}, help: {}, fire: {} } };
    turn(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase !== "result" && phase !== "scores" && !ctx.players.includes(guesser(s))) { s.gone = true; return settle(s, ctx); }
    if (phase === "hint") return burn(s, ctx);
    if (phase === "burn") {
      if (!s.alive.length) return settle(s, ctx);
      ctx.phase("guess", 50, { input: true, canExtend: true }); ctx.say("great-minds.guess"); return;
    }
    if (phase === "guess") return settle(s, ctx);
    if (phase === "result") { s.i++; if (s.i === Math.ceil(s.order.length / 2) || s.i >= s.order.length) return ctx.phase("scores", 9); }
    if (s.i < s.order.length) return turn(s, ctx);
    const titles: { pid: string; title: Msg }[] = [];
    const best = (m: Numbers, title: Msg) => { const top = Math.max(0, ...ctx.players.map((p) => m[p] ?? 0)), pid = top && ctx.players.find((p) => m[p] === top && !titles.some((t) => t.pid === p)); if (pid) titles.push({ pid, title }); };
    best(s.stat.help, msg("Best hint giver")); best(s.stat.head, msg("Bright spark")); best(s.stat.fire, msg("Great minds think alike"));
    ctx.finish(titles);
  },
  act(s, phase, pid, a, ctx) {
    if (!ctx.players.includes(pid)) return "late";
    if (phase === "hint") {
      if (!s.writers.includes(pid)) return msg("The others are giving hints now");
      if (a?.k === "send") { const e = objection(cleanText(a.text, 22), s.word, ctx.lang); if (e) return e; }
      return textAct(s.hints, pid, a, 22);
    }
    if (phase !== "guess" || pid !== guesser(s) || s.ok || s.tries.length >= PRIZE.length) return "late";
    if (a?.k === "pass") { while (s.tries.length < PRIZE.length) s.tries.push(""); return; }
    const text = cleanText(a?.text, 30);
    if (a?.k !== "send" || !norm(text)) return a?.k === "draft" ? undefined : msg("Write something first");
    s.tries.push(text); s.ok = hits(text, s.word, ctx.lang); ctx.sfx(s.ok ? "right" : "wrong");
  },
  waiting(s, phase, ctx) {
    if (phase === "hint") return ctx.players.filter((p) => s.writers.includes(p) && !s.hints[p]?.done);
    if (phase === "guess") return s.ok || s.tries.length >= PRIZE.length || !ctx.players.includes(guesser(s)) ? [] : [guesser(s)];
    return [];
  },
  tv(s, phase) {
    if (phase === "scores") return {};
    const v = { who: guesser(s), n: s.i + 1, of: s.order.length };
    if (phase === "hint") return { ...v, ready: s.writers.filter((p) => s.hints[p]?.done), writers: s.writers.length };
    // The guesser is looking at this screen: burnt hints stay secret until the end.
    if (phase === "burn") return { ...v, alive: s.alive, burnt: s.burnt.map((h) => h.pid) };
    if (phase === "guess") return { ...v, alive: s.alive, burnt: s.burnt.map((h) => h.pid), tries: s.tries.filter(Boolean), left: PRIZE.length - s.tries.length };
    return { ...v, alive: s.alive, burntHints: s.burnt, tries: s.tries.filter(Boolean), word: s.word, ok: s.ok, gone: s.gone, gain: s.gain };
  },
  phone(s, phase, pid) {
    if (phase === "scores") return {};
    const me = guesser(s) === pid, who = guesser(s);
    if (phase === "hint") return me ? { kind: "rest" } : s.writers.includes(pid) ? { kind: "hint", who, word: s.word, draft: s.hints[pid]?.text ?? "", done: !!s.hints[pid]?.done } : { kind: "watch" };
    if (phase === "guess") return me ? { kind: "guess", hints: s.alive.map((h) => h.text), n: s.tries.length, prize: PRIZE[s.tries.length] ?? 0 } : { kind: "watch", who, word: s.word };
    if (phase === "burn") return me ? { kind: "rest", soon: true } : { kind: "burn", word: s.word, burnt: s.burnt.some((h) => h.pid === pid), wrote: !!s.hints[pid]?.text };
    return { kind: "result", me, ok: s.ok, gain: s.gain[pid] ?? 0, burnt: s.burnt.some((h) => h.pid === pid) };
  },
};
export default greatMinds;
