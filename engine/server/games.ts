// The games on offer, found in the folders games/<id>/ of the package and of the event.
import "./overlay.ts";
import type { GameMeta } from "../shared/types.ts";
import type { GameDef } from "./kit.ts";
import { EVENT } from "./event.ts";
import { find, gameIds } from "./paths.ts";
import { pathToFileURL } from "node:url";

const load = async (id: string, file: string) => { const path = find(`games/${id}/${file}`); if (!path) throw new Error(`games/${id} has no ${file}`); return (await import(pathToFileURL(path).href)).default; };
const { own, base } = gameIds(), known = [...own, ...base];
for (const id of EVENT.games) if (!known.includes(id)) throw new Error(`The event asks for the game "${id}", but there is no folder games/${id}. Known games: ${known.join(", ")}`);
/** In the order they are shown. */
export const IDS: string[] = [...own.filter((id) => !EVENT.games.includes(id)), ...(EVENT.games.length ? EVENT.games : ORDER(base))];
export const DEFS: Record<string, GameDef> = {};
export const GAMES: Record<string, GameMeta> = {};
for (const id of IDS) { DEFS[id] = await load(id, "game.ts"); GAMES[id] = { id, ...(await load(id, "meta.ts")) }; }

/** Easiest to explain first: whoever has never played picks from the top. */
function ORDER(ids: string[]): string[] {
  const first = ["punchline", "broken-telephone", "charades", "bad-art", "fib", "top-answers", "which-one-of-us", "impostor", "great-minds", "same-wavelength", "twelve-strikes", "thumb-olympics"];
  return [...first.filter((id) => ids.includes(id)), ...ids.filter((id) => !first.includes(id))];
}
