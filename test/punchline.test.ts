import test from "node:test";
import assert from "node:assert/strict";
import { simulate } from "./sim.ts";
import { BOTS } from "./bots.ts";

const bot = BOTS.punchline;
test("full games with 3 to 8 people", () => { for (let n = 3; n <= 8; n++) for (let s = 0; s < 5; s++) { const r = simulate({ game: "punchline", n, seed: n * 10 + s, bot }); assert(r.st.history[0].places[0].score > 0); } });
test("people drop, return and send garbage", () => { for (let s = 0; s < 25; s++) simulate({ game: "punchline", n: 5, seed: 100 + s, chaos: 0.02, bot }); });
test("everyone silent still ends", () => { simulate({ game: "punchline", n: 4, seed: 7, bot: () => null }); });
test("authors stay secret until the reveal", () => {
  simulate({ game: "punchline", n: 5, seed: 3, bot, onStep: (r) => { const g = r.view(null).game; if (g?.phase === "vote") for (const c of g.v.cards) assert.equal(c.pid, null); } });
});
