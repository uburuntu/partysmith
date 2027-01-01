// The event this server runs: the folder in EVENT, with environment variables on top. Without both, the plain games.
import "./overlay.ts";
import { pathToFileURL } from "node:url";
import { MAX_PLAYERS } from "../shared/types.ts";
import type { EventConfig, Setup } from "../shared/event.ts";
import type { GameMeta } from "../shared/types.ts";
import { EVENT_DIR, readJson, ROOT } from "./paths.ts";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

async function read(): Promise<EventConfig> {
  if (!EVENT_DIR) return {};
  if (!existsSync(EVENT_DIR)) throw new Error(`There is no event folder ${EVENT_DIR}`);
  const code = join(EVENT_DIR, "event.ts");
  return existsSync(code) ? (await import(pathToFileURL(code).href)).default : readJson<EventConfig>(join(EVENT_DIR, "event.json")) ?? {};
}
const env = process.env, list = (x: string | undefined) => x?.split(",").map((s) => s.trim()).filter(Boolean);
/** Languages we have texts for. */
export const LANGS = ["en", ...[ROOT, EVENT_DIR].flatMap((d) => (d && existsSync(join(d, "engine/lang")) ? readdirSync(join(d, "engine/lang")) : [])).map((f) => f.replace(/\.json$/, "")).filter((l, i, all) => l !== "en" && all.indexOf(l) === i)];

const file = await read();
for (const k of ["langs", "games"] as const) if (file[k] !== undefined && !Array.isArray(file[k])) throw new Error(`"${k}" in the event must be a list, like ["${file[k]}"]`);
const site = (env.SITE_URL ?? file.site ?? "").replace(/\/$/, "");
const at = env.MOMENT_AT ?? file.moment?.at;
if (typeof at === "string" && Number.isNaN(Date.parse(at))) throw new Error(`The moment "${at}" is not a date. Write it like 2027-06-12T20:00:00+02:00`);
export const EVENT = {
  id: file.id ?? "party",
  name: env.PARTY_NAME ?? file.name ?? "Partysmith",
  tagline: env.PARTY_TAGLINE ?? file.tagline ?? "",
  langs: list(env.LANGS) ?? file.langs ?? LANGS,
  games: list(env.GAMES) ?? file.games ?? [],
  site,
  colors: { ...file.colors, ...(env.COLOR_BG ? { bg: env.COLOR_BG } : {}), ...(env.COLOR_ACCENT ? { accent: env.COLOR_ACCENT } : {}), ...(env.COLOR_INK ? { ink: env.COLOR_INK } : {}) },
  privacy: env.PRIVACY_URL ?? file.privacy ?? "",
  badge: env.BADGE ? env.BADGE !== "0" : file.badge ?? true,
  moment: at === undefined ? null : { at, before: file.moment?.before ?? 60, after: file.moment?.after ?? 60, soon: env.MOMENT_SOON ?? file.moment?.soon ?? "", title: env.MOMENT_TITLE ?? file.moment?.title ?? "", phones: file.moment?.phones ?? "" },
};
for (const l of EVENT.langs) if (!LANGS.includes(l)) throw new Error(`No texts for the language "${l}". There are: ${LANGS.join(", ")}. To add one, put engine/lang/${l}.json into the event folder`);

/** Days an evening is kept after the last activity. Promised on the evening page. */
export const KEEP_DAYS = Number(env.KEEP_DAYS ?? 3);
if (!(KEEP_DAYS > 0)) throw new Error(`KEEP_DAYS must be a number of days above 0, not "${env.KEEP_DAYS}"`);
/** When the next moment comes; 0 if the event has none. */
export const momentAt = (now: number): number => { const m = EVENT.moment; return !m ? 0 : typeof m.at === "string" ? Date.parse(m.at) : m.at(now); };

/** What the screens need to know. It goes into every page. */
export function setupOf(games: GameMeta[]): Setup {
  const { id, name, tagline, langs, colors, badge, privacy, moment: m } = EVENT;
  return { id, name, tagline, langs, colors, badge, privacy, games, keepDays: KEEP_DAYS, maxPlayers: MAX_PLAYERS, moment: m && { before: m.before, after: m.after, soon: m.soon, title: m.title, phones: m.phones } };
}
