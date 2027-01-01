import test from "node:test";
import assert from "node:assert/strict";
import { rng, simulate, seat, texts } from "./sim.ts";
import type { Content } from "../games/twelve-strikes/content.ts";
import { BOTS } from "./bots.ts";
import { Room } from "../engine/server/room.ts";

const bot = BOTS["twelve-strikes"];
const conn = () => ({ send() {}, close() {} });
/** A live room with a hand-driven clock, already at the first question. */
function room(n: number, seed = 1) {
  let now = Date.UTC(2026, 11, 20, 12);
  const r = new Room(Room.create("1234", now, "ru"), () => now, rng(seed));
  r.attachTv(conn());
  const ids: string[] = [];
  for (let i = 0; i < n; i++) { const p = seat(r, "Игрок " + i, i); r.attachPhone(p.id, conn()); ids.push(p.id); }
  r.command(null, { c: "start", game: "twelve-strikes" });
  r.command(null, { c: "skip" });
  const run = (ms: number) => { for (let t = 0; t < ms; t += 200) { now += 200; r.tick(); r.flush(); } };
  const right = () => r.st.game!.s.items[r.st.game!.s.i].right as number;
  const tap = (p: string, v: number) => r.act(p, r.view(p).game!.key, { v });
  const until = (phase: string, i: number) => { for (let k = 0; k < 2000 && !(r.st.game?.phase === phase && r.st.game.s.i === i); k++) run(200); assert.equal(r.st.game?.phase, phase); };
  return { r, ids, run, right, tap, until };
}

test("full games with 1 to 8 people", () => {
  for (let n = 1; n <= 8; n++) for (let s = 0; s < 5; s++) {
    const phases: string[] = [];
    const r = simulate({ game: "twelve-strikes", n, seed: n * 10 + s, bot, onStep: (x) => { const g = x.st.game; if (g && phases[phases.length - 1] !== g.phase + g.seq) phases.push(g.phase + g.seq); } });
    assert.equal(phases.filter((p) => p.startsWith("ask")).length, 12);
    assert.equal(phases.filter((p) => p.startsWith("scores")).length, 3);
    const aw = r.st.history[0].awards;
    assert.equal(new Set(aw.map((a) => a.pid)).size, aw.length, "one title per player");
  }
});
test("people drop, return and send garbage", () => { for (let s = 0; s < 30; s++) simulate({ game: "twelve-strikes", n: 1 + (s % 8), seed: 100 + s, chaos: 0.02, bot }); });
test("everyone silent still ends", () => { const r = simulate({ game: "twelve-strikes", n: 4, seed: 7, bot: () => null }); assert(r.st.history[0].places.every((p) => p.score === 0)); });

test("the right answer and other people's picks stay secret until the reveal", () => {
  simulate({ game: "twelve-strikes", n: 5, seed: 3, bot, onStep: (r) => {
    const g = r.st.game;
    if (g?.phase !== "ask") return;
    const it = g.s.items[g.s.i];
    assert.deepEqual(Object.keys(r.view(null).game!.v).sort(), ["cat", "input", "last", "n", "of", "opts", "q"]);
    for (const p of g.players) {
      const v = r.view(p).game!.v;
      assert.deepEqual(Object.keys(v).sort(), ["cat", "input", "kind", "last", "n", "of", "opts", "picked", "q"]);
      assert(!JSON.stringify(v).includes(it.c));
    }
    assert(!JSON.stringify(r.view(null)).includes(it.c));
  } });
});
test("speed, streaks and the double finish", () => {
  const { r, ids: [a, b], right, tap, until, run } = room(2);
  const gains: number[] = [];
  for (let i = 0; i < 12; i++) {
    until("ask", i);
    const before = r.st.game!.scores[a];
    if (i === 0) run(11_000);
    assert.equal(tap(a, right()), undefined);
    tap(b, (right() + 1) % 4);
    until("reveal", i);
    gains.push(r.st.game!.scores[a] - before);
  }
  assert(Math.abs(gains[0] - 750) <= 10, `half of the time is half of the speed bonus: ${gains[0]}`);
  assert.deepEqual(gains.slice(1, 5), [1100, 1200, 1300, 1300]);
  assert.equal(gains[11], 2600);
  assert.equal(r.st.game!.scores[b], 0);
});
test("an answer is final", () => {
  const { r, ids: [a], right, tap } = room(2), v = right();
  assert.equal(tap(a, (v + 1) % 4), undefined);
  assert.equal(tap(a, (v + 1) % 4), undefined);
  assert.equal(tap(a, v), "You've already answered");
  assert.equal(r.view(a).game!.v.picked, (v + 1) % 4);
});
test("a pause costs nobody any points", () => {
  const { r, ids: [a], right, tap, run, until } = room(2);
  run(2000);
  r.command(null, { c: "pause" });
  run(60_000);
  r.command(null, { c: "resume" });
  run(200);
  tap(a, right());
  until("reveal", 0);
  assert(r.st.game!.scores[a] > 900, String(r.st.game!.scores[a]));
});
test("twelve different categories, difficulty never drops, no repeats across games", () => {
  const all = texts<Content>("twelve-strikes", "ru").categories.flatMap((c) => c.questions), seen = new Set<string>();
  const r = new Room(Room.create("1234", 1e12, "ru"), () => 1e12, rng(5));
  const p = seat(r, "Игрок", 1); r.attachPhone(p.id, conn()); r.attachTv(conn());
  for (let g = 0; g < 10; g++) {
    r.command(null, { c: "start", game: "twelve-strikes" }); r.command(null, { c: "skip" });
    const items = r.st.game!.s.items as { cat: string; q: string }[];
    assert.equal(new Set(items.map((x) => x.cat)).size, 12);
    const d = items.map((x) => all.find((y) => y.q === x.q)!.level);
    assert.deepEqual(d, [...d].sort());
    for (const x of items) { assert(!seen.has(x.q), x.q); seen.add(x.q); }
    r.command(null, { c: "quit" });
  }
});
