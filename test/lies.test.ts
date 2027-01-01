import test from "node:test";
import assert from "node:assert/strict";
import { simulate, texts } from "./sim.ts";
import type { Content } from "../games/lies/content.ts";
import { BOTS } from "./bots.ts";
import { isTruth, tidy } from "../games/lies/game.ts";
import { norm } from "../engine/server/kit.ts";

const bot = BOTS.lies, FACTS = texts<Content>("lies", "ru").facts;
const rows = (r: any) => r.st.history[0].places;

test("full games with 2 to 8 people", () => { for (let n = 2; n <= 8; n++) for (let s = 0; s < 6; s++) assert(rows(simulate({ game: "lies", n, seed: n * 10 + s, bot }))[0].score > 0); });
test("people drop, return and send garbage", () => { for (let s = 0; s < 30; s++) simulate({ game: "lies", n: 2 + (s % 6), seed: 100 + s, chaos: 0.02, bot }); });
test("everyone silent still ends", () => { const r = simulate({ game: "lies", n: 4, seed: 7, bot: () => null }); assert.equal(rows(r)[0].score, 0); });
test("seven facts, standings three times, no repeats over an evening", () => {
  const seen: string[] = []; const phases: string[] = []; let key = "";
  const r = simulate({ game: "lies", n: 3, seed: 5, bot, onStep: (x) => { const g = x.st.game; if (g && x.view(null).game!.key !== key) { key = x.view(null).game!.key; phases.push(g.phase); if (g.phase === "write") seen.push((x.view(null).game!.v as any).text); } } });
  assert.equal(new Set(seen).size, 7); assert.equal(phases.filter((p) => p === "scores").length, 3); assert.equal(r.st.used["ru:lies"].length, 7);
});

test("neither the truth nor the authors leak before the reveal", () => {
  for (let seed = 1; seed < 8; seed++) simulate({
    game: "lies", n: 5, seed, bot, onStep: (r) => {
      const g = r.st.game; if (!g || !["write", "vote", "lies"].includes(g.phase)) return;
      const f = FACTS[g.s.facts[g.s.i]], tv = r.view(null).game!.v as any;
      const all = [tv, ...g.players.map((p) => r.view(p).game!.v)] as any[];
      for (const v of all) { const j = JSON.stringify(v); assert(!j.includes(f.url!)); assert(!j.includes(f.why)); assert(!("truth" in v)); }
      if (g.phase === "write") { assert.deepEqual(Object.keys(tv).sort(), ["final", "n", "of", "text"]); for (const p of g.players) assert(!JSON.stringify({ ...(r.view(p).game!.v as any), form: "" }).toLowerCase().includes(JSON.stringify(f.truth).slice(1, -1).toLowerCase())); }
      if (g.phase === "vote") {
        assert(tv.options.length >= 5 && tv.options.every((o: unknown) => typeof o === "string"));
        for (const p of g.players) for (const [i, c] of ((r.view(p).game!.v as any).cards as any[]).entries()) { assert.deepEqual(Object.keys(c).sort(), ["id", "mine", "text"]); assert.equal(c.mine, g.s.opts[i].by.includes(p)); }
      }
      if (g.phase === "lies") assert(!JSON.stringify(tv.lies).includes(JSON.stringify(tidy(f.truth))));
    },
  });
});

test("points: truth 1000, a fooled reader 500, a prepared lie 250, double in the final", () => {
  const seen: number[] = [];
  simulate({
    game: "lies", n: 4, seed: 11, bot, onStep: (r) => {
      const g = r.st.game; if (g?.phase !== "reveal") return;
      const k = g.s.i === 6 ? 2 : 1, want: Record<string, number> = {};
      for (const [p, i] of Object.entries(g.s.votes) as [string, number][]) { const o: any = g.s.opts[i]; assert(!o.by.includes(p)); if (o.truth) want[p] = (want[p] ?? 0) + 1000 * k; else for (const a of o.by) want[a] = (want[a] ?? 0) + (o.canned.includes(a) ? 250 : 500) * k; }
      assert.deepEqual(Object.fromEntries(Object.entries(g.s.gain).sort()), Object.fromEntries(Object.entries(want).sort())); seen.push(k);
    },
  });
  assert(seen.includes(1) && seen.includes(2));
});

test("the truth in disguise is rejected, honest lies are not", () => {
  const by = (t: string) => FACTS.find((f) => f.text.includes(t))!;
  for (const [t, xs] of [["вомбата", ["КУБИК", "кубиков!", "маленького кубика", "куба"]], ["космонавты по традиции", ["белое солнце", "«Белое солнце пустыни»", "Белое сонце пустыни"]], ["поштучно", ["лего", "LEGO"]], ["логотип", ["чупа чупс", "Чупачупс"]], ["Хальберштадте", ["2640"]]] as [string, string[]][])
    for (const x of xs) assert(isTruth(x, by(t)), `${t}: ${x}`);
  for (const [t, x] of [["вомбата", "куклы"], ["логотип", "чупакабры"]]) assert(!isTruth(x, by(t)), `${t}: ${x}`);
});
test("the same in English", () => {
  const all = texts<Content>("lies", "en").facts, by = (t: string) => all.find((f) => f.text.includes(t))!;
  for (const [t, xs] of [["Wombat", ["CUBE", "a cube", "cubess"]], ["stationmaster", ["Cats", "a cat", "the kitty"]], ["Halberstadt", ["2640"]], ["eBay", ["Laser pointers"]]] as [string, string[]][]) for (const x of xs) assert(isTruth(x, by(t)), `${t}: ${x}`);
  for (const [t, x] of [["Wombat", "curls"], ["stationmaster", "caterpillar"], ["eBay", "trombone"]]) assert(!isTruth(x, by(t)), `${t}: ${x}`);
});
test("options look alike", () => { assert.equal(tidy("  кот в сапогах!!! "), "Кот в сапогах"); assert.equal(tidy("«рыбу»."), "Рыбу"); assert.equal(tidy("ГРОМКИЙ КОТ"), "Громкий кот"); assert.equal(tidy("ДНК"), "ДНК"); assert.equal(tidy("..."), ""); });

