import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import { cleanText, norm, textAct } from "../../engine/server/kit.ts";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import type { Content } from "./content.ts";

type Ctx = GameCtx<Content>;
type Numbers = Record<string, number>;
interface Station { pole: number; target: number }
interface Guess { value: number; done: boolean }
interface Result {
  gain: Numbers; hits: number; total: number; sync: boolean; streak: number; star: string; record: boolean;
}
interface State {
  authors: string[]; again: boolean; second: boolean; stations: Record<string, Station>; clues: Record<string, TextInput>;
  queue: string[]; played: number; listeners: string[]; guesses: Record<string, Guess>; result: Result | null;
  runs: Numbers; longest: number; tuning: Numbers; writing: Numbers; miss: Numbers;
}
/** The first thing everybody does is guess, on a ready example and without points: it explains the game better than any text. */
const TRIAL = { poles: [msg("No big deal"), msg("Disaster")], text: msg("Burnt dinner"), target: 36 };
const last = (s: State) => !s.again && s.queue.length === 1;
const current = (s: State) => s.stations[s.queue[0]];
const points = (distance: number) => distance <= 4 ? 1000 : distance <= 10 ? 600 : distance <= 18 ? 300 : 0;

function objection(text: string, station: Station, ctx: Ctx) {
  const words = norm(text).split(" ");
  if (text.length > 30) return msg("30 characters at most");
  if (/\p{N}/u.test(text)) return msg("No digits in the hint");
  if (!words[0] || words.length > 2) return msg("Write one or two words");
  const poles = norm(ctx.content.scales[station.pole].join(" ")).split(" ");
  if (words.some(w => poles.includes(w))) return msg("Don't repeat the words on the dial");
}

function deal(s: State, ctx: Ctx) {
  s.clues = {}; s.stations = {};
  const ids = s.authors.filter(p => ctx.players.includes(p));
  ctx.fresh("same-wavelength", ctx.content.scales, ids.length).forEach((pole, i) => {
    s.stations[ids[i]] = { pole, target: 6 + ctx.int(89) };
  });
  ctx.phase("clue", 75, { input: true, canExtend: true });
  ctx.say(s.second && s.played ? "same-wavelength.half" : "same-wavelength.clue");
}
function advance(s: State, ctx: Ctx, half = false) {
  if (!s.queue.length) {
    if (!s.again) return ctx.phase("scores", 9);
    s.second = true; s.again = false;
    return deal(s, ctx);
  }
  s.listeners = ctx.players.filter(p => p !== s.queue[0]);
  s.guesses = {}; s.result = null;
  ctx.phase("guess", 28, { input: true });
  ctx.sfx("slide");
  if (last(s)) ctx.say("same-wavelength.last");
  else if (half) ctx.say("same-wavelength.half");
  else if (!s.played) ctx.say("same-wavelength.guess");
}

function settle(s: State, ctx: Ctx) {
  const author = s.queue[0], target = current(s).target;
  const gain: Numbers = {};
  let hits = 0, centres = 0, star = "", streak = 0;
  for (const p of s.listeners) {
    const guess = s.guesses[p];
    const d = guess ? Math.abs(guess.value - target) : 101;
    gain[p] = points(d);
    s.runs[p] = gain[p] ? (s.runs[p] ?? 0) + 1 : 0;
    if (s.runs[p] > streak) { streak = s.runs[p]; star = p; }
    if (gain[p]) hits++;
    else if (guess) s.miss[p] = Math.max(s.miss[p] ?? 0, d);
    if (gain[p] === 1000) centres++;
    s.tuning[p] = (s.tuning[p] ?? 0) + gain[p];
  }
  const present = s.listeners.filter(p => ctx.present(p));
  const sync = present.length > 0 && present.every(p => gain[p] > 0);
  gain[author] = Math.min(1500, (hits + centres) * 250);
  s.writing[author] = (s.writing[author] ?? 0) + gain[author];
  for (const p of Object.keys(gain)) {
    if (sync && (p === author || present.includes(p))) gain[p] += 300;
    if (last(s)) gain[p] *= 2;
    ctx.award(p, gain[p]);
  }
  const total = s.listeners.filter(p => ctx.present(p) || s.guesses[p]).length;
  s.result = { gain, hits, total, sync, star, streak, record: streak >= 2 && streak > s.longest };
  s.longest = Math.max(s.longest, streak);
  ctx.phase("reveal", 8);
  if (sync) ctx.say("same-wavelength.sync");
  else if (!hits) ctx.say("same-wavelength.miss");
}

function finish(s: State, ctx: Ctx) {
  const titles: { pid: string; title: Msg }[] = [];
  function best(map: Numbers, title: Msg) {
    const high = Math.max(0, ...ctx.players.map(p => map[p] ?? 0));
    const pid = high && ctx.players.find(p => map[p] === high && !titles.some(t => t.pid === p));
    if (pid) titles.push({ pid, title });
  }
  best(s.tuning, msg("Golden ear")); best(s.writing, msg("Master of hints")); best(s.miss, msg("On their own frequency"));
  ctx.finish(titles);
}

const sameWavelength: GameDef<State, Content> = {
  start(ctx) {
    const s: State = { authors: [...ctx.players], again: ctx.players.length <= 4, second: false, stations: {}, clues: {}, queue: [], played: 0,
      listeners: [], guesses: {}, result: null, runs: {}, longest: 0, tuning: {}, writing: {}, miss: {} };
    s.listeners = [...ctx.players];
    ctx.phase("try", 30, { input: true, canExtend: true }); ctx.say("same-wavelength.try");
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "try") {
      const gain: Numbers = {}; for (const p of ctx.players) if (s.guesses[p]) gain[p] = points(Math.abs(s.guesses[p].value - TRIAL.target));
      s.result = { gain, hits: Object.values(gain).filter(Boolean).length, total: Object.keys(gain).length, sync: false, streak: 0, star: "", record: false };
      ctx.phase("tried", 10); ctx.say("same-wavelength.tried"); return;
    }
    if (phase === "tried") { s.guesses = {}; s.result = null; s.listeners = []; return deal(s, ctx); }
    if (phase === "clue") {
      // Draw from valid submissions, not the fastest eight typists.
      s.queue = ctx.shuffle(ctx.players.filter(p => s.stations[p] && s.clues[p] && !objection(s.clues[p].text, s.stations[p], ctx))).slice(0, 8 - s.played);
      return advance(s, ctx);
    }
    if (phase === "guess") {
      // Freeze the needles, but keep the target and all scores off the wire through the drumroll.
      s.listeners = s.listeners.filter(p => ctx.players.includes(p));
      const n = s.listeners.filter(p => s.guesses[p]).length;
      const voice = s.played % 3 === 0 ? ctx.say("same-wavelength.drum") : 0;
      return ctx.phase("tune", Math.max(voice + 0.5, 2.4 + n * 0.34));
    }
    if (phase === "tune") return settle(s, ctx);
    if (phase === "reveal") {
      s.queue.shift(); s.played++;
      const total = s.played + s.queue.length;
      const half = s.again ? !s.queue.length && total + s.authors.length > 4 : !s.second && total > 4 && s.played === Math.ceil(total / 2);
      if (half) return ctx.phase("scores", 9);
      return advance(s, ctx);
    }
    if (s.again || s.queue.length) return advance(s, ctx, true);
    finish(s, ctx);
  },
  act(s, phase, pid, a, ctx) {
    if (!ctx.players.includes(pid)) return "late";
    if (phase === "clue" && s.stations[pid]) {
      if (a?.k === "send") {
        const err = objection(cleanText(a.text, 31), s.stations[pid], ctx);
        if (err) return err;
      }
      // Invalid drafts survive reloads for editing, but never enter the queue.
      return textAct(s.clues, pid, a, 30);
    }
    if (phase === "try" && !s.listeners.includes(pid)) s.listeners.push(pid);
    if ((phase !== "guess" && phase !== "try") || !s.listeners.includes(pid)) return "late";
    if ((a?.k !== "draft" && a?.k !== "lock") || !Number.isInteger(a.v) || a.v < 0 || a.v > 100) return msg("Pick a spot on the dial");
    s.guesses[pid] = { value: a.v, done: a.k === "lock" };
  },
  waiting(s, phase, ctx) {
    if (phase === "clue") return ctx.players.filter(p => s.stations[p] && !s.clues[p]?.done);
    if (phase === "guess" || phase === "try") return ctx.players.filter(p => s.listeners.includes(p) && !s.guesses[p]?.done);
    return [];
  },
  tv(s, phase, ctx) {
    if (phase === "try" || phase === "tried") {
      const base = { wide: true, trial: true, poles: TRIAL.poles, text: TRIAL.text, n: 0, last: false };
      if (phase === "try") return { ...base, input: true, locked: s.listeners.filter(p => s.guesses[p]?.done) };
      return { ...base, target: TRIAL.target, result: s.result, needles: s.listeners.filter(p => s.guesses[p]).map(pid => ({ pid, value: s.guesses[pid].value })) };
    }
    if (phase === "clue") return { second: s.second, draw: s.authors.length > 8 };
    if (phase === "scores") return {};
    const author = s.queue[0];
    const base = { wide: true, author, poles: ctx.content.scales[current(s).pole], text: s.clues[author].text, n: s.played + 1, last: last(s) };
    if (phase === "guess") return { ...base, input: true, locked: s.listeners.filter(p => s.guesses[p]?.done) };
    const needles = s.listeners.filter(p => s.guesses[p]).map(pid => ({ pid, value: s.guesses[pid].value }));
    if (phase === "tune") return { ...base, needles };
    return { ...base, needles, target: current(s).target, result: s.result };
  },
  phone(s, phase, pid, ctx) {
    if (phase === "try" || phase === "tried") {
      const base = { trial: true, poles: TRIAL.poles, text: TRIAL.text, mine: false, last: false, value: s.guesses[pid]?.value ?? null };
      return phase === "try" ? { ...base, kind: "guess", input: true, locked: !!s.guesses[pid]?.done } : { ...base, kind: "reveal", target: TRIAL.target, gain: s.result!.gain[pid] ?? 0, hits: 0, sync: false };
    }
    if (phase === "clue") {
      const mine = s.stations[pid];
      return mine ? { kind: phase, poles: ctx.content.scales[mine.pole], target: mine.target, draft: s.clues[pid]?.text ?? "", done: !!s.clues[pid]?.done } : {};
    }
    if (phase === "scores" || phase === "tune") return {};
    const author = s.queue[0], mine = author === pid;
    if (!mine && !s.listeners.includes(pid)) return {};
    const base = { kind: phase, poles: ctx.content.scales[current(s).pole], text: s.clues[author].text, mine, last: last(s) };
    const value = s.guesses[pid]?.value ?? null;
    if (phase === "reveal") return { ...base, target: current(s).target, value, gain: s.result!.gain[pid], hits: s.result!.hits, sync: s.result!.sync };
    return mine ? { ...base, target: current(s).target } : { ...base, input: true, value, locked: !!s.guesses[pid]?.done };
  },
};
export default sameWavelength;
