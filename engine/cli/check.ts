// partysmith check: reads everything a person can write for an event and says in plain words what is wrong and where.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { content } from "../server/content.ts";
import { EVENT_DIR, find, gameIds, readJson, ROOT } from "../server/paths.ts";
import { places, texts } from "../server/texts.ts";
import { jsonSchema, problems, type Shape } from "../shared/shape.ts";
import { early, wordsOf } from "./words.ts";

interface Rules { shape?: Shape; rules?: (content: any) => string[] }
const FIELDS = ["id", "name", "tagline", "langs", "games", "site", "colors", "moment", "badge", "privacy", "$schema"];
const rulesOf = async (game: string): Promise<Rules> => { const f = find(`games/${game}/content.ts`); return f ? await import(pathToFileURL(f).href) : {}; };
const MOMENT = ["at", "before", "after", "soon", "title", "phones"], COLOURS = ["bg", "accent", "ink"];
/** Places for a name and the like, "{name}": a game fills in only those it knows, any other would be seen on the TV as it is. */
const holes = (x: unknown) => [...new Set(JSON.stringify(x ?? "").match(/\{\p{L}+\}/gu) ?? [])];
const near = (word: string, all: string[]) => all.find((a) => a.startsWith(word.slice(0, 3)) || word.startsWith(a.slice(0, 3)));

/** Selectors that begin with a state class (.is-big) or a tag and hold no class of the game's own. */
const bare = (css: string) => [...css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@(?:-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^}]*\})*[^}]*\}/g, "").matchAll(/(?:^|[{}])\s*([^{}@;]+)\{/g)]
  .flatMap((m) => m[1].split(",").map((x) => x.trim())).filter((x) => x && !(x.match(/\.[\w-]+/g) ?? []).some((c) => !c.startsWith(".is-")) && !x.startsWith(":"));

export async function check(): Promise<boolean> {
  const errors: string[] = [], notes: string[] = [], { own, base } = gameIds(), known = [...own, ...base];
  // Importing the event already refuses wrong dates, unknown languages and unknown games.
  const { EVENT } = await import("../server/event.ts"), { IDS } = await import("../server/games.ts");
  const raw = EVENT_DIR ? readJson<Record<string, any>>(join(EVENT_DIR, "event.json")) : null;
  for (const k of Object.keys(raw ?? {})) if (!FIELDS.includes(k)) errors.push(`event.json has an unknown field "${k}"${near(k, FIELDS) ? `. Did you mean "${near(k, FIELDS)}"?` : ""}`);
  for (const [part, all] of [["moment", MOMENT], ["colors", COLOURS]] as const) for (const k of Object.keys(raw?.[part] ?? {})) if (!all.includes(k)) errors.push(`event.json: "${part}" has an unknown field "${k}", expected ${all.map((a) => `"${a}"`).join(", ")}`);
  for (const [k, v] of Object.entries(EVENT.colors)) if (!/^(#[0-9a-f]{3,8}|[a-z]+|\w+\(.+\))$/i.test(String(v))) errors.push(`The colour "${k}" is "${v}". Write it like #ff8800`);
  // A folder whose name is no game changes nothing, and nobody would notice until the party.
  const dir = EVENT_DIR && join(EVENT_DIR, "games");
  if (dir && existsSync(dir)) for (const d of readdirSync(dir, { withFileTypes: true })) if (d.isDirectory() && !known.includes(d.name)) errors.push(`games/${d.name}: there is no game "${d.name}"${near(d.name, known) ? `. Did you mean "${near(d.name, known)}"?` : "."} A game of your own needs a game.ts. Ours are: ${base.join(", ")}`);
  for (const game of IDS) {
    const { shape, rules } = await rulesOf(game);
    if (!shape) continue;
    for (const lang of EVENT.langs) {
      const at = `games/${game}/content/${lang}.json`, mine = !!EVENT_DIR && existsSync(join(EVENT_DIR, at)), all = content(game, lang);
      if (!mine && !existsSync(join(ROOT, at))) { notes.push(`${game} has no texts in "${lang}", so it will use the English ones`); continue; }
      const wrong = problems(shape, all);
      if (mine && base.includes(game)) { const fine = holes(readJson(join(ROOT, `games/${game}/content/en.json`))); for (const h of holes(all)) if (!fine.includes(h)) wrong.push(`${h} would be shown as it is. ${fine.length ? `This game knows ${fine.join(", ")}` : "This game fills in nothing"}`); }
      errors.push(...(wrong.length ? wrong : rules?.(all) ?? []).map((p) => `${at}: ${p}`));
    }
  }
  for (const lang of EVENT.langs) if (lang !== "en") {
    const have = texts(lang), missing = new Map<string, string[]>();
    for (const at of places()) for (const d of [ROOT, EVENT_DIR]) if (d && existsSync(join(d, at))) { const m = wordsOf(join(d, at)).filter((w) => !(w in have)); if (m.length) missing.set(relative(process.cwd(), join(d, at, "lang", `${lang}.json`)), m); }
    for (const [file, m] of missing) errors.push(`${file} misses ${m.length} ${m.length === 1 ? "text" : "texts"}: ${m.slice(0, 4).map((x) => JSON.stringify(x)).join(", ")}${m.length > 4 ? " and more" : ""}`);
  }
  for (const at of places()) for (const d of [ROOT, EVENT_DIR]) if (d && existsSync(join(d, at))) errors.push(...early(join(d, at)).map((e) => relative(process.cwd(), e)));
  // All games share one stylesheet: a bare .is-big in one of them would change the others.
  for (const at of places()) for (const d of [ROOT, EVENT_DIR]) {
    const dir = d && at.startsWith("games/") && join(d, at);
    if (dir && existsSync(dir)) for (const f of readdirSync(dir)) if (f.endsWith(".css")) for (const rule of bare(readFileSync(join(dir, f), "utf8"))) errors.push(`${at}/${f}: the rule "${rule}" reaches every game. Start it with a class of this one`);
  }
  for (const n of notes) console.log(`note   ${n}`);
  // One wrong bracket can spoil a whole file, so each file says its first few mistakes.
  const said = new Map<string, number>();
  for (const e of errors) { const file = e.split(": ")[0], n = (said.get(file) ?? 0) + 1; said.set(file, n); if (n <= 8) console.log(`wrong  ${e}`); }
  for (const [file, n] of said) if (n > 8) console.log(`wrong  ${file}: and ${n - 8} more`);
  console.log(errors.length ? `\n${errors.length} ${errors.length === 1 ? "thing" : "things"} to fix.` : `All good: ${IDS.length} games in ${EVENT.langs.join(", ")}.`);
  return !errors.length;
}

/** One JSON schema per game. An editor then completes fields and underlines mistakes: "$schema": "../../../schemas/punchline.json" */
export async function schemas(dir?: string): Promise<void> {
  const out = join(dir ?? EVENT_DIR ?? process.cwd(), "schemas"); mkdirSync(out, { recursive: true });
  const { own, base } = gameIds(), made: string[] = [];
  for (const g of [...own, ...base]) { const { shape } = await rulesOf(g); if (shape) { writeFileSync(join(out, `${g}.json`), JSON.stringify(jsonSchema(shape), null, 1) + "\n"); made.push(g); } }
  if (!dir) console.log(`${out}: ${made.join(", ")}`);
}
