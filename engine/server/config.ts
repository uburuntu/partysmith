// Everything that can be set from the environment, apart from the event itself (event.ts). docs/settings.md explains each.
import { readFileSync } from "node:fs";
const env = process.env, int = (name: string, or: number) => { const x = Number(env[name] ?? or); if (!Number.isFinite(x)) throw new Error(`${name} must be a number, not "${env[name]}"`); return x; };

export const PORT = int("PORT", 8787);
export const DATA = env.DATA_DIR ?? "data";
export const DIST = env.DIST_DIR ?? "dist";
export const VERSION = env.VERSION ?? (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version as string);
/** Other sites allowed to call this server. Empty: only its own pages. */
export const ORIGINS = (env.ORIGINS ?? "").split(",").filter(Boolean);
/** Games running at the same time; 0 means no limit. A public server needs one. */
export const MAX_PLAYING = int("MAX_PLAYING", 0);
/** Rooms kept in the database. There are 900,000 codes, so guessing one stays hopeless. */
export const MAX_ROOMS = int("MAX_ROOMS", 6000);
const MIN = 60_000;
/** How often one address may do something: [times, within ms]. */
export const LIMITS = {
  create: [int("NEW_PER_HOUR", 60), 60 * MIN], miss: [60, 10 * MIN], photo: [240, 10 * MIN], evening: [240, 10 * MIN], oops: [30, 10 * MIN],
} as const satisfies Record<string, readonly [number, number]>;
