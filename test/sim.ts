// Plays a game against the real engine with a fake clock and seeded randomness.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Room, type Player } from "../engine/server/room.ts";
import type { GameId, RoomView } from "../engine/shared/types.ts";

export function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Takes a seat, which these tests never expect to fail. */
export function seat(r: Room, name: string, char: unknown = 1, key?: string): Player { const p = r.join(name, char, key); assert(!("err" in p), JSON.stringify(p)); return p; }
/** A game's texts as the package ships them. */
export const texts = <T,>(game: GameId, lang: string): T => JSON.parse(readFileSync(new URL(`../games/${game}/content/${lang}.json`, import.meta.url), "utf8"));
export interface SimOpts {
  game: GameId; n?: number; seed?: number; lang?: string;
  /** One phone's move: return an action, or null to stay silent. Called repeatedly while the phone is waited for. */
  bot: (v: any, me: string, room: RoomView, rnd: () => number) => unknown | null;
  /** Chance that a phone drops / comes back at each step, and that it sends garbage. */
  chaos?: number;
  onStep?: (r: Room) => void;
}
const GARBAGE = [null, 1, "x", [], {}, { k: "send" }, { k: "send", text: { a: 1 } }, { v: "nobody" }, { v: -1 }, { v: 1e9 }, { k: "draw", s: "no" }, { d: 99, k: "send", text: "x" }, { k: "draft", text: "ч".repeat(9999) }];
const conn = () => ({ send() {}, close() {} });
/** Runs to the podium and returns the room. Throws if the game stalls, crashes or leaks non-JSON state. */
export function simulate(o: SimOpts): Room {
  let now = Date.UTC(2026, 11, 20, 12); // far from midnight, which pauses games
  const rnd = rng(o.seed ?? 1);
  let r = new Room(Room.create("1234", now, o.lang ?? "ru"), () => now, rnd);
  r.attachTv(conn());
  const ids: string[] = [];
  for (let i = 0; i < (o.n ?? 7); i++) { const p = seat(r, "Игрок " + (i + 1), i); r.attachPhone(p.id, conn()); ids.push(p.id); }
  assert.equal(r.command(null, { c: "start", game: o.game }), undefined);
  const crash = console.error; const errs: unknown[] = []; console.error = (...a) => errs.push(a);
  try {
    for (let step = 0; r.st.screen === "game"; step++) {
      assert(step < 20_000, `stalled in ${r.st.game?.phase}`);
      now += 500;
      r.tick();
      const g = r.st.game;
      if (!g) break;
      for (const id of ids) {
        if (o.chaos && rnd() < o.chaos) { if (r.online(id)) { const c = r.phones.get(id)!; r.detachPhone(id, c); } else r.attachPhone(id, conn()); }
        if (!r.online(id)) continue;
        const v = r.view(id);
        if (!v.game) break;
        JSON.stringify(v);
        if (o.chaos && rnd() < o.chaos) r.act(id, v.game.key, GARBAGE[Math.floor(rnd() * GARBAGE.length)]);
        if (v.game.waiting.includes(id) && v.game.v && rnd() < 0.5) { const a = o.bot(v.game.v, id, v, rnd); if (a) r.act(id, v.game.key, a); }
      }
      r.view(null);
      if (step === 60) { const p = r.join("Опоздавший", 3); if (!("err" in p)) { r.attachPhone(p.id, conn()); ids.push(p.id); } }
      if (step % 40 === 39) { // a server restart in the middle of everything
        const st = JSON.parse(JSON.stringify(r.st)); assert.deepEqual(st, r.st, "state must be plain JSON");
        const on = [...r.phones.keys()]; r = new Room(st, () => now, rnd); r.attachTv(conn()); for (const id of on) r.attachPhone(id, conn());
      }
      o.onStep?.(r);
    }
  } finally { console.error = crash; }
  assert.deepEqual(errs, []);
  assert.equal(r.st.screen, "podium");
  for (const p of r.st.history[0].places) assert(Number.isFinite(p.score), "scores must be numbers");
  return r;
}
