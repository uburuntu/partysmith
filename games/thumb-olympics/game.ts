import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import type { GameCtx, GameDef } from "../../engine/server/kit.ts";
import {
  COLOR_COUNT, FALL_LIMIT, KIND, MATH_COUNT, PAIR_COUNT, SNOW_CATS, SNOW_COUNT, SNOW_MS, solution,
  FIVE_MAX, FIVE_MS, FIVE_TRIES, GREEN_MAX, GREEN_MIN, GREEN_TRIES, INFO, leftShare, makeShape, MEMO_MAX, MINIS, ODD_SIZES, ODD_TIERS, PICS, TAP_MS, TAP_RATE,
} from "./parts.ts";
import type { Grid, Mini, Prompt, Shape } from "./parts.ts";

/** One player's raw measurements in the current mini-game. */
interface Raw {
  done: boolean;
  /** Taps, answers, successful hits or matches; count: answer (-1 = none yet). */
  n: number;
  /** Milliseconds spent, or elapsed at the last success for quizzes and pairs. */
  t: number;
  /** Mistakes, including cats. */
  miss: number;
  /** Reaction/stop times, cuts, tapped slots, button numbers or card flips. */
  a: number[];
  /** pairs: matched positions. a holds the flips in order, including mismatches. */
  found?: number[];
  last?: number; // elapsed ms at last accepted action
}
interface Row { pid: string; tried: boolean; val: Msg; note: Msg; place: number; pts: number }
interface Fly { k: number; lane: number; dir: number; at: number; dur: number }
interface S {
  order: Mini[]; i: number; at: number;
  raw: Record<string, Raw>; rows: Row[];
  shapes: Shape[]; seq: number[]; grids: Grid[]; birds: Fly[];
  /** Winners by mini-game and false starts, for the titles. */
  best: Record<string, string>; early: Record<string, number>;
  // Optional so pre-update rooms can resume any phase.
  prompts?: Prompt[];
  streak?: { pid: string; wins: number };
  news?: { pid: string; text: Msg }[];
}
const TRIES: Record<Mini, number> = { tap: 0, green: GREEN_TRIES, five: FIVE_TRIES, half: 3, count: 1, memo: MEMO_MAX, odd: ODD_SIZES.length,
  snow: SNOW_COUNT - SNOW_CATS, color: COLOR_COUNT, math: MATH_COUNT, catch: 3, pairs: PAIR_COUNT };
/** Upper limits: everybody finishing ends the phase much earlier. The pace may cut these by 30 %. */
const SECONDS: Record<Mini, number> = { tap: 21, green: 45, five: 45, half: 50, count: 25, memo: 45, odd: 70,
  snow: 27, color: 24, math: 30, catch: 28, pairs: 30 };
const SHOW = 10;

const mini = (s: S) => s.order[s.i];
const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const round = (x: number, d: number) => Number(x.toFixed(d));

/** Even the largest family has only three members. Backtrack rather than
 * retrying random shuffles (also works with a constant RNG). */
function deal(ctx: GameCtx) {
  // When drawn (7 in 12 games), the race always opens the evening.
  const pool = ctx.fresh("thumb-olympics", MINIS, 7).map((i) => MINIS[i]);
  const order: Mini[] = [];
  if (pool.includes("tap")) order.push("tap");
  function arrange(): boolean {
    if (order.length === pool.length) return true;
    for (const m of pool) {
      if (order.includes(m) || KIND[m] === KIND[order[order.length - 1]]) continue;
      order.push(m);
      if (arrange()) return true;
      order.pop();
    }
    return false;
  }
  arrange();
  return order;
}

function prompts(m: "math" | "color", ctx: GameCtx): Prompt[] {
  if (m === "color") {
    const inks = Array.from({ length: 3 }, () => ctx.shuffle([0, 1, 2, 3])).flat();
    return inks.map((ink) => ({ ink, word: (ink + 1 + ctx.int(3)) % 4 }));
  }
  const warmup = ctx.shuffle([[2, 1], [2, 2], [3, 2], [3, 1]]);
  return Array.from({ length: MATH_COUNT }, (_, i) => {
    const a = 2 + ctx.int(4), b = 1 + ctx.int(4);
    const c = 1 + ctx.int(Math.min(a + b - 1, i < 6 ? 2 : 4));
    const terms = i < 3 ? warmup[i] : [a, b, i % 3 === 1 ? c : -c];
    const sum = terms.reduce((x, y) => x + y, 0);
    const start = Math.max(0, sum - ctx.int(4));
    return { terms, options: ctx.shuffle([start, start + 1, start + 2, start + 3]) };
  });
}

function ready(s: S, ctx: GameCtx) {
  const m = mini(s);
  s.raw = {}; s.rows = []; s.shapes = []; s.seq = []; s.grids = []; s.birds = [];
  s.prompts = []; s.news = [];
  if (m === "math" || m === "color") s.prompts = prompts(m, ctx);
  if (m === "pairs") {
    const faces = ctx.shuffle(PICS.map((_, i) => i)).slice(0, PAIR_COUNT);
    s.seq = ctx.shuffle([...faces, ...faces]);
  }
  if (m === "catch") s.seq = [3150, 2050, 2550].map((ms) => ms + ctx.int(300));
  if (m === "snow") {
    const cats = ctx.shuffle(Array.from({ length: SNOW_COUNT - 1 }, (_, i) => i + 1)).slice(0, SNOW_CATS);
    // Nine positions, plus nine for a cat. Never pop twice in the same hole.
    for (let i = 0; i < SNOW_COUNT; i++) {
      const cell = i ? (s.seq[i - 1] + 1 + ctx.int(8)) % 9 : ctx.int(9);
      s.seq.push(cell + (cats.includes(i) ? 9 : 0));
    }
  }
  if (m === "half") s.shapes = (["pie", "gift", "sausage"] as const).map((k) => makeShape(k, ctx.rnd));
  if (m === "memo") {
    for (let i = 0; i < MEMO_MAX; i++) {
      const last = s.seq[i - 1];
      // After a pair, choose one of the other three colours without retrying.
      const pair = i >= 2 && last === s.seq[i - 2];
      s.seq.push(pair ? (last + 1 + ctx.int(3)) % 4 : ctx.int(4));
    }
  }
  if (m === "odd") { const pics = ctx.shuffle(PICS); s.grids = ODD_SIZES.map((n, i) => ({ n, pic: pics[i], tier: ODD_TIERS[i], at: ctx.int(n * n) })); }
  if (m === "count") s.birds = flock(ctx);
  ctx.phase("ready", Math.max(5, ctx.say(`thumb-olympics.${m}`) + 1.5));
}
/** Birds keep to lanes with one speed each, so they never cover one another. */
function flock(ctx: GameCtx): Fly[] {
  const slots: Omit<Fly, "k">[] = [];
  for (let lane = 0; lane < 6; lane++) {
    const dir = ctx.rnd() < 0.5 ? 1 : -1, dur = 3300 + ctx.int(1300);
    for (let at = ctx.int(900); at + dur < 9300; at += 620 + ctx.int(500)) slots.push({ lane, dir, at, dur });
  }
  const red = 8 + ctx.int(8), rest = 11 + ctx.int(6);
  return ctx.shuffle(slots).slice(0, red + rest).map((f, i) => ({ k: i < red ? 0 : 1 + ctx.int(3), ...f })).sort((a, b) => a.at - b.at);
}
const reds = (s: S) => s.birds.filter((b) => b.k === 0).length;

function play(s: S, ctx: GameCtx) {
  s.at = ctx.now;
  ctx.phase("play", SECONDS[mini(s)], { input: true });
  ctx.sfx(mini(s) === "tap" ? "start" : "whoosh");
}

function tried(m: Mini, r: Raw | undefined): r is Raw {
  if (!r) return false;
  if (m === "count") return r.n >= 0;
  if (m === "catch") return r.a.some((v) => v > 0);
  return r.a.length > 0 || r.n > 0 || r.miss > 0;
}
const nearest = (a: number[]) => a.reduce((x, y) => (Math.abs(y - FIVE_MS) < Math.abs(x - FIVE_MS) ? y : x));
/** Quality from 0 to 1 and how to say it. */
function judge(s: S, m: Mini, r: Raw): { q: number; val: Msg; note: Msg } {
  switch (m) {
    case "snow": return { q: (r.n - r.miss) / TRIES.snow, val: msg("{n} {n|point|points}", { n: r.n - r.miss }), note: r.miss ? msg("For the cats: −{n}", { n: r.miss }) : "" };
    case "math": case "color": case "pairs": {
      // A correct answer always beats a faster guess. Break ties by time
      // at the last success (no advantage for skipping a difficult ending).
      const time = r.t / 1000;
      const q = r.n ? (r.n - time / (time + 20)) / TRIES[m] : 0;
      return { q, val: msg("{n} of {of}", { n: r.n, of: TRIES[m] }), note: r.n ? msg("in {s} s", { s: round(time, 2) }) : "" };
    }
    case "catch": {
      const errors = s.seq.map((target, i) => Math.min(FALL_LIMIT, Math.abs(target - (r.a[i] ?? 0))));
      const d = Math.round(errors.reduce((a, b) => a + b, 0) / errors.length);
      return { q: 1 / (1 + d / 220), val: msg("{n} ms", { n: d }), note: msg("average miss") };
    }
    case "tap": return { q: r.n / ((TAP_RATE * TAP_MS) / 1000), val: msg("{n} {n|tap|taps}", { n: r.n }), note: "" };
    case "green": {
      const two = [...r.a, GREEN_MAX, GREEN_MAX].sort((x, y) => x - y).slice(0, 2), ms = Math.round((two[0] + two[1]) / 2), early = r.a.filter((x) => x >= GREEN_MAX).length;
      return { q: clamp((GREEN_MAX - ms) / 780, 0, 1), val: ms >= GREEN_MAX ? msg("too slow") : msg("{n} ms", { n: ms }), note: early ? msg("{n} {n|false start|false starts}", { n: early }) : "" };
    }
    case "five": { const t = nearest(r.a), d = Math.abs(t - FIVE_MS); return { q: 1 / (1 + d / 400), val: msg("{s} s", { s: round(t / 1000, 2) }), note: d < 5 ? msg("right on the second") : "" }; }
    case "half": {
      const off = s.shapes.map((sh, i) => (i < r.a.length ? Math.abs(leftShare(sh.p, r.a[i]) - 0.5) * 100 : 30)), d = off.reduce((x, y) => x + y, 0) / off.length;
      return { q: 1 / (1 + d / 4), val: msg("off by {d}%", { d: round(d, 1) }), note: r.a.length < 3 ? msg("not everything was cut") : "" };
    }
    case "count": { const d = Math.abs(r.n - reds(s)); return { q: [1, 0.7, 0.45, 0.28][d] ?? 0.84 / d, val: String(r.n), note: d ? "" : msg("spot on!") }; }
    case "memo": return { q: r.n / MEMO_MAX, val: msg("{n} {n|light|lights}", { n: r.n }), note: r.n === MEMO_MAX ? msg("no mistakes") : "" };
    case "odd": { const k = r.n / ODD_SIZES.length; return { q: k * (0.5 + 0.5 / (1 + r.t / 40_000)), val: msg("{n} of {of}", { n: r.n, of: ODD_SIZES.length }), note: r.n ? msg("in {s} s", { s: round(r.t / 1000, 1) }) : "" }; }
  }
}
function settle(s: S, ctx: GameCtx) {
  const m = mini(s);
  const all = ctx.players.map((pid) => { const r = s.raw[pid]; return tried(m, r) ? { pid, tried: true, ...judge(s, m, r) } : { pid, tried: false, q: -1, val: msg("didn't try"), note: "" }; }).sort((a, b) => b.q - a.q);
  const top = Math.max(all[0]?.q ?? 0, 0);
  // A decent winner gets 1000 and a weak one at least 700, the rest in proportion to their quality.
  s.rows = all.map((x) => ({
    pid: x.pid, tried: x.tried, val: x.val, note: x.note, place: all.findIndex((y) => y.q === x.q) + 1,
    pts: x.tried ? Math.max(100, Math.round((top > 0 ? (x.q / top) * (700 + 300 * Math.min(top * 2, 1)) : 0) / 10) * 10) : 0,
  }));
  // Keep a visible advantage for a faster finish even when rounding to tens.
  if (m === "pairs" || m === "math" || m === "color" || m === "catch") {
    for (let i = 1; i < s.rows.length; i++) {
      const prev = s.rows[i - 1], row = s.rows[i];
      if (row.tried) row.pts = Math.min(row.pts, Math.max(100, prev.pts - (prev.place === row.place ? 0 : 10)));
    }
  }
  const leaders = () => {
    const max = Math.max(...ctx.players.map((id) => ctx.scores[id] ?? 0));
    return ctx.players.filter((id) => ctx.scores[id] === max);
  };
  const before = leaders();
  for (const r of s.rows) ctx.award(r.pid, r.pts);
  const after = leaders(), first = all[0], second = all[1];
  s.news = [];
  if (s.i > 0 && after.length === 1 && (before.length > 1 || before[0] !== after[0])) s.news.push({ pid: after[0], text: msg("Points leader") });
  if (second && second.q > 0) {
    const a = s.raw[first.pid], b = s.raw[second.pid];
    const close = m === "pairs" || m === "math" || m === "color" || m === "odd"
      ? a.n === b.n && Math.abs(a.t - b.t) <= 500
      : m === "tap" ? a.n - b.n <= 2 : top - second.q <= top * .025;
    if (first.q === second.q || close) s.news.push({ pid: "", text: first.q === second.q ? msg("Sharing first place") : msg("Photo finish!") });
  }
  if (top > 0 && first.q !== second?.q) {
    const wins = s.streak?.pid === first.pid ? s.streak.wins + 1 : 1;
    s.streak = { pid: first.pid, wins };
    if (wins >= 3 && all.length > 1) s.news.push({ pid: first.pid, text: [msg("Third win in a row"), msg("Fourth win in a row"), msg("Fifth win in a row"), msg("Sixth win in a row"), msg("Seventh win in a row")][wins - 3] });
  } else delete s.streak;
  if (top > 0) s.best[m] = s.rows[0].pid;
  if (m === "green") for (const p of Object.keys(s.raw)) s.early[p] = s.raw[p].a.filter((x) => x >= GREEN_MAX).length;
  ctx.phase("result", 7);
}

const thumbOlympics: GameDef<S> = {
  start(ctx) {
    const s: S = { order: deal(ctx), i: 0, at: 0, raw: {}, rows: [], shapes: [], seq: [], grids: [], birds: [], best: {}, early: {} };
    ready(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    const m = mini(s);
    if (phase === "ready" && m === "tap") return ctx.phase("go", Math.max(2.4, ctx.say("thumb-olympics.go")));
    if (phase === "ready" && m === "count") return ctx.phase("show", SHOW);
    if (phase === "ready" || phase === "go" || phase === "show") return play(s, ctx);
    if (phase === "play") return settle(s, ctx);
    if (phase === "result" && (s.i === 3 || s.i === s.order.length - 1)) return ctx.phase("scores", 9);
    if (s.i < s.order.length - 1) { s.i++; return ready(s, ctx); }
    const titles: { pid: string; title: Msg }[] = [];
    const most = clamp(11 - ctx.players.length, 1, 4); // the podium screen has room for eleven lines
    const add = (pid: string | undefined, title: Msg) => { if (pid && titles.length < most && ctx.players.includes(pid) && !titles.some((t) => t.pid === pid)) titles.push({ pid, title }); };
    for (const k of ctx.shuffle(MINIS)) add(s.best[k], INFO[k].prize);
    const hasty = Object.entries(s.early).sort((a, b) => b[1] - a[1])[0];
    if (hasty && hasty[1] > 0) add(hasty[0], msg("Flying start"));
    ctx.finish(titles);
  },
  act(s, phase, pid, a, ctx) {
    const m = mini(s);
    if (phase !== "play") return "late";
    if (!a || typeof a !== "object" || a.m !== m) return msg("Unknown action");
    const r: Raw = s.raw[pid] ?? { done: false, n: m === "count" ? -1 : 0, t: 0, miss: 0, a: [] };
    const past = Math.max(ctx.now - s.at, 0); // nobody can have played longer than the phase lasts
    if (m === "count") {
      if (a.edit === true) { r.done = false; return; }
      const n = num(a.n);
      if (n === null) return msg("Enter a number first");
      r.n = clamp(Math.round(n), 0, 99); r.done = a.done === true;
      s.raw[pid] = r;
      return;
    }
    if (r.done) return;
    if (m === "tap" || m === "memo" || m === "odd") {
      const n = num(a.n);
      if (n === null) return msg("Unknown action");
      if (m === "tap") {
        r.n = Math.max(r.n, clamp(Math.floor(n), 0, Math.floor((TAP_RATE * Math.min(past, TAP_MS)) / 1000)));
        r.t = Math.max(r.t, clamp(num(a.t) ?? 0, 0, TAP_MS));
      } else {
        r.miss = Math.max(r.miss, clamp(Math.floor(num(a.miss) ?? 0), 0, 99));
        const most = m === "memo" ? MEMO_MAX : ODD_SIZES.length;
        // Watching and repeating a sequence takes time, and so does looking at a grid.
        let can = clamp(Math.floor(n), 0, most);
        while (can > 0 && past < (m === "memo" ? can * (can + 1) * 140 : can * 250)) can--;
        r.n = Math.max(r.n, can);
        if (m === "odd") r.t = Math.max(r.t, clamp(num(a.t) ?? past, r.n * 250, Math.max(past, r.n * 250)));
        if (r.n >= most) r.done = true;
      }
      if (a.done === true) r.done = true;
      s.raw[pid] = r;
      return;
    }
    // Numbered attempts, so a repeated message changes nothing.
    const i = num(a.i), v = num(a.v);
    if (i === null || v === null) return msg("Unknown action");
    if (m === "snow") {
      if (!Number.isInteger(i) || i < 0 || i > SNOW_COUNT || i <= (r.a[r.a.length - 1] ?? -1)) return;
      if (past + 100 < i * SNOW_MS) return;
      if (i === SNOW_COUNT) r.done = true;
      else {
        if (v !== s.seq[i] % 9 || past < (r.last ?? -200) + 180) return;
        r.a.push(i); r.last = past;
        if (s.seq[i] >= 9) r.miss++; else r.n++;
      }
      s.raw[pid] = r;
      return;
    }
    if (i !== r.a.length) return;
    if (m === "color" || m === "math") {
      if (!Number.isInteger(v) || v < 0 || v >= 4 || past - (r.last ?? 0) < 140) return;
      if (v === solution(s.prompts![i])) { r.n++; r.t = past; } else r.miss++;
      r.a.push(v); r.last = past;
    } else if (m === "pairs") {
      const found = r.found ??= [], first = r.a[i - 1];
      if (!Number.isInteger(v) || v < 0 || v >= s.seq.length || found.includes(v) || (i % 2 && v === first)) return;
      if (past - (r.last ?? 0) < (i && !(i % 2) && !found.includes(first) ? 400 : 85) || i >= 500) return;
      if (i % 2) {
        if (s.seq[first] === s.seq[v]) { found.push(first, v); r.n++; r.t = past; }
        else r.miss++;
      }
      r.a.push(v); r.last = past; r.done = r.n === PAIR_COUNT;
      s.raw[pid] = r;
      return;
    } else if (m === "catch") {
      const limit = s.seq[i] + FALL_LIMIT;
      if (v < 300 || v > limit || past + 100 < (r.last ?? 0) + v) return msg("Too fast");
      // An automatic timeout advances the flight but is not an attempt.
      r.a.push(v === limit ? 0 : Math.round(v)); r.last = past;
    } else if (m === "green") {
      const early = v < GREEN_MIN; // may come at any moment, a real reaction only after the shortest wait
      if (!early && past < 1500 + i * 1500) return msg("Too fast");
      r.a.push(early || v > GREEN_MAX ? GREEN_MAX : Math.round(v));
    } else if (m === "five") {
      if (past + 400 < v) return msg("Too fast");
      r.a.push(Math.round(clamp(v, 0, FIVE_MAX)));
    } else r.a.push(Math.round(clamp(v, 0, 100) * 100) / 100);
    r.done = r.a.length >= TRIES[m];
    s.raw[pid] = r;
  },
  waiting(s, phase, ctx) { return phase === "play" ? ctx.players.filter((p) => !s.raw[p]?.done) : []; },
  tv(s, phase) {
    const m = mini(s), v = { mini: m, i: s.i, of: s.order.length };
    if (phase === "ready") return v;
    if (phase === "go") return { ...v, wide: true, input: true };
    if (phase === "show") return { ...v, wide: true, birds: s.birds };
    if (phase === "play") {
      // Only progress: how far everyone is, not how well.
      const p = Object.fromEntries(Object.entries(s.raw).map(([id, r]) => [id, {
        n: m === "count" ? 0 : m === "pairs" || m === "snow" ? r.n : r.a.length || r.n, done: r.done, t: m === "tap" ? r.t : 0, bad: m === "green" ? r.a.map((x) => x >= GREEN_MAX) : [],
      }]));
      return { ...v, wide: m !== "count", input: true, max: TRIES[m], p };
    }
    if (phase === "result") return {
      ...v, wide: true, rows: s.rows, news: s.news ?? [], ...(m === "count" ? { truth: reds(s) } : {}),
      ...(m === "half" ? { shapes: s.shapes, cuts: s.rows.filter((r) => r.tried).map((r) => ({ pid: r.pid, x: s.raw[r.pid]?.a ?? [] })) } : {}),
    };
    return {};
  },
  phone(s, phase, pid) {
    const m = mini(s), v = { mini: m, i: s.i, of: s.order.length };
    if (phase === "ready") return v;
    if (phase === "go" || phase === "show") return { ...v, input: true };
    if (phase === "play") {
      const mine = s.raw[pid] ?? null, base = { ...v, input: true, mine }, i = mine?.a.length ?? 0;
      if (m === "pairs") {
        // Only reveal cards this player has turned over, never the deck.
        const open = mine?.a.slice(i % 2 ? -1 : -2) ?? [];
        return { ...base, cards: s.seq.map((face, pos) => open.includes(pos) || mine?.found?.includes(pos) ? PICS[face] : null) };
      }
      if (m === "color" || m === "math") return { ...base, prompt: s.prompts![i] ?? null };
      if (m === "catch") return { ...base, flight: s.seq[i] ?? null };
      return { ...base, ...(m === "half" ? { shapes: s.shapes } : m === "memo" || m === "snow" ? { seq: s.seq } : m === "odd" ? { grids: s.grids } : {}) };
    }
    if (phase === "result") return { ...v, row: s.rows.find((r) => r.pid === pid) ?? null, total: s.rows.length, ...(m === "count" ? { truth: reds(s) } : {}) };
    return {};
  },
};
export default thumbOlympics;
