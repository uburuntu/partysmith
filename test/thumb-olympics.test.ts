import test from "node:test";
import assert from "node:assert/strict";
import { simulate, seat } from "./sim.ts";
import { BOTS } from "./bots.ts";
import { Room } from "../engine/server/room.ts";
import { KIND, leftShare, makeShape, MEMO_MAX, MINIS, ODD_SIZES, SNOW_COUNT, SNOW_CATS, solution, type Mini } from "../games/thumb-olympics/parts.ts";

const bot = BOTS["thumb-olympics"];

test("full games with 1 to 8 people", () => {
  const seen = new Set<string>(); let races = 0;
  for (let n = 1; n <= 8; n++) for (let s = 0; s < 4; s++) {
    const minis: Mini[] = [], phases = new Set<string>(); let key = "";
    const r = simulate({ game: "thumb-olympics", n, seed: n * 10 + s, bot, onStep: (q) => {
      const g = q.view(null).game;
      if (!g || g.key === key) return;
      key = g.key; phases.add(g.phase);
      if (g.phase === "ready") minis.push(g.v.mini);
      if (g.phase !== "result") return;
      const rows = g.v.rows as { pts: number; tried: boolean }[];
      for (const x of rows) assert(Number.isInteger(x.pts) && x.pts <= 1000 && (x.tried ? x.pts >= 100 : x.pts === 0));
      assert(rows.every((x, i) => !i || x.pts <= rows[i - 1].pts));
    } });
    assert.equal(minis.length, 7); assert.equal(new Set(minis).size, 7);
    minis.forEach((m, i) => { seen.add(m); if (i) assert.notEqual(KIND[m], KIND[minis[i - 1]]); });
    if (minis.includes("tap")) { races++; assert.equal(minis[0], "tap"); }
    assert.equal(phases.has("go"), minis.includes("tap")); assert.equal(phases.has("show"), minis.includes("count"));
    for (const p of ["ready", "play", "result", "scores"]) assert(phases.has(p), p);
    const h = r.st.history[0];
    assert(h.places[0].score > 3000 && h.awards.length > 0 && new Set(h.awards.map((a) => a.pid)).size === h.awards.length);
  }
  assert.equal(seen.size, 12); assert(races >= 10 && races < 32);
});
test("people drop, return and send garbage", () => { for (let s = 0; s < 25; s++) simulate({ game: "thumb-olympics", n: 5, seed: 100 + s, chaos: 0.02, bot }); });
test("everyone silent still ends with zeros", () => { const r = simulate({ game: "thumb-olympics", n: 4, seed: 7, bot: () => null }); for (const p of r.st.history[0].places) assert.equal(p.score, 0); });
test("one silent player gets nothing, the rest are fine", () => {
  let mute = "";
  const r = simulate({ game: "thumb-olympics", n: 4, seed: 9, bot: (v, me, room, rnd) => { mute ||= me; return me === mute ? null : bot(v, me, room, rnd); } });
  for (const p of r.st.history[0].places) assert.equal(p.score === 0, p.pid === mute);
});
test("the number of bullfinches is never sent to phones before the result", () => {
  let seen = 0;
  for (let s = 0; s < 6; s++) simulate({ game: "thumb-olympics", n: 3, seed: 40 + s, bot, onStep: (r) => {
    const g = r.st.game;
    if (!g?.s || g.s.order[g.s.i] !== "count" || g.phase === "result" || g.phase === "scores") return;
    seen++;
    for (const id of g.players) { const v = r.view(id).game!.v; for (const k of Object.keys(v)) assert(["mini", "i", "of", "input", "mine"].includes(k), k); }
    if (g.phase === "play") assert(!("birds" in r.view(null).game!.v) && !("truth" in r.view(null).game!.v));
  } });
  assert(seen > 10);
});

/** A room driven by hand, one mini-game at a time. */
function lab(mini: string, n = 2) {
  let now = Date.UTC(2026, 11, 20, 12);
  const r = new Room(Room.create("1234", now, "ru"), () => now, () => 0.37), c = () => ({ send() {}, close() {} }), ids: string[] = [];
  r.attachTv(c());
  for (let i = 0; i < n; i++) { const p = seat(r, "И" + i, i); r.attachPhone(p.id, c()); ids.push(p.id); }
  r.command(null, { c: "start", game: "thumb-olympics" });
  const wait = (ms: number) => { for (let t = 0; t < ms; t += 200) { now += 200; r.tick(); } };
  const phase = () => r.st.game!.phase;
  while (phase() !== "ready") wait(200);
  // Deal the wanted mini-game first.
  const g = r.st.game!, s = g.s;
  s.order = [mini, ...MINIS.filter((m) => m !== mini).slice(0, 6)]; s.i = -1; g.phase = "result";
  r.command(null, { c: "skip" });
  while (phase() !== "play") wait(200);
  const act = (id: string, a: any) => r.act(id, `${g.n}.${g.seq}`, a);
  return { r, ids, act, wait, phase, raw: () => g.s.raw, rows: () => Object.fromEntries(g.s.rows.map((q: any) => [q.pid, q])), end: () => { while (phase() === "play") wait(200); }, s };
}
const ABSURD = [Infinity, NaN, -5, 1e12, "9", null, {}, [], undefined, true];
test("memo deals a full sequence without triples even with constant randomness", () => {
  const seq: number[] = lab("memo").s.seq;
  assert.equal(seq.length, MEMO_MAX);
  for (const [i, colour] of seq.entries()) {
    assert(Number.isInteger(colour) && colour >= 0 && colour < 4);
    if (i >= 2) assert(colour !== seq[i - 1] || colour !== seq[i - 2]);
  }
});
test("cheaters are clamped", () => {
  for (const m of MINIS) {
    const l = lab(m), [a, b] = l.ids;
    for (const x of ABSURD) for (const i of [0, 1, 2, -1, 1e9, "0"]) assert.doesNotThrow(() => l.act(a, { m, n: x, v: x, t: x, i, miss: x, done: false }));
    l.wait(600);
    l.act(b, { m, n: 1e9, v: 150, t: -1, i: 0, done: true });
    l.end();
    for (const q of Object.values(l.rows()) as any[]) assert(q.pts >= 0 && q.pts <= 1000 && !/NaN|Infinity/.test(q.val), `${m} ${q.val}`);
  }
});
test("tapping faster than a human doesn't count", () => {
  const l = lab("tap"), [a, b] = l.ids;
  l.wait(1000); l.act(a, { m: "tap", n: 5000, t: 1000 }); l.act(b, { m: "tap", n: 9, t: 1000 });
  assert(l.raw()[a].n <= 17 && l.raw()[b].n === 9);
  l.act(b, { m: "tap", n: 4, t: 900 }); assert.equal(l.raw()[b].n, 9, "never goes back");
  l.wait(12_000); l.act(a, { m: "tap", n: 5000, t: 12_000, done: true }); assert.equal(l.raw()[a].n, 192);
});
test("early taps cost 1000 ms, the best two attempts are averaged", () => {
  const l = lab("green"), [a, b] = l.ids;
  l.wait(6000);
  for (const [i, v] of [40, 300, 400].entries()) l.act(a, { m: "green", i, v });
  for (const [i, v] of [5, 0, 99].entries()) l.act(b, { m: "green", i, v });
  l.act(a, { m: "green", i: 1, v: 150 });
  assert.deepEqual(l.raw()[a].a, [1000, 300, 400]);
  l.end(); assert.deepEqual(l.rows()[a].val, ["{n} ms", { n: 350 }]); assert.equal(l.rows()[b].pts, 100);
});
test("a false start in the first second doesn't break the later attempts", () => {
  const l = lab("green"), [a] = l.ids;
  l.wait(400); assert.equal(l.act(a, { m: "green", i: 0, v: 0 }), undefined);
  assert(l.act(a, { m: "green", i: 1, v: 200 }), "no green light can have been seen yet");
  l.wait(3600); l.act(a, { m: "green", i: 1, v: 250 }); l.wait(3600); l.act(a, { m: "green", i: 2, v: 270 });
  assert.deepEqual(l.raw()[a].a, [1000, 250, 270]);
});
test("a perfect stop wins and quality matters, not just rank", () => {
  const l = lab("five", 3), [a, b, c] = l.ids;
  l.wait(6000); l.act(a, { m: "five", i: 0, v: 5003 }); l.act(b, { m: "five", i: 0, v: 4900 }); l.act(c, { m: "five", i: 0, v: 9000 });
  assert.equal(l.raw()[c]?.a.length ?? 0, 0, "can't have waited nine seconds yet");
  l.act(c, { m: "five", i: 0, v: 2000 });
  l.end(); const r = l.rows();
  assert(r[a].pts >= 990 && r[b].pts > 750 && r[c].pts < 200 && r[c].pts >= 100);
});
test("half: the server measures the cut itself", () => {
  const l = lab("half"), [a, b] = l.ids;
  for (const [i, sh] of l.s.shapes.entries()) {
    let lo = 0, hi = 100; for (let k = 0; k < 40; k++) { const x = (lo + hi) / 2; if (leftShare(sh.p, x) < 0.5) lo = x; else hi = x; }
    l.act(a, { m: "half", i, v: lo }); l.act(b, { m: "half", i, v: 0 });
  }
  l.end(); assert(l.rows()[a].pts >= 990); assert.equal(l.rows()[b].pts, 100);
});
test("count: drafts count, answers can be corrected", () => {
  const l = lab("count"), [a, b] = l.ids, n = l.s.birds.filter((x: any) => x.k === 0).length;
  assert(n >= 5); l.act(a, { m: "count", n: 1, done: true }); l.act(a, { m: "count", edit: true }); l.act(a, { m: "count", n }); l.act(b, { m: "count", n: n + 1, done: true });
  l.end(); assert.equal(l.rows()[a].pts, 1000); assert.equal(l.rows()[b].pts, 700);
});
test("shapes can be cut in half and never exactly in the middle of nowhere", () => {
  let k = 0; const rnd = () => ((k = (k * 16807 + 11) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) for (const kind of ["pie", "gift", "sausage"] as const) {
    const s = makeShape(kind, rnd);
    assert(s.p.every((v, j) => v >= 1 && v <= (j % 2 ? 74 : 99)), kind);
    assert.equal(leftShare(s.p, 0), 0); assert(Math.abs(leftShare(s.p, 100) - 1) < 1e-9);
    let last = 0; for (let x = 0; x <= 100; x += 5) { const v = leftShare(s.p, x); assert(v >= last - 1e-9); last = v; }
    assert(leftShare(s.p, 28) < 0.5 && leftShare(s.p, 72) > 0.5);
  }
});
test("old seven-round saves resume their last play and finish without an eighth round", () => {
  const l = lab("odd");
  l.s.order = MINIS.slice(0, 7); l.s.i = 6;
  delete l.s.prompts; delete l.s.news; delete l.s.streak;
  assert.equal(l.r.view(null).game!.v.of, 7);
  l.end(); assert.deepEqual(l.r.view(null).game!.v.news, []);
  l.wait(18000); assert.equal(l.r.st.screen, "podium");
});
test("result calls a photo finish, a change of leader and the third win", () => {
  const l = lab("tap"), [a, b] = l.ids;
  l.s.order = ["odd", "memo", "tap"]; l.s.i = 2;
  l.s.streak = { pid: a, wins: 2 }; l.r.st.game!.scores[b] = 5;
  l.wait(5000); l.act(a, { m: "tap", n: 50 }); l.act(b, { m: "tap", n: 49 }); l.end();
  assert.deepEqual(l.r.view(null).game!.v.news, [
    { pid: a, text: "Points leader" }, { pid: "", text: "Photo finish!" }, { pid: a, text: "Third win in a row" },
  ]);
});
test("snow: one hit per slot, cats subtract, same field on every phone", () => {
  const l = lab("snow"), [a, b] = l.ids, seq = l.s.seq;
  assert.deepEqual(l.r.view(a).game!.v.seq, l.r.view(b).game!.v.seq);
  assert.equal(seq.length, SNOW_COUNT); assert.equal(seq.filter((x: number) => x >= 9).length, SNOW_CATS);
  l.act(a, { m: "snow", i: 5, v: seq[5] % 9 }); assert(!l.raw()[a]);
  for (const [i, x] of seq.entries()) {
    const hit = { m: "snow", i, v: x % 9 };
    l.act(a, hit); l.act(a, hit); if (x < 9) l.act(b, hit); l.wait(1000);
  }
  l.end(); assert.deepEqual(l.rows()[a].val, ["{n} {n|point|points}", { n: 10 }]); assert.equal(l.rows()[b].pts, 1000);
});
test("math and ink: only current prompt, mistakes and time both count", () => {
  for (const m of ["math", "color"]) {
    const l = lab(m, 3), [a, b, c] = l.ids;
    assert.equal(l.s.prompts.length, m === "math" ? 8 : 12);
    for (const [i, p] of l.s.prompts.entries()) {
      assert.deepEqual(l.r.view(a).game!.v.prompt, p); assert(!l.r.view(null).game!.v.prompt);
      if (m === "math") assert.equal(new Set(p.options).size, 4); else assert.notEqual(p.ink, p.word);
      const v = solution(p); assert(v >= 0 && v < 4);
      l.wait(400); l.act(a, { m, i, v }); l.act(c, { m, i, v: i ? v : (v + 1) % 4 });
      l.wait(400); l.act(b, { m, i, v });
    }
    l.end(); assert.deepEqual([a, b, c].map((p) => l.rows()[p].place), [1, 2, 3]);
  }
});
test("pairs: cards stay hidden, repeated flips do not count, fastest wins", () => {
  const l = lab("pairs"), [a, b] = l.ids, deck: number[] = l.s.seq;
  assert(l.r.view(a).game!.v.cards.every((x: unknown) => x === null));
  for (const id of [a, b]) {
    let i = 0;
    for (const face of new Set(deck)) {
      const first = deck.indexOf(face), second = deck.lastIndexOf(face); assert.notEqual(first, second);
      l.wait(200); l.act(id, { m: "pairs", i: i++, v: first }); l.wait(200);
      l.act(id, { m: "pairs", i, v: first }); assert.equal(l.raw()[id].a.length, i);
      l.act(id, { m: "pairs", i: i++, v: second });
    }
  }
  l.end(); assert.deepEqual(l.rows()[a].val, ["{n} of {of}", { n: 6, of: 6 }]); assert.equal(l.rows()[b].place, 2);
});
test("catch: no instant perfect scores, all three flights matter", () => {
  const l = lab("catch"), [a, b] = l.ids;
  assert.equal(new Set(l.s.seq).size, 3);
  l.act(a, { m: "catch", i: 0, v: l.s.seq[0] }); assert(!l.raw()[a]);
  for (const [i, v] of l.s.seq.entries()) {
    l.wait(v + 200); l.act(a, { m: "catch", i, v: v - 50 }); if (!i) l.act(b, { m: "catch", i, v });
  }
  l.end(); assert.deepEqual(l.rows()[a].val, ["{n} ms", { n: 50 }]); assert.equal(l.rows()[b].place, 2);
});
test("every odd grid has its odd cell", () => { const l = lab("odd"); assert.deepEqual(l.s.grids.map((g: any) => g.n), ODD_SIZES); for (const g of l.s.grids) assert(g.at >= 0 && g.at < g.n * g.n); });
