import test from "node:test";
import assert from "node:assert/strict";
import { hits, objection } from "../games/great-minds/game.ts";
import { BOTS } from "./bots.ts";
import { simulate } from "./sim.ts";
const bot = BOTS["great-minds"];

test("great-minds: guesses forgive forms and one typo, hints may not repeat the word", () => {
  for (const [g, w] of [["Чайник", "чайник"], ["чайники", "чайник"], ["это чайник!", "чайник"], ["холодилник", "холодильник"], ["елка", "ёлка"]]) assert(hits(g, w), g);
  for (const [g, w] of [["чай", "чайник"], ["кот", "кит"], ["", "сон"], ["лес", "лень"]]) assert(!hits(g, w), g);
  assert(objection("снеговики", "снеговик")); assert(objection("два слова", "кот")); assert(objection("чай", "чайник") === undefined); assert(objection("морковка", "снеговик") === undefined);
});
test("great-minds: full games; the guesser never sees the word or burnt hints", () => {
  for (let n = 3; n <= 10; n++) {
    let key = "", turns = 0, burnt = 0;
    simulate({ game: "great-minds", n, seed: n, bot, onStep(room) {
      const g = room.view(null).game; if (!g) return; const s = (room.st.game as any).s;
      if (["hint", "burn", "guess"].includes(g.phase)) { const seen = JSON.stringify([g.v, room.view(g.v.who).game!.v]); assert(!seen.includes(`"${s.word}"`)); assert(!("word" in g.v)); }
      if (g.key === key) return; key = g.key; if (g.phase === "hint") turns++;
      if (g.phase === "burn") { burnt += s.burnt.length; assert(!s.alive.some((a: any) => s.burnt.some((b: any) => b.text === a.text))); }
    } });
    assert.equal(turns, n > 4 ? Math.min(n, 8) : n * 2); if (n > 4) assert(burnt > 0);
  }
});
test("great-minds: drops, garbage, silence", () => { for (let s = 0; s < 40; s++) simulate({ game: "great-minds", n: 3 + (s % 8), seed: s, bot, chaos: 0.03 }); simulate({ game: "great-minds", n: 4, bot: () => null }); });
