// Every example file on the site goes through `partysmith check`: an example with a mistake is worse than none.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { LANGS, TEXTS } from "./src/data/index.ts";
const dir = mkdtempSync(join(tmpdir(), "site-")), put = (f: string, t: string) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); };
for (const lang of LANGS) for (const g of TEXTS[lang].GAMES) if (!g.change.text.includes("...")) put(g.change.file, g.change.text);
put("event.json", '{ "name": "Site", "langs": ["en", "ru"] }');
try { console.log(execFileSync(process.execPath, [join(import.meta.dirname, "../bin/partysmith.js"), "check", "--event", dir], { encoding: "utf8" })); } catch (e: any) { console.log(e.stdout, e.stderr); process.exit(1); }
// A list that promises 60 questions has 60.
for (const lang of LANGS) for (const l of TEXTS[lang].LISTS) { const n = Number(l.title.match(/\d+/)?.[0]); if (n !== l.n && n !== l.parts.length) { console.error(`${lang}/lists/${l.slug} promises ${n} and has ${l.n}`); process.exit(1); } }
