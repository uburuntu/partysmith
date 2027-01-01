import test from "node:test";
import assert from "node:assert/strict";
import { Room, GRACE } from "../engine/server/room.ts";
import { MAX_PLAYERS } from "../engine/shared/types.ts";
import { rng, simulate, seat } from "./sim.ts";
import { BOTS } from "./bots.ts";

const bot = BOTS.charades;
function table() {
  let now = Date.UTC(2026, 11, 20, 12);
  const r = new Room(Room.create("1234", now, "ru"), () => now, rng(5));
  const conn = () => ({ send() {}, close() {} });
  r.attachTv(conn());
  for (let i = 0; i < 4; i++) {
    const p = seat(r, "Игрок " + i, i); r.attachPhone(p.id, conn());
  }
  r.command(null, { c: "start", game: "charades" });
  const next = () => r.command(null, { c: "skip" });
  next();
  const game = () => r.view(null).game!;
  const actor = game().v.actor as string, [a, b] = game().players.filter(p => p !== actor);
  const mine = () => r.view(actor).game!.v;
  const tap = (k: string, pid?: string, rev = mine().rev) => r.act(actor, game().key, { k, rev, pid });
  const fix = (i: unknown, pid: unknown) => r.act(actor, game().key, { k: "fix", i, pid, rev: mine().rev });
  const tick = (ms: number) => { now += ms; r.tick(); };
  return { r, game, mine, next, actor, a, b, tap, fix, tick };
}

test("charades: full games, equal turns, shuffled modes, two scoreboards", () => {
  for (let n = 3; n <= MAX_PLAYERS; n++) {
    const order: string[] = [], phases: string[] = [], modes: string[] = [];
    let key = "";
    const h = simulate({ game: "charades", n, seed: 41 + n, bot, onStep(r) {
      const g = r.view(null).game;
      if (!g || key === g.key) return;
      key = g.key; phases.push(g.phase);
      if (g.phase === "spin") { order.push(g.v.actor); modes.push(g.v.mode); }
      if (g.phase === "show") assert.deepEqual(g.waiting, [g.v.actor]);
    } }).st.history[0];
    const turns = n < 5 ? 2 * n : Math.min(n, 8);
    assert.equal(order.length, turns);
    assert.equal(new Set(order).size, Math.min(n, 8));
    if (n < 5) assert.deepEqual(order.slice(0, n), order.slice(n));
    assert(modes.every((m, i) => m !== modes[i - 1]));
    assert.equal(new Set(modes.slice(0, 5)).size, 5);
    const expected = ["intro"];
    for (let i = 1; i <= turns; i++) {
      expected.push("spin", "show", "result");
      if (i === Math.ceil(turns / 2) || i === turns) expected.push("scores");
    }
    assert(phases.includes("last")); assert.deepEqual(phases.filter(p => p !== "last"), expected); // a quick bot may answer before we look
    assert(h.places[0].score > 0 && h.awards.length);
    assert.equal(new Set(h.awards.map(a => a.pid)).size, h.awards.length);
  }
});

test("charades: drops, garbage, late joins and restarts", () => {
  for (let seed = 0; seed < 12; seed++) simulate({ game: "charades", n: 3 + seed % 8, seed, bot, chaos: 0.04 });
});
test("charades: everyone silent", () => {
  const h = simulate({ game: "charades", bot: () => null, n: 3 }).st.history[0];
  assert(h.places.every(p => !p.score)); assert.deepEqual(h.awards, []);
});

test("charades: only the performer sees the word, skips are limited, answers change only after the bell", () => {
  const { r, game, actor, a, b, tap, fix, mine, next } = table();
  assert(r.act(a, game().key, { k: "start" }));
  assert.equal(tap("start"), undefined);
  const hidden = (word: string) => {
    for (const p of [null, ...game().players.filter(p => p !== actor)]) {
      assert(!JSON.stringify(r.view(p)).includes(JSON.stringify(word)), `${p}: ${word}`);
    }
  };
  const first = mine().word;
  hidden(first);
  assert(r.act(a, game().key, { k: "hit", pid: b, rev: 0 }));
  for (const id of [actor, "__proto__", null, 1, {}, [a]]) assert(r.act(actor, game().key, { k: "hit", pid: id, rev: 0 }));
  for (let i = 0; i < 3; i++) assert.equal(tap("skip"), undefined);
  assert(tap("skip")); hidden(first);
  const hit = mine().word;
  tap("hit", a); assert.equal(game().v.feed[0].word, hit);
  assert(fix(3, b)); assert(tap("done")); assert.equal(game().phase, "show"); // the minute is for performing
  const current = mine().word;
  next(); assert.equal(game().phase, "last"); hidden(current);
  assert.deepEqual(mine().words.map((w: any) => w.word).slice(3), [hit, current]);
  for (const i of [-1, 5, 1.5, "0", "length", null]) assert(fix(i, b));
  for (const id of [actor, "__proto__", 1, {}, undefined]) assert(fix(3, id));
  assert(r.act(a, game().key, { k: "fix", i: 3, pid: a, rev: mine().rev }));
  assert.equal(fix(3, b), undefined); hidden(current);
  assert.equal(game().scores[a], 0); assert.equal(game().scores[b], 200); assert.equal(game().scores[actor], 150);
  assert.equal(fix(0, a), undefined); assert.equal(fix(0, null), undefined); // guessed, and then not
  assert.equal(game().scores[a], 0); assert.equal(game().scores[actor], 150);
  assert.equal(tap("done"), undefined); assert.equal(game().phase, "result");
  assert.deepEqual(game().v.leaders, [b]);
  for (const word of [first, hit, current]) assert(game().v.words.some((p: any) => p.word === word && !p.open));
});

test("charades: a fixed answer counts the streaks of the turn again", () => {
  const { game, actor, a, b, tap, fix, tick } = table();
  tap("start");
  for (let i = 0; i < 4; i++) { if (i) tick(1000); tap("hit", a); }
  assert.equal(game().scores[a], 800 + 50 + 100);
  tick(61_000); tick(2000); assert.equal(game().phase, "last");
  fix(1, null);
  assert.equal(game().scores[a], 600); assert.equal(game().scores[actor], 450);
  fix(1, b);
  assert.equal(game().scores[a], 600 + 50 + 100); assert.equal(game().scores[b], 200); assert.equal(game().scores[actor], 600 + 150);
  tick(61_000); tick(2000); assert.equal(game().phase, "result"); assert.equal(game().v.streak, 4);
});

test("charades: inclusive eight second combo, bonus cap, stale packets and resets", () => {
  const { game, actor, a, b, tap, mine, tick, next } = table();
  tap("start");
  assert.equal(game().timer.total, 60000);
  for (const [i, bonus] of [0, 0, 50, 100, 150, 150].entries()) {
    if (i) tick(8000);
    const before = { ...game().scores };
    assert.equal(tap("hit", a), undefined);
    assert(tap("hit", a, i));
    assert.equal(game().scores[actor], before[actor] + 150 + bonus);
    assert.equal(game().scores[a], before[a] + 200 + bonus);
  }
  tick(8001); tap("hit", b); assert.equal(game().v.streak, 1);
  tap("skip"); assert.equal(game().v.streak, 0); assert.equal(mine().skips, 2);
  next(); next(); assert(game().v.record); assert.equal(game().v.streak, 6);
  next(); next(); next(); next(); assert(!game().v.record);
});

test("charades: mid-turn disconnect and departure close early", () => {
  for (const leave of [true, false]) {
    const { r, game, actor, tap, tick } = table();
    tap("start");
    if (leave) r.remove(actor, "left"); else r.detachPhone(actor, r.phones.get(actor)!);
    tick(leave ? 100 : GRACE + 1); tick(2000);
    assert.equal(game().phase, "result"); assert.equal(game().v.count, 0);
  }
});

test("charades: the last word can be given after the bell, and only by the performer", () => {
  for (const pid of ["a", null]) {
    const { r, game, mine, actor, a, tap, fix, tick } = table();
    tap("start"); const word = mine().word; tick(61_000); tick(2000);
    assert.equal(game().phase, "last"); assert.deepEqual(mine().words, [{ word, pid: null, open: true }]);
    assert(r.act(a, game().key, { k: "fix", i: 0, pid: a, rev: mine().rev }));
    assert.equal(fix(0, pid && a), undefined); assert.equal(game().phase, "last");
    assert.equal(tap("done"), undefined); assert.equal(game().phase, "result");
    assert.equal(game().scores[a], pid ? 200 : 0); assert.equal(game().scores[actor], pid ? 150 : 0);
    assert.deepEqual(game().v.words.map((w: any) => w.word), [word]);
  }
});

test("charades: the TV gets the host's lines it plays by itself", () => {
  const { game, tap, next } = table();
  for (const phase of ["spin", "show", "last", "result"]) {
    assert.equal(game().phase, phase); assert.deepEqual(Object.keys(game().v.lines), ["mode", "ten", "record", "zero"]);
    if (phase === "spin") tap("start"); else if (phase !== "result") next();
  }
});
