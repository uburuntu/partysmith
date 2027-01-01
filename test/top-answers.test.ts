import test from "node:test";
import assert from "node:assert/strict";
import { alike, EACH, opens, ROUNDS, ROWS, tally } from "../games/top-answers/game.ts";
import { BOTS } from "./bots.ts";
import { simulate } from "./sim.ts";
const bot = BOTS["top-answers"], q = { text: "Name something", same: [["phone", "mobile"], ["tv", "watch television"]] };

test("top-answers: one answer in different words", () => {
  for (const [a, b] of [["Phone", "a phone"], ["phones", "my phone"], ["mobile", "the phone"], ["umbrela", "umbrella"], ["watching television", "TV"], ["ice cream", "cream ice"]]) assert(alike(a, b, q, "en"), `${a} = ${b}`);
  for (const [a, b] of [["car", "cat"], ["ice", "ice cream"], ["phone", "tv"], ["bread", "beard"]]) assert(!alike(a, b, q, "en"), `${a} ≠ ${b}`);
  for (const [a, b] of [["телефон", "телефоны"], ["Ёлка", "елка"]]) assert(alike(a, b, { text: "" }, "ru"), `${a} = ${b}`);
});
test("top-answers: a person counts once, the common spelling wins", () => {
  const t = tally([{ pid: "a", text: "fone" }, { pid: "a", text: "phone" }, { pid: "b", text: "Phone" }, { pid: "c", text: "phones" }, { pid: "c", text: "mobile" }, { pid: "d", text: "phone" }, { pid: "d", text: "cheese" }], q, "en");
  assert.deepEqual(t[0], { text: "Phone", pids: ["a", "b", "c", "d"] }); assert.deepEqual(t.slice(1).map((l) => l.pids.length), [1, 1]);
});
test("top-answers: full games with 3 to 24 people, silence, drops and garbage", () => {
  for (const n of [3, 5, 9, 16, 24]) {
    let key = "", boards = 0;
    const r = simulate({ game: "top-answers", n, seed: n, bot, onStep(room) {
      const g = room.view(null).game; if (!g || g.key === key) return; key = g.key; const v = g.v as any;
      if (g.phase === "write") assert(!JSON.stringify(v).includes("Кефир"), "nothing leaks while people write");
      if (g.phase === "board") { boards++; assert(v.board.length <= ROWS); assert(v.board.every((l: any) => l.pids.length > 1)); const s = (room.st.game as any), left = s.endsAt - room.clock(); assert(left >= (opens(v.board.length).at(-1) ?? 0) + 3000, "the last line stays"); }
    } });
    assert.equal(boards, ROUNDS); assert(r.st.history[0].places[0].score > 0);
  }
  for (let s = 0; s < 20; s++) simulate({ game: "top-answers", n: 3 + (s % 6), seed: s, bot, chaos: 0.03 });
  const quiet = simulate({ game: "top-answers", n: 4, bot: () => null }); assert.equal(quiet.st.history[0].places[0].score, 0); assert.equal(EACH, 3);
});
