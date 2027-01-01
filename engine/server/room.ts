// One room = one TV + its phones. Owns players, timers, pausing, cues and scoring;
// games only see GameCtx. All of `RoomState` is JSON and survives restarts.
import { msg } from "../shared/msg.ts";
import { randomBytes, randomUUID } from "node:crypto";
import { COLORS, MAX_NAME, MAX_PLAYERS, AVATAR_COUNT, MAX_REACTION, REACTION_KINDS, REACTIONS } from "../shared/types.ts";
import type { Avatar, Command, Cue, GameId, GameResult, Pace, PauseReason, PublicPlayer, Reaction, RoomView, JoinInfo } from "../shared/types.ts";
import type { Msg } from "../shared/msg.ts";
import { content, ownLines } from "./content.ts";
import { cleanText, PACE } from "./kit.ts";
import type { GameCtx, GameDef } from "./kit.ts";
import { DEFS, GAMES, IDS } from "./games.ts";
import { reading, voiceTake } from "./voice.ts";
import { EVENT, momentAt } from "./event.ts";

export interface Player {
  id: string; token: string; name: string; avatar: Avatar; color: string;
  joinedAt: number; lastSeen: number; gone?: boolean;
  /** One-time key of the join request: a repeated request gets the same seat. */
  key?: string;
}
interface GameState {
  id: GameId; n: number; players: string[]; scores: Record<string, number>; s: any;
  phase: string; seq: number; endsAt: number | null; left: number | null; total: number;
  input: boolean; canExtend: boolean; extended: boolean; closing: boolean;
  /** Scores as of the previous "scores" phase, so the TV can animate the change. */
  prev: Record<string, number>; shown: Record<string, number>;
}
export interface RoomState {
  v: 1; code: string; createdAt: number; touchedAt: number;
  screen: RoomView["screen"]; players: Player[]; crown: string | null; pace: Pace;
  paused: PauseReason | null; game: GameState | null; games: number;
  stars: Record<string, number>; history: GameResult[]; used: Record<string, number[]>;
  wishes: Record<string, string[]>; cueSeq: number; momentDone: number; lang: string;
  /** Secret of the evening page: whoever has the link sees it, the room code is not enough. */
  page?: string;
  /** Opened by a test robot: kept out of the statistics. */
  robot?: true;
}
export interface Conn { send(s: string): void; close(): void; last?: string }

export const GRACE = 20_000; // a phone that vanished is still waited for this long
const TV_GRACE = 5_000;
const CLOSE_DELAY = 900; // after the last answer, so its tick is visible on the TV
const STARS = [5, 3, 2];

export class Room {
  st: RoomState;
  tvs = new Set<Conn>();
  phones = new Map<string, Conn>();
  cues: Cue[] = [];
  reactions: Reaction[] = [];
  tvGoneAt = 0;
  emptySince = 0;
  /** Says why no new game may start on this server right now. Set by the hall. */
  full?: () => Msg | undefined;
  dirty = true;
  savedAt = 0;
  unsaved = true;
  /** Moments not written down yet. They never enter the room's state: drawings are heavy. */
  kept: { game: GameId; at: number; body: string }[] = [];
  /** Finished games already written to the log. */
  logged = 0;
  private reactSeq = Date.now();
  private lastReact = new Map<string, number>();
  private seenActs: string[] = [];
  /** What the host said by itself lately. Not saved: after a restart it simply starts over. */
  private host = { said: 0, reads: "", lastOne: 0, storm: 0, key: "", wait: 0, hurried: false, taps: [] as { at: number; pid: string }[] };

  clock: () => number;
  random: () => number;

  constructor(st: RoomState, clock: () => number = Date.now, random: () => number = Math.random) {
    this.st = st;
    this.clock = clock;
    this.random = random;
    this.tvGoneAt = 1;
    st.page ??= randomBytes(16).toString("base64url");
    // A saved room can outlive its game: renamed or removed while nobody was looking. Back to the lobby, points kept.
    if (st.game && !DEFS[st.game.id]) { st.game = null; st.paused = null; st.screen = "lobby"; }
  }

  static create(code: string, now: number, lang: string = EVENT.langs[0]): RoomState {
    return {
      v: 1, code, createdAt: now, touchedAt: now, screen: "lobby", players: [], crown: null,
      pace: "normal", paused: null, game: null, games: 0, stars: {}, history: [], used: {}, wishes: {}, cueSeq: 0, momentDone: 0, lang,
    };
  }

  touch() { this.dirty = true; this.unsaved = true; this.st.touchedAt = this.clock(); }

  // ---------- people ----------
  active(): Player[] { return this.st.players.filter((p) => !p.gone); }
  player(id: string): Player | undefined { return this.st.players.find((p) => p.id === id); }
  byToken(token: string): Player | undefined { return this.st.players.find((p) => p.token === token && !p.gone); }
  online(id: string): boolean { return this.phones.has(id); }
  present(id: string): boolean {
    const p = this.player(id);
    return !!p && !p.gone && (this.phones.has(id) || this.clock() - p.lastSeen < GRACE);
  }
  /** The crowned player if around, otherwise whoever joined first and is here now. */
  hostId(): string | null {
    const st = this.st;
    if (st.crown && this.present(st.crown)) return st.crown;
    return this.active().find((p) => this.phones.has(p.id))?.id ?? this.active()[0]?.id ?? null;
  }

  joinInfo(): JoinInfo {
    return { code: this.st.code, lang: this.st.lang, playing: this.st.screen === "game", players: this.active().map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, online: this.online(p.id) })) };
  }

  join(nameRaw: unknown, char: unknown, key?: unknown): Player | { err: Msg } {
    const k = typeof key === "string" && key.length >= 12 && key.length <= 40 ? key : undefined;
    const same = k && this.active().find((p) => p.key === k);
    if (same) return same;
    const name = cleanText(nameRaw, MAX_NAME);
    if (!name) return { err: msg("Enter your name") };
    if (this.active().length >= MAX_PLAYERS) return { err: msg("The room is full") };
    if (this.active().some((p) => p.name.toLowerCase() === name.toLowerCase())) return { err: msg("That name is taken. If it's you, pick yourself from the list") };
    const now = this.clock();
    const used = new Set(this.active().map((p) => p.color));
    const p: Player = {
      id: randomUUID().slice(0, 8), token: randomBytes(18).toString("base64url"), name, avatar: { kind: "char", id: this.charId(char) },
      color: COLORS.find((c) => !used.has(c)) ?? COLORS[this.st.players.length % COLORS.length], joinedAt: now, lastSeen: now, ...(k ? { key: k } : {}),
    };
    this.st.players.push(p);
    this.st.crown ??= p.id;
    if (this.st.game) { this.st.game.players.push(p.id); this.st.game.scores[p.id] = 0; }
    this.cue("sfx", "join");
    this.touch();
    return p;
  }

  /** Someone lost their phone or cleared the browser: take over an offline seat. */
  reclaim(id: string): Player | { err: Msg } {
    const p = this.player(id);
    if (!p || p.gone) return { err: msg("No such player") };
    if (this.online(id)) return { err: msg("This player is in the game on another phone") };
    p.token = randomBytes(18).toString("base64url");
    p.lastSeen = this.clock();
    this.touch();
    return p;
  }

  charId(x: unknown): number { const n = Number(x); return Number.isInteger(n) && n >= 0 && n < AVATAR_COUNT ? n : Math.floor(this.random() * AVATAR_COUNT); }

  // ---------- connections ----------
  attachTv(c: Conn) {
    this.tvs.add(c);
    this.tvGoneAt = 0;
    if (this.st.paused === "tv") this.resume();
    this.touch();
  }
  detachTv(c: Conn) { if (this.tvs.delete(c) && !this.tvs.size) { this.tvGoneAt = this.clock(); this.dirty = true; } }
  attachPhone(id: string, c: Conn) {
    const old = this.phones.get(id);
    if (old && old !== c) { old.send(JSON.stringify({ t: "gone", why: "replaced" })); old.close(); }
    this.phones.set(id, c);
    const p = this.player(id)!;
    p.lastSeen = this.clock();
    this.emptySince = 0;
    if (this.st.paused === "empty") this.resume();
    this.touch();
  }
  detachPhone(id: string, c: Conn) {
    if (this.phones.get(id) !== c) return;
    this.phones.delete(id);
    const p = this.player(id);
    if (p) p.lastSeen = this.clock();
    this.touch();
  }

  // ---------- cues ----------
  cue(kind: Cue["kind"], name: string) {
    this.cues.push({ id: ++this.st.cueSeq, at: this.clock(), kind, name });
    if (this.cues.length > 12) this.cues.shift();
    this.dirty = true;
  }
  say(line: string): number {
    const take = voiceTake(this.st.lang, line, this.random);
    if (!take) return 0;
    this.cue("say", take.name);
    this.host.said = this.clock() + take.dur * 1000; this.host.reads = "";
    return take.dur;
  }
  private read(g: GameState, text: string) {
    const clip = reading(this.st.lang, g.id, text), h = this.host, key = `${g.n}.${g.seq}`, now = this.clock();
    if (!clip) return;
    // The TV stops reading when the phase changes, so an unfinished question doesn't hold back its answer.
    const from = h.reads && h.reads !== key ? now : Math.max(now, h.said);
    this.cue("read", clip.name);
    h.said = from + clip.dur * 1000 + 250; h.reads = key;
    const until = h.said + 1500;
    if (!g.input && g.endsAt !== null && g.endsAt < until) { g.total += until - g.endsAt; g.endsAt = until; }
  }
  react(pid: string, r: number, k = 0, s = 1) {
    const now = this.clock();
    if (!(Number.isInteger(r) && r >= 0 && r < REACTIONS.length) || now - (this.lastReact.get(pid) ?? 0) < 120) return;
    this.lastReact.set(pid, now);
    this.reactions.push({ id: ++this.reactSeq, pid, r, k: Number.isInteger(k) && k >= 0 && k < REACTION_KINDS ? k : 0, s: Math.round(Math.min(Math.max(s || 1, 1), MAX_REACTION) * 10) / 10 });
    if (this.reactions.length > 24) this.reactions.shift();
    // A storm: many taps from several people within a few seconds.
    const h = this.host;
    h.taps = [...h.taps.filter((t) => now - t.at < 4000), { at: now, pid }].slice(-60);
    if (h.taps.length >= 16 && new Set(h.taps.map((t) => t.pid)).size >= 3 && now - h.storm > 75_000) { h.storm = now; this.cue("sfx", "storm"); if (now > h.said) this.say("hub.storm"); }
    this.dirty = true;
  }

  // ---------- pause ----------
  pause(why: PauseReason) {
    const g = this.st.game;
    if (this.st.paused || (why !== "moment" && (this.st.screen !== "game" || !g))) return;
    this.st.paused = why;
    if (g && g.endsAt !== null) { g.left = Math.max(g.endsAt - this.clock(), 0); g.endsAt = null; }
    this.touch();
  }
  resume() {
    const g = this.st.game;
    this.st.paused = null;
    // Never resume into the last blink of a phase: people need a moment to look up.
    if (g && g.left !== null) { g.endsAt = this.clock() + Math.max(g.left, g.input ? 6000 : 2000); g.left = null; }
    this.touch();
  }

  // ---------- commands ----------
  /** `pid` is null when the command comes from the TV itself. */
  command(pid: string | null, c: Command): Msg | void {
    const st = this.st;
    const boss = pid === null || pid === this.hostId();
    const g = st.game;
    this.touch();
    switch (c?.c) {
      case "wish": {
        if (!pid || !IDS.includes(c.game)) return;
        const had = st.wishes[c.game]?.includes(pid);
        for (const k of Object.keys(st.wishes)) st.wishes[k] = st.wishes[k].filter((x) => x !== pid);
        if (!had) (st.wishes[c.game] ??= []).push(pid);
        return;
      }
      case "profile": {
        const p = pid && this.player(pid);
        if (!p) return;
        if (c.name !== undefined) {
          const name = cleanText(c.name, MAX_NAME);
          if (!name) return msg("Enter your name");
          if (this.active().some((q) => q.id !== p.id && q.name.toLowerCase() === name.toLowerCase())) return msg("That name is taken");
          p.name = name;
        }
        if (c.char !== undefined) p.avatar = { kind: "char", id: this.charId(c.char) };
        return;
      }
      case "leave": if (pid) this.remove(pid, "left"); return;
      case "more": {
        if (!g || !g.canExtend || g.extended || g.endsAt === null || g.closing) return msg("Time was already added");
        g.endsAt += 30_000; g.total += 30_000; g.extended = true;
        this.cue("sfx", "more");
        return;
      }
    }
    if (!boss) return msg("Only the host can do that");
    switch (c?.c) {
      case "start": return this.startGame(c.game);
      case "again": if (st.history.length && DEFS[st.history[st.history.length - 1].game]) return this.startGame(st.history[st.history.length - 1].game); return;
      case "skip": if (st.screen === "game" && g && (!c.key || c.key === `${g.n}.${g.seq}`)) { if (st.paused === "host") this.resume(); if (!st.paused) this.advance(); } return;
      case "pause": this.pause("host"); return;
      case "resume": if (st.paused === "tv" && !this.tvs.size) return msg("Turn the screen on first"); if (st.paused) this.resume(); return;
      case "quit": st.game = null; st.paused = null; st.screen = "lobby"; return;
      case "lobby": if (st.screen !== "game") { if (st.screen !== "lobby") this.say("hub.next"); st.screen = "lobby"; } return;
      case "finale": if (st.screen !== "game" && st.history.length) { st.screen = "finale"; this.cue("sfx", "fanfare"); this.say("hub.finale"); } return;
      case "lang": if (st.screen !== "game" && EVENT.langs.includes(c.lang)) st.lang = c.lang; return;
      case "pace": if (c.pace in PACE) st.pace = c.pace; return;
      case "kick": if (c.pid !== pid) this.remove(c.pid, "kicked"); return;
      case "crown": if (this.player(c.pid)) st.crown = c.pid; return;
      case "photo": if (st.screen === "finale") this.cue("sfx", "photo"); return;
      case "moment": if (EVENT.moment) this.cue("sfx", "moment"); return;
      default: return msg("Unknown command");
    }
  }

  /** The room is being deleted: everybody out. */
  shut() { for (const c of [...this.tvs, ...this.phones.values()]) { c.send(JSON.stringify({ t: "gone", why: "noroom" })); c.close(); } this.tvs.clear(); this.phones.clear(); }

  remove(pid: string, why: "left" | "kicked") {
    const p = this.player(pid);
    if (!p) return;
    p.gone = true;
    p.lastSeen = 0;
    for (const k of Object.keys(this.st.wishes)) this.st.wishes[k] = this.st.wishes[k].filter((x) => x !== pid);
    const c = this.phones.get(pid);
    this.phones.delete(pid);
    c?.send(JSON.stringify({ t: "gone", why }));
    c?.close();
  }

  // ---------- games ----------
  startGame(id: GameId): Msg | void {
    const def = DEFS[id];
    if (!def) return msg("No such game");
    if (this.st.screen === "game") return msg("A game is already on");
    const full = this.full?.();
    if (full) return full;
    const ids = this.active().filter((p) => this.present(p.id)).map((p) => p.id);
    if (ids.length < GAMES[id].min) return msg("This game needs at least {n} {n|player|players}", { n: GAMES[id].min });
    this.st.games++;
    const g: GameState = {
      id, n: this.st.games, players: ids, scores: Object.fromEntries(ids.map((p) => [p, 0])), s: null,
      phase: "", seq: 0, endsAt: null, left: null, total: 0, input: false, canExtend: false, extended: false, closing: false, prev: {}, shown: {},
    };
    this.st.game = g;
    this.st.screen = "game";
    this.st.paused = null;
    this.st.wishes = {};
    // The intro (key art, rules, host voice) is the same for every game, so the engine runs it.
    this.cue("sfx", `wipe.${id}`);
    this.ctx(g).phase("intro", Math.max(11, this.say(`${id}.intro`) + 2));
  }

  private ctx(g: GameState): GameCtx {
    const room = this;
    const rnd = this.random;
    const shuffle = <T>(xs: readonly T[]): T[] => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return {
      get players() { return g.players.filter((p) => !room.player(p)?.gone); },
      get now() { return room.clock(); },
      scores: g.scores, content: content(g.id, room.st.lang), lang: room.st.lang,
      name: (p) => room.player(p)?.name ?? "?",
      present: (p) => room.present(p),
      rnd, int: (n) => Math.floor(rnd() * n), shuffle, pickOne: (xs) => xs[Math.floor(rnd() * xs.length)],
      fresh(pool, list, n) {
        const size = list.length, mine = ownLines(list), used = (room.st.used[`${room.st.lang}:${pool}`] ??= []);
        let free = [...Array(size).keys()].filter((i) => !used.includes(i));
        if (free.length < n) { used.splice(0, Math.max(used.length - Math.floor(size / 3), 0)); free = [...Array(size).keys()].filter((i) => !used.includes(i)); }
        const got = [...shuffle(free.filter((i) => i < mine)), ...shuffle(free.filter((i) => i >= mine))].slice(0, n);
        used.push(...got);
        return got;
      },
      phase(name, seconds, o = {}) {
        const ms = Math.round(seconds * 1000 * (o.input ? PACE[room.st.pace] : 1));
        g.phase = name; g.seq++; g.total = ms; g.endsAt = seconds > 0 ? room.clock() + ms : null; g.left = null;
        g.input = !!o.input; g.canExtend = !!o.canExtend; g.extended = false; g.closing = false;
        if (name === "scores") { g.prev = g.shown; g.shown = { ...g.scores }; }
        if (room.st.paused && g.endsAt !== null) { g.left = ms; g.endsAt = null; }
        room.touch();
      },
      say: (l) => room.say(l), line: (l) => voiceTake(room.st.lang, l, rnd)?.name ?? null,
      read: (t) => room.read(g, t),
      sfx: (n) => room.cue("sfx", n),
      keep(x) { if (room.kept.length < 100) room.kept.push({ game: g.id, at: room.clock(), body: JSON.stringify(x) }); },
      award(p, pts) { g.scores[p] = (g.scores[p] ?? 0) + Math.round(pts); },
      finish: (titles) => room.finish(g, titles ?? []),
    };
  }

  private def(g: GameState): GameDef { return DEFS[g.id]; }

  act(pid: string, key: string, a: any): Msg | void {
    const g = this.st.game;
    if (!g || this.st.screen !== "game") return "late";
    if (key !== `${g.n}.${g.seq}`) return "late";
    if (this.st.paused) return msg("The game is paused");
    if (g.phase === "intro") return "late";
    if (!g.players.includes(pid)) return "late";
    const err = this.def(g).act(g.s, g.phase, pid, a, this.ctx(g));
    this.touch();
    return err;
  }
  /** Retries after a reconnect must not apply twice. */
  seen(id: string): boolean {
    if (this.seenActs.includes(id)) return true;
    this.seenActs.push(id);
    if (this.seenActs.length > 400) this.seenActs.splice(0, 200);
    return false;
  }

  waiting(): string[] {
    const g = this.st.game;
    return g && g.s && g.input ? this.def(g).waiting(g.s, g.phase, this.ctx(g)) : [];
  }

  private advance() {
    const g = this.st.game;
    if (!g) return;
    const seq = g.seq, cues = this.st.cueSeq;
    try {
      if (g.phase === "intro") g.s = this.def(g).start(this.ctx(g));
      else this.def(g).next(g.s, g.phase, this.ctx(g));
    } catch (e) {
      console.error("game failed", g.id, g.phase, e);
      this.finish(g, []);
    }
    // A game that forgets to move on must not freeze the evening.
    if (this.st.game === g && this.st.screen === "game" && g.seq === seq) { console.error("game stuck", g.id, g.phase); this.finish(g, []); }
    if (this.st.game === g && g.phase === "scores" && !this.cues.some((c) => c.id > cues && c.kind === "say")) this.standings(g);
    this.touch();
  }

  /** The host comments on the table, unless the game has just said something itself. */
  private standings(g: GameState) {
    const ids = g.players.filter((p) => !this.player(p)?.gone), by = (m: Record<string, number>) => [...ids].sort((a, b) => (m[b] ?? 0) - (m[a] ?? 0));
    const now = by(g.scores), was = by(g.prev), a = g.scores[now[0]] ?? 0, b = g.scores[now[1]] ?? 0, started = (g.prev[was[0]] ?? 0) > 0, r = this.random();
    if (ids.length < 2 || !a) return;
    if (started && now[0] !== was[0] && a > b && (g.prev[now[0]] ?? 0) < (g.prev[was[0]] ?? 0)) this.say("hub.lead");
    else if (started && a - b <= a * 0.06 && r < 0.6) this.say("hub.close");
    else if (started && ids.length > 2 && a > b * 1.6 && r < 0.5) this.say("hub.away");
    else if (r < 0.6) this.say("hub.scores");
  }

  /** Long input phases: hurry people up, tease the last one. Never over another line, never in short mini-games. */
  private nudge(g: GameState, now: number, waiting: string[]) {
    const h = this.host, key = `${g.n}.${g.seq}`, left = (g.endsAt ?? 0) - now;
    if (h.key !== key) { h.key = key; h.wait = waiting.length; h.hurried = false; }
    const was = h.wait; h.wait = waiting.length;
    if (GAMES[g.id].quiet || g.total < 30_000 || g.endsAt === null || now < h.said + 1500) return;
    if (was > 1 && waiting.length === 1 && g.players.length > 2 && left > 14_000 && now - h.lastOne > 100_000) { h.lastOne = now; if (this.random() < 0.7) this.say("hub.lastone"); }
    else if (!h.hurried && left <= 10_300 && left > 9_000 && waiting.length) { h.hurried = true; if (this.random() < 0.5) this.say("hub.hurry"); }
  }

  /** Its game keeps throwing: end that game, keep the people and the stars. */
  rescue() { const g = this.st.game; if (g) this.finish(g, []); }

  private finish(g: GameState, titles: { pid: string; title: Msg }[]) {
    const ids = g.players.filter((p) => !this.player(p)?.gone);
    const sorted = [...ids].sort((a, b) => (g.scores[b] ?? 0) - (g.scores[a] ?? 0));
    const places = sorted.map((pid) => {
      const score = g.scores[pid] ?? 0;
      const place = sorted.findIndex((q) => (g.scores[q] ?? 0) === score) + 1;
      return { pid, score, place, stars: score > 0 ? STARS[place - 1] ?? 1 : 1 };
    });
    for (const p of places) this.st.stars[p.pid] = (this.st.stars[p.pid] ?? 0) + p.stars;
    this.st.history.push({ game: g.id, at: this.clock(), scores: g.scores, places, awards: titles.filter((t) => ids.includes(t.pid)).map((t) => ({ ...t, game: g.id })) });
    this.st.game = null;
    this.st.paused = null;
    this.st.screen = "podium";
    this.cue("sfx", "fanfare");
    this.say("hub.podium");
    this.touch();
  }

  // ---------- time ----------
  tick() {
    const now = this.clock();
    const g = this.st.game;
    // The moment interrupts everything: the TV shows it, the game waits.
    if (EVENT.moment) {
      const m = momentAt(now), { before, after } = EVENT.moment;
      if (now > m - (before + 5) * 1000 && now < m + after * 1000 && this.st.momentDone !== m) { this.st.momentDone = m; if (g) { this.st.paused = null; this.pause("moment"); } }
      if (this.st.paused === "moment" && now > m + after * 1000) this.resume();
    }
    if (this.st.screen !== "game" || !g) return;
    if (!this.st.paused) {
      if (!this.tvs.size && now - this.tvGoneAt > TV_GRACE) return this.pause("tv");
      if (!this.phones.size) { this.emptySince ||= now; if (now - this.emptySince > GRACE) return this.pause("empty"); } else this.emptySince = 0;
      if (g.input && !g.closing && g.players.some((p) => this.present(p))) {
        const w = this.waiting().filter((p) => this.present(p));
        this.nudge(g, now, w);
        if (!w.length) { g.closing = true; g.endsAt = Math.min(g.endsAt ?? Infinity, now + CLOSE_DELAY); this.touch(); }
      } else if (g.closing && this.waiting().some((p) => this.present(p))) {
        g.closing = false; // someone took their answer back
        g.endsAt = now + 15_000; this.touch();
      }
      if (g.endsAt !== null && now >= g.endsAt) this.advance();
    }
  }

  // ---------- views ----------
  view(pid: string | null): RoomView {
    const { game, ...v } = this.shared();
    return { ...v, game: game && { ...game, v: this.own(pid) }, ...(pid ? { you: pid } : { cues: this.cues, reactions: this.reactions }) };
  }
  /** What one screen sees of the game. */
  private own(pid: string | null): unknown {
    const g = this.st.game; if (!g?.s) return null;
    return pid ? this.def(g).phone(g.s, g.phase, pid, this.ctx(g)) : this.def(g).tv(g.s, g.phase, this.ctx(g));
  }
  /** What every screen in the room sees alike. */
  private shared(): RoomView {
    const st = this.st, g = st.game;
    const players: PublicPlayer[] = st.players.filter((p) => !p.gone || g?.players.includes(p.id) || st.stars[p.id]).map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, color: p.color, online: this.online(p.id) }));
    const v: RoomView = {
      now: this.clock(), code: st.code, screen: st.screen, players, hostId: this.hostId(), pace: st.pace, paused: st.paused, stars: st.stars,
      history: st.history, wishes: st.wishes, tvOnline: this.tvs.size > 0, ...(st.history.length ? { page: st.page } : {}), momentAt: momentAt(this.clock()), lang: st.lang, game: null,
    };
    // The lobby only shows people who are still in.
    if (!g) v.players = players.filter((p) => !this.player(p.id)?.gone || (st.screen !== "lobby" && st.stars[p.id]));
    if (g) {
      const ctx = this.ctx(g), def = this.def(g);
      v.game = {
        id: g.id, key: `${g.n}.${g.seq}`, phase: g.phase, timer: { endsAt: g.endsAt, left: g.left, total: g.total }, scores: g.scores, prev: g.prev, players: ctx.players,
        waiting: g.s && g.input ? def.waiting(g.s, g.phase, ctx) : [], canExtend: g.canExtend && !g.extended && !g.closing,
        v: null,
      };
    }
    return v;
  }

  /** The shared part is turned into text once per change, not once per phone: that is most of the work in a full house. */
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    if (!this.tvs.size && !this.phones.size) return;
    const { now, game, ...rest } = this.shared(), cut = (x: object) => JSON.stringify(x).slice(0, -1);
    const room = cut(rest).slice(1), head = game && cut({ ...game, v: undefined });
    const text = (pid: string | null) => `${room},"game":${head ? `${head},"v":${JSON.stringify(this.own(pid) ?? null)}}` : "null"},${pid ? `"you":${JSON.stringify(pid)}` : `"cues":${JSON.stringify(this.cues)},"reactions":${JSON.stringify(this.reactions)}`}}`;
    const send = (c: Conn, body: string) => { if (c.last === body) return; c.last = body; c.send(`{"t":"state","s":{"now":${now},${body}}`); };
    if (this.tvs.size) { const t = text(null); for (const c of this.tvs) send(c, t); }
    for (const [pid, c] of this.phones) send(c, text(pid));
  }
}
