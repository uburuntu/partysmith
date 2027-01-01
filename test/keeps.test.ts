import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Room } from "../engine/server/room.ts";
import { Store } from "../engine/server/store.ts";
import { simulate } from "./sim.ts";
import { BOTS } from "./bots.ts";
import type { GameId, Keep } from "../engine/shared/types.ts";

test("games leave their best moments, and the room's own state stays light", () => {
  for (const game of ["punchline", "fib", "which-one-of-us", "bad-art", "broken-telephone"] as GameId[]) {
    const all: Keep[] = []; let last: unknown;
    simulate({ game, n: 6, seed: 4, bot: BOTS[game], onStep: (r) => { if (r.kept !== last) last = r.kept; all.push(...r.kept.splice(0).map((k) => JSON.parse(k.body))); assert(!("kept" in r.st)); } });
    if (game !== "which-one-of-us") assert(all.length > 0, game); // random robots seldom agree on anybody
    for (const x of all) { if (x.k === "album") { assert(x.pages.length > 1 && x.best >= 0); assert(x.pages.some((p) => "s" in p && p.s.length), "an album keeps its drawings"); } if (x.k === "drawing") assert(x.s.length > 0 && !!x.task); if (x.k === "joke") assert(x.a && x.votes > x.of / 2 || x.of > 0); if (x.k === "lie") assert(x.fooled > 0); }
  }
});
test("an evening opens by its secret only, and goes away with the room", () => {
  const d = mkdtempSync(join(tmpdir(), "elka-")), s = new Store(d), r = new Room(Room.create("123456", 1, "ru"), () => 1);
  s.save(r.st); assert.equal(s.pageOf(r.st.page!), undefined, "nothing to show before the first game");
  assert.equal(r.view(null).page, undefined);
  r.st.history.push({ game: "punchline", at: 2, scores: {}, places: [], awards: [] }); s.save(r.st, 0); s.keep("123456", [{ at: 2, game: "punchline", body: '{"k":"joke"}' }]);
  assert.equal(r.view(null).page, r.st.page); assert(r.st.page!.length === 22); assert.equal(s.pageOf(r.st.page!), "123456"); assert.equal(s.pageOf("123456"), undefined); assert.equal(s.keeps("123456").length, 1);
  s.forget("123456"); assert.equal(s.pageOf(r.st.page!), undefined); assert.equal(s.keeps("123456").length, 0); s.close(); rmSync(d, { recursive: true });
});
