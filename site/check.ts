// Every example file on the site goes through `partysmith check`: an example with a mistake is worse than none.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { GAMES } from "./src/data/games.ts";
const dir = mkdtempSync(join(tmpdir(), "site-")), put = (f: string, t: string) => { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), t); };
for (const g of GAMES) if (!g.change.text.includes("...")) put(g.change.file, g.change.text);
put("event.json", '{ "name": "Site", "langs": ["en"] }');
try { console.log(execFileSync(process.execPath, [join(import.meta.dirname, "../bin/partysmith.js"), "check", "--event", dir], { encoding: "utf8" })); } catch (e: any) { console.log(e.stdout, e.stderr); process.exit(1); }
