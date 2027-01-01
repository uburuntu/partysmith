import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, ".."), read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const run = (cwd: string, args: string[], env = {}) => { const { EVENT: _, ...rest } = process.env, r = spawnSync(process.execPath, [join(ROOT, "bin/partysmith.js"), ...args], { cwd, encoding: "utf8", env: { ...rest, ...env } }); return { code: r.status, out: r.stdout + r.stderr }; };
const party = () => { const at = join(mkdtempSync(join(tmpdir(), "ps cli ")), "anna 40"); assert.equal(run(dirname(at), ["new", "anna 40", "--name", "Anna turns 40"]).code, 0); return at; };
const put = (at: string, file: string, x: unknown) => { mkdirSync(dirname(join(at, file)), { recursive: true }); writeFileSync(join(at, file), typeof x === "string" ? x : JSON.stringify(x)); };

test("a new party is right from the start, and its schemas are where its texts look for them", () => {
  const at = party(), c = "games/punchline/content/en.json"; assert.match(run(at, ["check"]).out, /All good: 12 games/);
  assert(existsSync(resolve(at, dirname(c), JSON.parse(readFileSync(join(at, c), "utf8")).$schema)));
});
test("mistakes in a party are explained in plain words", () => {
  const at = party(), c = "games/punchline/content/en.json", says = (file: string, x: unknown, re: RegExp) => { const was = existsSync(join(at, file)) ? readFileSync(join(at, file), "utf8") : null; put(at, file, x); const r = run(at, ["check"]); assert.equal(r.code, 1, file); assert.match(r.out, re); assert.doesNotMatch(r.out, /\n\s+at /); put(at, file, was ?? "{\"add\": true}"); };
  says(c, '{ "prompts": ["a",] }', /is not valid JSON/);
  says(c, { add: true, promps: ["x"] }, /unknown field "promps"/);
  says(c, { add: true, prompts: ["What does {nmae} sing?"] }, /\{nmae\} would be shown as it is. This game knows \{name\}/);
  says("games/fib/content/en.json", { add: true, facts: [{ text: "{name} ate ____", truth: "a cake", form: "what", accept: [], lies: ["a", "b", "c", "d"], why: "True" }] }, /\{name\} would be shown as it is/);
  says("event.json", { nmae: "x" }, /unknown field "nmae"/);
  says("event.json", { games: "fib" }, /must be a list, like \["fib"\]/);
  says("event.json", { games: ["jokes"] }, /no folder games\/jokes/);
  says("event.json", { moment: { at: "2027-06-12T21:00:00+02:00", befor: 3 } }, /"moment" has an unknown field "befor"/);
  says("event.json", { moment: { at: "tomorrow" } }, /is not a date/);
});
test("a party with its own page, a wrapped file of ours and a folder with a space builds", () => {
  const at = party(); put(at, "pages/tvguide.tsx", 'document.getElementById("root")!.textContent = "mine";');
  put(at, "games/charades/meta.ts", 'import meta from "partysmith/games/charades/meta.ts";\nexport default { ...meta, title: "Uncle Pete" };');
  const r = run(at, ["build"]); assert.equal(r.code, 0, r.out); const html = (n: string) => readFileSync(join(at, "dist", `${n}.html`), "utf8");
  assert.match(html("tvguide"), /assets\/tvguide-[A-Z0-9]{8}\.js/); assert.doesNotMatch(html("tvguide"), /stylesheet|%CSS%/); assert.match(html("tv"), /assets\/tv-[A-Z0-9]{8}\.css[^]*assets\/tv-[A-Z0-9]{8}\.js/);
});
test("mistakes on the command line", () => {
  const at = tmpdir(), r = run(at, ["check", "--prot", "3"]); assert.equal(r.code, 1); assert.match(r.out, /^Unknown option '--prot'/); assert.doesNotMatch(r.out, /\n\s+at /);
  assert.equal(run(at, ["help"]).code, 0); assert.match(run(at, ["new", "x", "--lang", "de"]).out, /no texts in "de" yet/); assert.match(run(at, ["check"], { KEEP_DAYS: "abc" }).out, /KEEP_DAYS must be/);
});
test("the documents name this version and the real games", () => {
  const { version } = JSON.parse(read("package.json")), lock = JSON.parse(read("package-lock.json")); assert.equal(lock.version, version);
  for (const f of ["Dockerfile", "docs/hosting.md"]) for (const m of read(f).matchAll(/partysmith:(\d+\.\d+\.\d+)/g)) assert.equal(m[1], version, f);
  for (const f of ["README.md", "ASSETS.md", "AGENTS.md", "docs/settings.md", "docs/games.md", "docs/engine.md", "docs/hosting.md", "skills/partysmith/SKILL.md"])
    for (const m of read(f).matchAll(/(?<!\/birthday\/)games\/([a-z][\w-]*)/g)) assert(existsSync(join(ROOT, "games", m[1])), `${f}: games/${m[1]}`);
});
