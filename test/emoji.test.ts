import { test } from "node:test";
import assert from "node:assert/strict";
import { emojiKey, splitEmoji } from "../engine/shared/emoji.ts";
import { emoji } from "../engine/server/emoji.ts";
import { cleanText, norm } from "../engine/server/kit.ts";
import { alike } from "../games/top-answers/game.ts";

const ALL = ["😂", "❤️", "👨‍👩‍👧", "👍🏽", "🇷🇸", "1️⃣", "🏴󠁧󠁢󠁳󠁣󠁴󠁿", "🏳️‍🌈", "🧑🏿‍🍳", "☕", "🐦‍🔥"];
test("every kind of emoji is found whole and has its own picture", () => {
  const ask = emoji("2753");
  for (const e of ALL) { assert.deepEqual(splitEmoji(`a ${e} b`), ["a ", e, " b"]); const p = emoji(emojiKey(e)); assert(p && !p.equals(ask!), e); assert.equal(p.subarray(8, 12).toString(), "WEBP"); }
});
test("letters, digits and signs stay text", () => { for (const s of ["Ёж 12 #3 *", "© 2027 ™", "a ↔ b", "l’été № 5"]) assert.deepEqual(splitEmoji(s), [s]); });
test("an emoji nobody knows yet still gets some picture", () => assert(emoji("1faff-1f3fb-200d-1faff")));
test("cleaning keeps families together and never cuts an emoji", () => {
  for (const e of ALL) assert.equal(cleanText(`  ${e} `, 40), e);
  assert.equal(cleanText("ab👍", 3), "ab"); assert.equal(cleanText("ab👨‍👩‍👧", 4), "ab👨‍👩‍👧"); assert.equal(cleanText("ab👨‍👩‍👧", 3), "ab"); assert.equal(cleanText("Christop 👩🏽‍🍳", 14), "Christop 👩🏽‍🍳");
  assert.equal(cleanText("a\u200db\ud83d", 9), "a b"); assert.equal(cleanText("👍\u200d", 9), "👍");
});
test("answers: emoji beside words don't count, alone they do", () => {
  assert.equal(norm("Pizza 🍕!"), "pizza"); assert(alike("pizza 🍕", "Pizza", {} as any, "en"));
  assert(!alike("🍕", "🍔", {} as any, "en")); assert(alike("👍", "👍🏽", {} as any, "en")); assert.equal(norm("?!"), "");
});
