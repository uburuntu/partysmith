// Where things are. An event folder mirrors ours: a file at the same path in it wins over the one in the package.
// That one rule covers texts, pictures, voices, games, screens and the engine itself.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
/** The event's folder, or null for the plain twelve games. */
export const EVENT_DIR: string | null = process.env.EVENT ? resolve(process.env.EVENT) : null;

/** The event's file if it has one, otherwise ours, otherwise null. `path` is relative to the package. */
export function find(path: string): string | null {
  for (const dir of [EVENT_DIR, ROOT]) if (dir && existsSync(join(dir, path))) return join(dir, path);
  return null;
}
export function readJson<T>(path: string | null): T | null {
  if (!path || !existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, "utf8")) as T; } catch (e) { throw new Error(`${path} is not valid JSON: ${(e as Error).message.replace(/\s*is not valid JSON$/, "")}`); }
}
/** Ids of all games: the event's own first, then ours. */
export function gameIds(): { own: string[]; base: string[] } {
  const ids = (dir: string | null) => (dir && existsSync(join(dir, "games")) ? readdirSync(join(dir, "games"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []);
  const base = ids(ROOT).filter((g) => existsSync(join(ROOT, "games", g, "game.ts")));
  // A folder that only changes the texts of one of our games has no game.ts.
  return { own: ids(EVENT_DIR).filter((g) => !base.includes(g) && existsSync(join(EVENT_DIR!, "games", g, "game.ts"))), base };
}

/** An event's own pages: pages/<name>.tsx is served at /<name>. */
export const PAGES: string[] = EVENT_DIR && existsSync(join(EVENT_DIR, "pages")) ? readdirSync(join(EVENT_DIR, "pages")).flatMap((f) => /^([a-z][\w-]*)\.tsx$/.exec(f)?.[1] ?? []) : [];
