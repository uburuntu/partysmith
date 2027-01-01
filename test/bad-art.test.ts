import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.ts";
import { BOTS } from "./bots.ts";
import { cleanStrokes, MAX_NUMBERS, MAX_STROKES, tooClose } from "../games/bad-art/game.ts";
import { norm } from "../engine/server/kit.ts";
import type { Room } from "../engine/server/room.ts";

const bot = BOTS["bad-art"];
const phases = (o: Parameters<typeof simulate>[0]) => { const seen: string[] = []; let key = ""; const r = simulate({ ...o, onStep: (x) => { const g = x.view(null).game; if (g && g.key !== key) { key = g.key; seen.push(g.phase); } o.onStep?.(x); } }); return { r, seen }; };

test("full games with 3 to 8 people", () => {
  for (let n = 3; n <= 8; n++) for (let s = 0; s < 6; s++) {
    const { r, seen } = phases({ game: "bad-art", n, seed: n * 10 + s, bot });
    assert(r.st.history[0].places[0].score > 0);
    assert.equal(seen.filter((p) => p === "draw").length, n < 5 ? 2 : 1);
    assert(seen.filter((p) => p === "guess").length >= n);
    assert.equal(seen[seen.length - 1], "scores");
  }
});
test("people drop, return and send garbage", () => { for (let s = 0; s < 40; s++) simulate({ game: "bad-art", n: 3 + (s % 6), seed: 100 + s, chaos: 0.02, bot }); });
test("everyone silent still ends", () => { const { seen } = phases({ game: "bad-art", n: 4, seed: 7, bot: () => null }); assert(!seen.includes("guess")); });
test("drawings nobody names or votes for", () => { simulate({ game: "bad-art", n: 5, seed: 8, bot: (v, me, r, rnd) => (v.kind === "draw" ? bot(v, me, r, rnd) : null) }); });
test("only an eraser is an empty sheet", () => { const { seen } = phases({ game: "bad-art", n: 5, seed: 9, bot: (v) => (v.kind === "draw" ? { k: "draft", s: [{ c: "#FFFFFF", w: 70, p: [5, 5] }] } : null) }); assert(!seen.includes("guess")); });

test("task, authors and the right answer stay secret until the reveal", () => {
  let checks = 0;
  const look = (r: Room) => {
    const g = r.st.game;
    if (!g?.s || g.phase === "scores" || g.s.truth) return;
    const s = g.s, tv = JSON.stringify(r.view(null).game!.v);
    for (const p of s.pics) assert.equal(Array.isArray(r.view(null).game!.v.s), false);
    if (g.phase === "draw") { for (const p of s.pics) { assert(!tv.includes(p.task)); assert(!tv.includes(p.id)); for (const q of r.phones.keys()) assert.equal(JSON.stringify(r.view(q).game!.v).includes(p.id), q === p.pid); } return; }
    const pic = s.pics[s.queue[s.i]];
    const views = [...r.phones.keys()].filter((p) => p !== pic.pid).map((p) => JSON.stringify(r.view(p).game!.v));
    checks++;
    if (g.phase === "guess") for (const t of [tv, ...views]) assert(!t.includes(pic.task));
    if (g.phase === "vote") { assert(r.view(null).game!.v.options.every((o: unknown) => typeof o === "string")); for (const t of [tv, ...views]) assert(!/real|author|"by":\[/.test(t)); }
    if (g.phase === "reveal") for (const t of [tv, ...views]) assert(!t.includes(pic.task));
  };
  for (const n of [3, 7]) simulate({ game: "bad-art", n, seed: 3 + n, bot, onStep: look });
  assert(checks > 50);
});
test("points: 1000 to the guesser, 500 to the artist up to 1500, 500 per person fooled", () => {
  let before: Record<string, number> = {}, done = 0;
  simulate({ game: "bad-art", n: 7, seed: 21, bot, onStep: (r) => {
    const g = r.st.game;
    if (!g?.s || g.phase !== "reveal" || !g.s.truth) { if (g) before = { ...g.scores }; return; }
    assert.deepEqual({ ...before, ...g.scores }, g.scores); // nothing is given away before the reveal is over
    const s = g.s, pic = s.pics[s.queue[s.i]], right = s.options.findIndex((o: any) => o.real), votes = Object.entries(s.votes) as [string, number][];
    for (const p of g.players) {
      const know = votes.filter(([, v]) => v === right).length;
      const want = (s.votes[p] === right ? 1000 : 0) + (p === pic.pid ? Math.min(know * 500, 1500) : 0) + 500 * votes.filter(([, v]) => s.options[v].by.includes(p)).length;
      assert.equal(s.gain[p] ?? 0, want);
    }
    assert(s.options.length >= 4); done++;
  } });
  assert(done > 0);
});
test("strokes are validated", () => {
  const ok = { c: "#2B7fff", w: 16, p: [1, 2, 3, 4] };
  assert.deepEqual(cleanStrokes([ok]), [{ ...ok, c: "#2b7fff" }]);
  assert.deepEqual(cleanStrokes([{ c: "#000000", w: 999, p: [-5, 1e9, 1.4, 2, 7] }]), [{ c: "#000000", w: 90, p: [0, 1000, 1, 2] }]);
  for (const bad of [null, "x", {}, [null], [{}], [{ ...ok, c: "red" }], [{ ...ok, c: "#fff" }], [{ ...ok, w: "16" }], [{ ...ok, w: NaN }], [{ ...ok, p: "1,2" }], [{ ...ok, p: [1] }], [{ ...ok, p: [1, null] }], [{ ...ok, p: [1, Infinity] }]]) assert.equal(cleanStrokes(bad), null);
  assert.equal(cleanStrokes(Array(900).fill(ok))!.length, MAX_STROKES);
  const big = cleanStrokes(Array(5).fill({ ...ok, p: Array(9000).fill(1) }))!;
  assert.equal(big.reduce((n, s) => n + s.p.length, 0), MAX_NUMBERS);
});
test("titles too close to the truth are recognised", () => {
  const t = "Кот ворует селёдку";
  for (const x of [t, "кот ворует селедку!", "Селёдку ворует кот", "Кот", "Кот ворует", "Коты воруют селёдки", "Рыжий кот ворует селёдку ночью", "котворуетселёдку"]) assert(tooClose(x, t), x);
  for (const x of ["Кот ест рыбу", "Собака ворует колбасу", "Котёл", "Селёдка под шубой", "", "в"]) assert(!tooClose(x, t), x);
  assert(tooClose("Снеговик отпуске", "Снеговик в отпуске"));
  assert(!tooClose("Снеговик в шапке", "Снеговик в отпуске"));
});
