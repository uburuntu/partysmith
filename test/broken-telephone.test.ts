import test from "node:test";
import assert from "node:assert/strict";
import { BOTS } from "./bots.ts";
import { simulate } from "./sim.ts";
const bot = BOTS["broken-telephone"];

test("broken-telephone: full games; nobody meets the same album twice, pages alternate", () => {
  for (let n = 3; n <= 10; n++) {
    let albums = 0, key = "", scores = 0;
    const r = simulate({ game: "broken-telephone", n, seed: n, bot, onStep(room) {
      const g = room.view(null).game; if (!g || g.key === key) return; key = g.key;
      if (g.phase === "scores") scores++;
      if (g.phase !== "album") return;
      albums++; const pages = g.v.pages; assert.equal(pages.length, n > 4 ? 5 : 3);
      pages.forEach((p: any, i: number) => assert.equal(p.kind, i % 2 ? "pic" : "text"));
      const who = pages.map((p: any) => p.pid).filter(Boolean); assert.equal(new Set(who).size, who.length);
    } });
    assert(n > 4 ? albums === n : albums >= n * 2, `${n}: ${albums}`); // a latecomer adds an album to the second round assert(scores >= 1 && scores <= 2); assert(r.st.history[0].places[0].score > 0);
  }
});
test("broken-telephone: drops, garbage, late joins", () => { for (let s = 0; s < 40; s++) simulate({ game: "broken-telephone", n: 3 + (s % 8), seed: 60 + s, bot, chaos: 0.03 }); });
test("broken-telephone: silence ends quietly", () => { for (const n of [3, 7]) assert(simulate({ game: "broken-telephone", n, bot: () => null }).st.history[0].places.every((p) => !p.score)); });
test("broken-telephone: only drawings missing, only words missing", () => {
  simulate({ game: "broken-telephone", n: 6, seed: 5, bot: (v, m, r, rnd) => (v.kind === "draw" ? null : bot(v, m, r, rnd)) });
  simulate({ game: "broken-telephone", n: 6, seed: 6, bot: (v, m, r, rnd) => (v.kind === "write" || v.kind === "tell" ? null : bot(v, m, r, rnd)) });
});
test("broken-telephone: a page is seen only by the next person until the albums open", () => {
  let checked = 0;
  simulate({ game: "broken-telephone", n: 5, seed: 9, bot: (v, me, r, rnd) => (v.kind === "write" ? { k: "send", text: "Тайна " + me } : bot(v, me, r, rnd)), onStep(room) {
    const g = room.view(null).game; if (!g || g.phase !== "draw" && g.phase !== "tell") return;
    assert(!JSON.stringify(g.v).includes("Тайна"));
    for (const p of g.players) { const v = room.view(p).game!.v; if (g.phase === "tell") assert(!JSON.stringify(v).includes("Тайна")); else { assert(!String(v.task).endsWith("Тайна " + p)); checked++; } }
  } });
  assert(checked > 0);
});
