import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "../engine/server/room.ts";
import { clipFile, hasVoice, reading, readId } from "../engine/server/voice.ts";
import { rng, seat } from "./sim.ts";

const conn = () => ({ send() {}, close() {} });
for (const lang of ["en", "ru"]) test(`${lang}: the host reads what is on the TV, and an answer stays until it has been read`, { skip: !hasVoice(lang) && "the clips are not downloaded" }, () => {
  let now = Date.UTC(2026, 5, 1), heard = 0, stretched = 0;
  for (const game of ["twelve-strikes", "fib", "which-one-of-us", "punchline"] as const) {
    const r = new Room(Room.create("1234", now, lang), () => now, rng(3)); r.attachTv(conn());
    for (let i = 0; i < 4; i++) { const p = seat(r, "И" + i, i); r.attachPhone(p.id, conn()); }
    r.command(null, { c: "start", game });
    let key = "";
    for (let t = 0; t < 4000 && r.st.screen === "game"; t++) {
      now += 500; r.tick(); const g = r.st.game; if (!g || `${g.n}.${g.seq}` === key) continue; key = `${g.n}.${g.seq}`;
      const v = r.view(null).game!.v as any, cue = r.cues.find((c) => c.kind === "read" && c.at === now); if (!cue) continue; heard++;
      const shown = [v?.q, v?.text, v?.final].filter((x) => typeof x === "string").flatMap((x) => [x, "=" + x]).map((x) => reading(lang, game, x)).filter((x) => x?.name === cue.name);
      assert(shown.length, `${game} ${g.phase} reads what the TV doesn't show`);
      assert(clipFile(cue.name), "the clip has a file");
      if (!g.input) { stretched++; assert(g.endsAt! - now >= shown[0]!.dur * 1000, "cut short"); }
    }
  }
  assert(heard > 10, `heard ${heard}`); assert(stretched > 0);
});
test("a clip belongs to its game and its text", () => {
  assert.equal(readId("which-one-of-us", "a"), readId("which-one-of-us", "a")); assert.notEqual(readId("which-one-of-us", "a"), readId("fib", "a"));
  assert.match(readId("which-one-of-us", "a"), /^which-one-of-us\.x[0-9a-f]{10}$/, "never looks like a take, line.1");
  assert.equal(reading("en", "which-one-of-us", "nobody has recorded this"), null); assert.equal(clipFile("en/../../secret"), null);
});
