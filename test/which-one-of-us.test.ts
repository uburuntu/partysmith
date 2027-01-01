import test from "node:test";
import assert from "node:assert/strict";
import { rng, simulate, seat } from "./sim.ts";
import { BOTS } from "./bots.ts";
import { Room } from "../engine/server/room.ts";

const bot = BOTS["which-one-of-us"];
/** A room in the first `vote` phase; `run` plays one round with the given votes (index of voter -> index of target). */
function table(n: number) {
  let now = Date.UTC(2026, 11, 20, 12);
  const r = new Room(Room.create("1234", now, "ru"), () => now, rng(5));
  r.attachTv({ send() {}, close() {} });
  const ids = Array.from({ length: n }, (_, i) => { const p = seat(r, "Игрок " + i, i); r.attachPhone(p.id, { send() {}, close() {} }); return p.id; });
  r.command(null, { c: "start", game: "which-one-of-us" }); r.command(null, { c: "skip" });
  const game = () => r.view(null).game!;
  const vote = (i: number, t: number) => r.act(ids[i], game().key, { v: ids[t] });
  const until = (phase: string) => { for (let k = 0; game().phase !== phase; k++) { assert(k < 200, "never got to " + phase); now += 500; r.tick(); } };
  const run = (votes: number[]) => {
    votes.forEach((t, i) => { if (t >= 0) assert.equal(vote(i, t), undefined); });
    until("reveal");
    const res = game().v.res, before = ids.map((p) => game().scores[p]);
    r.command(null, { c: "skip" });
    return { res, gain: ids.map((p, i) => r.st.game!.scores[p] - before[i]) };
  };
  return { r, ids, game, vote, until, run };
}

test("full games with 3 to 10 people", () => {
  for (let n = 3; n <= 10; n++) for (let s = 0; s < 6; s++) {
    const h = simulate({ game: "which-one-of-us", n, seed: n * 10 + s, bot }).st.history[0];
    assert(h.places[0].score > 0);
    assert(h.awards.length > 0);
    assert.equal(new Set(h.awards.map((a) => a.pid)).size, h.awards.length);
  }
});
test("people drop, return and send garbage", () => { for (let s = 0; s < 40; s++) simulate({ game: "which-one-of-us", n: 3 + (s % 6), seed: 100 + s, chaos: 0.03, bot }); });
test("everyone silent still ends", () => { simulate({ game: "which-one-of-us", n: 4, seed: 7, bot: () => null }); });
test("votes stay secret until the reveal", () => {
  let seen = 0;
  simulate({ game: "which-one-of-us", n: 6, seed: 3, bot, onStep: (r) => {
    const g = r.view(null).game;
    if (g?.phase !== "vote") return;
    seen++;
    assert.deepEqual(Object.keys(g.v).sort(), ["n", "of", "text", "voted", "wide"]);
    for (const p of g.players) {
      const v = r.view(p).game!.v;
      assert.deepEqual(Object.keys(v).sort(), ["kind", "n", "of", "picked", "text"]);
      assert.equal(v.picked, r.st.game!.s.votes[p] ?? null);
    }
  } });
  assert(seen > 10);
});
test("majority, unanimity and self-criticism pay", () => {
  const t = table(4);
  let x = t.run([1, 1, 1, 0]); // player 1 picked themselves and won
  assert.deepEqual(x.gain, [700, 1000, 700, 0]);
  assert.deepEqual(x.res.tops, [t.ids[1]]);
  assert.deepEqual(x.res.self, [t.ids[1]]);
  x = t.run([2, 2, 2, 2]);
  assert.equal(x.res.all, true);
  assert.deepEqual(x.gain, [1000, 1000, 1300, 1000]);
  x = t.run([2, 2, 2, -1]); // someone here stayed silent, so not everybody agreed
  assert.equal(x.res.all, false);
  assert.deepEqual(x.gain, [700, 700, 1000, 0]);
});
test("ties share the crown, a complete split crowns nobody, silence is fine", () => {
  const t = table(4);
  let x = t.run([1, 0, 1, 0]);
  assert.deepEqual(x.res.tops, [t.ids[0], t.ids[1]]);
  assert.deepEqual(x.gain, [700, 700, 700, 700]);
  x = t.run([0, 1, 2, 3]);
  assert.equal(x.res.split, true);
  assert.deepEqual(x.res.self, []);
  assert.deepEqual(x.gain, [700, 700, 700, 700]);
  x = t.run([-1, -1, -1, -1]);
  assert.deepEqual(x.res.tops, []);
  assert.deepEqual(x.gain, [0, 0, 0, 0]);
});
test("changing one's mind counts, voting for a person who left does not", () => {
  const t = table(4);
  t.vote(0, 1); t.vote(0, 2); t.vote(1, 3); t.vote(2, 3);
  t.r.remove(t.ids[3], "left");
  assert.deepEqual(t.game().waiting, [t.ids[1], t.ids[2]]);
  assert.equal(typeof t.vote(1, 3), "string");
  t.vote(1, 2); t.vote(2, 2);
  t.until("reveal");
  assert.deepEqual(t.game().v.res.tops, [t.ids[2]]);
  assert.equal(t.game().v.res.all, true);
});
test("scores come after questions 5 and 10, no question repeats", () => {
  const seq: string[] = [], qs: string[] = [];
  let key = "";
  simulate({ game: "which-one-of-us", n: 5, seed: 11, bot, onStep: (r) => { const g = r.view(null).game; if (g && g.key !== key) { key = g.key; seq.push(g.phase); if (g.phase === "vote") qs.push(g.v.text); } } });
  const five = Array.from({ length: 5 }, () => ["vote", "reveal"]).flat();
  assert.deepEqual(seq.filter((p) => p !== "intro"), [...five, "scores", ...five, "scores"]);
  assert.equal(new Set(qs).size, 10);
});
