// Every text file of every game: the right shape, no repeats, and the house rules of writing.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { problems } from "../engine/shared/shape.ts";
import type { Shape } from "../engine/shared/shape.ts";
import { norm } from "../engine/server/kit.ts";
import { isTruth, tidy } from "../games/fib/game.ts";
import type { Fact } from "../games/fib/content.ts";
import type { Question } from "../games/twelve-strikes/content.ts";
import type { GameId } from "../engine/shared/types.ts";
import { texts } from "./sim.ts";

const LANGS = ["en", "ru"], games = readdirSync("games").filter((g) => existsSync(`games/${g}/content.ts`)) as GameId[];
const strings = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.entries(x).filter(([k]) => k !== "url" && k !== "$schema").flatMap(([, v]) => strings(v)) : []);
/** The base has no holidays and no religion: an event adds its own. */
const HOLIDAY = /christmas|xmas|santa|new year|easter|halloween|hanukkah|church(?!ill)|priest|prayer|рождеств|нов(ый|ого|ым) год|новогод|дед(а|у|ом)? мороз|снегурочк|ёлк|ёлоч|пасх|церк|молитв/i;

for (const game of games) for (const lang of LANGS) test(`${game} in ${lang}`, async () => {
  const { shape } = (await import(`../games/${game}/content.ts`)) as { shape: Shape }, all = texts<any>(game, lang);
  assert.deepEqual(problems(shape, all), []);
  for (const s of strings(all)) {
    assert(!HOLIDAY.test(s), `a holiday: ${s}`);
    assert(!/[·—–]|\s\s|^\s|\s$|\.\.\.|[\u{1F300}-\u{1FAFF}]/u.test(s), `dashes, dots, emoji or stray spaces: ${s}`);
  }
});

for (const lang of LANGS) {
  test(`lies in ${lang}: the truth is recognised, ready lies are not it`, () => {
    for (const f of texts<{ facts: Fact[] }>("fib", lang).facts) {
      assert.equal(f.text.split("____").length, 2, f.text); assert(!/[.!]$/.test(f.text), f.text);
      assert.equal(new Set([f.truth, ...f.lies].map(norm)).size, f.lies.length + 1, f.text);
      for (const l of f.lies) assert(!isTruth(l, f), `${f.text}: ${l}`);
      assert(isTruth(f.truth, f) && f.accept.every((a) => isTruth(a, f)), f.text);
      for (const x of [f.truth, ...f.lies]) assert(norm(tidy(x)) === norm(x) && !/[.,!?…]$/.test(x), `${f.text}: ${x}`);
      assert(/^https:\/\//.test(f.url ?? ""), `no source: ${f.text}`);
    }
  });
  test(`clock in ${lang}: twelve kinds of questions, four different answers`, () => {
    const cats = texts<{ categories: { name: string; questions: Question[] }[] }>("twelve-strikes", lang).categories, all = cats.flatMap((c) => c.questions);
    assert(cats.length >= 12); assert.equal(new Set(all.map((x) => x.q)).size, all.length);
    for (const x of all) assert.equal(new Set([x.right, ...x.wrong].map((o) => o.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""))).size, 4, x.q);
  });
  test(`wave, who, spy in ${lang}: nothing twice`, () => {
    const scales = texts<{ scales: [string, string][] }>("same-wavelength", lang).scales.map((p) => [...p].sort().join("/")), who = texts<{ questions: { text: string; title: string }[] }>("which-one-of-us", lang).questions, topics = texts<{ topics: { name: string }[] }>("impostor", lang).topics;
    assert.equal(new Set(scales).size, scales.length); assert.equal(new Set(topics.map((t) => t.name)).size, topics.length);
    for (const k of ["text", "title"] as const) assert.equal(new Set(who.map((q) => q[k])).size, who.length, who.map((q) => q[k]).filter((x, i, a) => a.indexOf(x) !== i).join());
  });
}
