// Broken telephone: phrase, drawing, guess, drawing, guess. Every album visits a different person at every step,
// then the TV leafs through the albums and everybody picks the funniest page.
import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";
import { randomBytes } from "node:crypto";
import type { GameCtx, GameDef, TextInput } from "../../engine/server/kit.ts";
import { textAct } from "../../engine/server/kit.ts";
import { blank, cleanStrokes, tidy } from "../bad-art/game.ts";
import type { Stroke } from "../bad-art/game.ts";
import type { Content } from "./content.ts";

/** `pid` is null when the TV had to fill in for somebody. */
type Page = { kind: "text"; pid: string | null; text: string } | { kind: "pic"; pid: string | null; id: string; s: Stroke[]; lost: boolean };
interface Sheet { id: string; s: Stroke[]; done: boolean }
interface S {
  round: number; rounds: number; steps: number; t: number; seats: string[]; albums: Page[][];
  box: Record<string, TextInput>; ideas: Record<string, number>; pads: Record<string, Sheet>;
  queue: number[]; i: number; halfway: boolean; votes: Record<string, number>; stat: Record<"pic" | "text" | "all", Record<string, number>>;
}
type Ctx = GameCtx<Content>;
const MAX_TEXT = 60, TEXT_S = 3.6, PIC_S = 6.5;
const drawing = (s: S) => s.t % 2 === 1;
/** The album that lies in front of a person at this step. */
const albumOf = (s: S, pid: string) => { const i = s.seats.indexOf(pid), n = s.seats.length; return i < 0 ? undefined : s.albums[(((i - s.t) % n) + n) % n]; };
/** Albums shown in one round: with 24 people the rest would take a quarter of an hour. */
const MOST = 12;
const lastPage = (a: Page[]) => a[a.length - 1];
const album = (s: S) => s.albums[s.queue[s.i]];
const signed = (a: Page[]) => a.filter((p) => p.pid && !(p.kind === "pic" && p.lost)).length;
const eligible = (s: S, pid: string) => album(s).some((p) => p.pid && p.pid !== pid && !(p.kind === "pic" && p.lost));
const add = (m: Record<string, number>, k: string) => { m[k] = (m[k] ?? 0) + 1; };
export const pageSeconds = (p: { kind: string; lost?: boolean }) => (p.kind === "pic" && !p.lost ? PIC_S : TEXT_S);

function deal(s: S, ctx: Ctx) {
  s.seats = ctx.shuffle(ctx.players); s.albums = s.seats.map(() => []); s.t = 0; s.queue = []; s.i = -1; s.halfway = false;
  step(s, ctx);
}
function step(s: S, ctx: Ctx) {
  s.box = {}; s.ideas = {}; s.pads = {};
  if (drawing(s)) for (const p of s.seats) s.pads[p] = { id: randomBytes(12).toString("hex"), s: [], done: false };
  ctx.phase(s.t === 0 ? "write" : drawing(s) ? "draw" : "tell", s.t === 0 ? 55 : drawing(s) ? 90 : 50, { input: true, canExtend: true });
  ctx.say(s.t === 0 ? "broken-telephone.write" : drawing(s) ? "broken-telephone.draw" : "broken-telephone.tell");
}
function collect(s: S, ctx: Ctx) {
  for (const pid of s.seats) {
    const a = albumOf(s, pid)!;
    if (drawing(s)) { const d = s.pads[pid]; a.push({ kind: "pic", pid, id: d.id, s: d.s, lost: blank(d.s) }); continue; }
    const text = tidy(s.box[pid]?.text ?? "");
    a.push(text ? { kind: "text", pid, text } : { kind: "text", pid: null, text: ctx.content.ideas[ctx.fresh("broken-telephone", ctx.content.ideas, 1)[0]] });
  }
  s.pads = {};
}
function open(s: S, ctx: Ctx) {
  const old = album(s);
  if (old) for (const p of old) if (p.kind === "pic") p.s = []; // everybody has seen it, no need to save it every second
  if (!s.halfway && s.queue.length > 5 && s.i + 1 === Math.ceil(s.queue.length / 2)) { s.halfway = true; return ctx.phase("scores", 9); }
  s.i++; s.votes = {};
  if (s.i >= s.queue.length) return ctx.phase("scores", 9);
  ctx.phase("album", album(s).reduce((n, p) => n + pageSeconds(p), 1.6));
  ctx.sfx("whoosh"); if (s.i % 2 === 0) ctx.say("broken-telephone.album");
}
function count(s: S, ctx: Ctx) {
  for (const i of Object.values(s.votes)) {
    const p = album(s)[i]; if (!p?.pid) continue;
    ctx.award(p.pid, 400); add(s.stat.all, p.pid); add(s.stat[p.kind], p.pid);
  }
  const fans = album(s).map((_, i) => Object.values(s.votes).filter((v) => v === i).length);
  ctx.keep({ k: "album", pages: album(s).map((p) => (p.kind === "text" ? { t: p.text, pid: p.pid } : { s: p.s, pid: p.pid })), best: fans.indexOf(Math.max(...fans)) });
  ctx.phase("laurels", 7);
}
function finish(s: S, ctx: Ctx) {
  const titles: { pid: string; title: Msg }[] = [];
  const best = (m: Record<string, number>, title: Msg) => {
    const top = Math.max(0, ...ctx.players.map((p) => m[p] ?? 0)), pid = top && ctx.players.find((p) => m[p] === top && !titles.some((t) => t.pid === p));
    if (pid) titles.push({ pid, title });
  };
  best(s.stat.all, msg("Worst noise on the line")); best(s.stat.pic, msg("Draws like a dictionary")); best(s.stat.text, msg("Master of retelling"));
  ctx.finish(titles);
}

const brokenTelephone: GameDef<S, Content> = {
  start(ctx) {
    const n = ctx.players.length;
    const s: S = { round: 1, rounds: n > 4 ? 1 : 2, steps: n > 4 ? 5 : 3, t: 0, seats: [], albums: [], box: {}, ideas: {}, pads: {}, queue: [], i: -1, halfway: false, votes: {}, stat: { pic: {}, text: {}, all: {} } };
    deal(s, ctx);
    return s;
  },
  next(s, phase, ctx) {
    if (phase === "write" || phase === "draw" || phase === "tell") {
      collect(s, ctx);
      if (++s.t < s.steps) return step(s, ctx);
      s.queue = ctx.shuffle(s.albums.map((_, i) => i).filter((i) => signed(s.albums[i]) > 1)).slice(0, MOST); // everybody has a page in several of them
      return s.queue.length ? open(s, ctx) : finish(s, ctx);
    }
    if (phase === "album") { ctx.phase("vote", 20, { input: true }); if (s.i % 3 === 0) ctx.say("broken-telephone.vote"); return; }
    if (phase === "vote") return count(s, ctx);
    if (phase === "laurels") return open(s, ctx);
    if (s.i + 1 < s.queue.length) return open(s, ctx);
    if (s.round < s.rounds) { s.round++; return deal(s, ctx); }
    finish(s, ctx);
  },
  act(s, phase, pid, a, ctx) {
    if (phase === "draw") {
      const d = s.pads[pid];
      if (!d) return "late";
      if (a?.k === "edit") { d.done = false; return; }
      if (a?.k !== "draft" && a?.k !== "send") return msg("Unknown action");
      if (a.k === "draft" && d.done) return;
      const strokes = cleanStrokes(a.s);
      if (!strokes) return msg("The drawing didn't arrive, try again");
      if (a.k === "send" && blank(strokes)) return msg("Draw at least something first");
      d.s = strokes; d.done = a.k === "send"; return;
    }
    if (phase === "write" || phase === "tell") {
      if (!s.seats.includes(pid)) return "late";
      if (a?.k === "idea" && phase === "write") {
        if ((s.ideas[pid] ?? 0) >= 12) return msg("Out of ideas, make one up");
        s.box[pid] = { text: ctx.content.ideas[ctx.fresh("broken-telephone", ctx.content.ideas, 1)[0]], done: false }; s.ideas[pid] = (s.ideas[pid] ?? 0) + 1; return;
      }
      return textAct(s.box, pid, a, MAX_TEXT);
    }
    if (phase === "vote") {
      const p = Number.isInteger(a?.v) ? album(s)[a.v] : undefined;
      if (!ctx.players.includes(pid) || !p?.pid || (p.kind === "pic" && p.lost)) return msg("That choice makes no sense");
      if (p.pid === pid) return msg("That page is yours, pick another");
      s.votes[pid] = a.v; return;
    }
    return "late";
  },
  waiting(s, phase, ctx) {
    if (phase === "draw") return ctx.players.filter((p) => s.pads[p] && !s.pads[p].done);
    if (phase === "write" || phase === "tell") return ctx.players.filter((p) => s.seats.includes(p) && !s.box[p]?.done);
    if (phase === "vote") return ctx.players.filter((p) => s.votes[p] === undefined && eligible(s, p));
    return [];
  },
  tv(s, phase) {
    if (phase === "scores") return {};
    if (phase === "write" || phase === "draw" || phase === "tell") return { t: s.t, steps: s.steps, round: s.round, rounds: s.rounds };
    const pages = album(s).map((p) => (p.kind === "text" ? { kind: p.kind, pid: p.pid, text: p.text } : { kind: p.kind, pid: p.pid, pic: p.id, lost: p.lost }));
    const v = { wide: true, pages, n: s.i + 1, of: s.queue.length };
    if (phase === "album") return { ...v, secs: album(s).map(pageSeconds) };
    if (phase === "vote") return v;
    return { ...v, fans: album(s).map((_, i) => Object.keys(s.votes).filter((p) => s.votes[p] === i)) };
  },
  phone(s, phase, pid) {
    if (phase === "write" || phase === "draw" || phase === "tell") {
      const a = albumOf(s, pid);
      if (!a) return { kind: "late" };
      const prev = lastPage(a);
      if (phase === "draw") { const d = s.pads[pid]; return { kind: "draw", task: prev.kind === "text" ? prev.text : "", done: d.done, pic: d.id, has: d.s.length > 0 }; }
      const b = s.box[pid], v = { draft: b?.text ?? "", done: !!b?.done };
      return phase === "write" ? { ...v, kind: "write", ideas: s.ideas[pid] ?? 0 } : { ...v, kind: "tell", pic: prev.kind === "pic" && !prev.lost ? prev.id : null };
    }
    if (phase === "vote") return { kind: "vote", picked: s.votes[pid] ?? null, pages: album(s).map((p, i) => ({ i, own: p.pid === pid, off: !p.pid || (p.kind === "pic" && p.lost), text: p.kind === "text" ? p.text : null, pic: p.kind === "pic" ? p.id : null })) };
    if (phase === "laurels") { const mine = album(s).map((p, i) => (p.pid === pid ? Object.values(s.votes).filter((v) => v === i).length : 0)).reduce((a, b) => a + b, 0); return { kind: "laurels", fans: mine, gain: mine * 400 }; }
    return {};
  },
  blob(s, id) {
    for (const d of Object.values(s.pads)) if (d.id === id && d.s.length) return d.s;
    for (const a of s.albums) for (const p of a) if (p.kind === "pic" && p.id === id && p.s.length) return p.s;
  },
};
export default brokenTelephone;
