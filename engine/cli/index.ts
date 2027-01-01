// The command line: partysmith <command>. Each command is a file next to this one, loaded only when it is asked for.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const HELP = `partysmith <command>

  new [folder]      start your own party: a folder with settings, texts and instructions for an agent
  dev               play it here, and see every change at once
  check             find mistakes in settings, texts and translations
  build             make the screens without starting; start and dev do it by themselves
  start             run the server
  voice <language>  record the host's voice; shows the price first, records with --spend.
                    --only punchline: one game, --limit 10: a few lines to try, --from <folder>: take clips from there
  schema            write JSON schemas, so that an editor helps with the texts
  clips <language>  download the ready voice pack
  forget <room>     delete a room at once, by its code or the link of its evening page
  ready             check that the evening will work, also on a Wi-Fi without internet

Options
  --event <folder>  the party's folder; by default the current one, if it has event.json or event.ts
  --port <number>   8787 by default
  --name, --lang    for new: partysmith new anna-40 --name "Anna turns 40" --lang en
  --version         which Partysmith this is
Settings as environment variables: docs/settings.md
`;
const { values: o, positionals: [command, ...rest] } = args();
function args() { try { return parseArgs({
  allowPositionals: true,
  options: { event: { type: "string" }, port: { type: "string" }, spend: { type: "boolean" }, only: { type: "string" }, limit: { type: "string" }, from: { type: "string" }, name: { type: "string" }, lang: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean", short: "v" } },
}); } catch (e) { console.error(`${(e as Error).message.split(". ")[0]}. All options: partysmith --help`); process.exit(1); } }
// The server reads these when it is loaded, so they come first.
const here = ["event.json", "event.ts"].some((f) => existsSync(f)) ? "." : undefined;
if (o.event ?? here) process.env.EVENT ??= resolve(o.event ?? here!);
if (o.port) process.env.PORT = o.port;
const { ROOT } = await import("../server/paths.ts");

try {
  if (o.version) console.log(JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version);
  else if (o.help || !command || command === "help") console.log(HELP);
  else if (command === "new") { const dir = rest[0] ?? "my-party"; (await import("./new.ts")).create(dir, { name: o.name, lang: o.lang ?? "en" }); await (await import("./check.ts")).schemas(dir); }
  else if (command === "dev") (await import("./dev.ts")).dev();
  else if (command === "build") await make();
  else if (command === "start") { if (!process.env.NO_BUILD) await make(); await import("../server/index.ts"); }
  else if (command === "check") process.exitCode = (await (await import("./check.ts")).check()) ? 0 : 1;
  else if (command === "ready") process.exitCode = (await (await import("./ready.ts")).ready()) ? 0 : 1;
  else if (command === "forget") process.exitCode = (await (await import("./forget.ts")).forget(need("which room: its code, or the link of its evening page"))) ? 0 : 1;
  else if (command === "schema") await (await import("./check.ts")).schemas();
  else if (command === "voice") await (await import("./voice.ts")).voice(need("a language, for example: partysmith voice en"), { spend: o.spend, only: o.only, from: o.from, limit: o.limit ? Number(o.limit) : undefined });
  else if (command === "clips") await (await import("./clips.ts")).download(need("a language, for example: partysmith clips en"));
  else { console.error(`There is no command "${command}".\n\n${HELP}`); process.exitCode = 1; }
} catch (e) { console.error((e as Error).message); if (process.env.DEBUG) console.error(e); process.exitCode = 1; }

function need(what: string): string { if (!rest[0]) throw new Error(`Say ${what}`); return rest[0]; }
async function make() {
  const { build } = await import("../build.ts"), { IDS } = await import("../server/games.ts");
  const files = await build({ games: IDS });
  console.log(`Built ${IDS.length} games into ${process.env.DIST_DIR ?? "dist"}: ${files.filter((f) => f.includes(".js ")).join(", ")}`);
}
