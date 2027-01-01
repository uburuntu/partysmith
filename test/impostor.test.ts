import test from "node:test";
import assert from "node:assert/strict";
import { objection, ROUNDS } from "../games/impostor/game.ts";
import { BOTS } from "./bots.ts";
import { simulate, texts } from "./sim.ts";
import type { Content } from "../games/impostor/content.ts";
const bot = BOTS.impostor;

test("impostor: hints", () => { const i = texts<Content>("impostor", "ru").topics.find((t) => t.name === "Животные")!; assert(objection("слоны", i)); assert(objection("", i)); assert(objection("раз два три", i)); assert.equal(objection("Длинный хобот", i), undefined); });
test("impostor: full games, secrets stay secret, points add up", () => {
  for (let n = 4; n <= 10; n++) for (let seed = 0; seed < 4; seed++) {
    let key = "", rounds = 0; const spies: string[] = [];
    simulate({ game: "impostor", n, seed: seed * 20 + n, bot, onStep(room) {
      const g = room.view(null).game; if (!g) return;
      const s = (room.st.game as any).s;
      if (["clue", "talk", "vote"].includes(g.phase)) {
        assert(!("spy" in g.v) && !("word" in g.v));
        const views = g.players.map((p) => [p, room.view(p).game!.v] as const).filter(([, v]) => v.kind !== "late");
        assert.equal(views.filter(([, v]) => v.spy).length, 1);
        for (const [, v] of views) assert.equal(v.word === null, v.spy);
      }
      if (g.phase === "steal") assert(!("word" in g.v));
      if (g.key !== key) { key = g.key; if (g.phase === "clue") { rounds++; spies.push(s.spy); } }
    } });
    assert.equal(rounds, ROUNDS); spies.forEach((p, i) => i && assert.notEqual(p, spies[i - 1]));
  }
});
test("impostor: drops, garbage, silence", () => { for (let s = 0; s < 40; s++) simulate({ game: "impostor", n: 4 + (s % 7), seed: s, bot, chaos: 0.03 }); simulate({ game: "impostor", n: 5, bot: () => null }); });
