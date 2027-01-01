// The texts of the screens in one language: the engine's, every game's, the event's own on top. English needs none.
import { join } from "node:path";
import { EVENT_DIR, gameIds, readJson, ROOT } from "./paths.ts";

/** Folders with a lang/ of their own. */
export const places = (): string[] => { const { own, base } = gameIds(); return ["engine", ...[...base, ...own].map((g) => `games/${g}`)]; };
export function texts(lang: string): Record<string, string> {
  const all: Record<string, string> = {};
  for (const dir of [ROOT, EVENT_DIR]) if (dir) for (const at of places()) Object.assign(all, readJson(join(dir, at, "lang", `${lang}.json`)));
  return all;
}
