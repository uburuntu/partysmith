// The texts of the games in the language of the room. They stay on the server: some of them are answers.
import { EVENT_DIR, readJson, ROOT } from "./paths.ts";
import { join } from "node:path";

type Json = Record<string, any>;
const cache = new Map<string, Json>();
/** How many lines at the start of a list are the event's own. They are played before ours. */
const own = new WeakMap<readonly unknown[], number>();
export const ownLines = (list: readonly unknown[]) => own.get(list) ?? 0;

/** With `"add": true` the event's lists go in front of ours; otherwise a list replaces ours. Fields the event doesn't mention stay. */
export function merge(base: Json | null, mine: Json | null): Json {
  if (!mine) return base ?? {};
  const { add, $schema, ...rest } = mine, out: Json = { ...base };
  for (const [k, v] of Object.entries(rest)) {
    if (add && Array.isArray(v) && Array.isArray(out[k])) { out[k] = [...v, ...out[k]]; own.set(out[k], v.length); } else out[k] = v;
  }
  return out;
}
/** `lang` without texts of its own gets English: better a familiar game in another language than none. */
export function content(game: string, lang: string): any {
  const key = `${game}/${lang}`, had = cache.get(key);
  if (had) return had;
  const file = (dir: string | null, l: string) => (dir ? readJson<Json>(join(dir, "games", game, "content", `${l}.json`)) : null);
  const base = file(ROOT, lang), mine = file(EVENT_DIR, lang);
  const c = merge(base ?? (mine && !mine.add ? null : file(ROOT, "en") ?? file(EVENT_DIR, "en")), mine);
  cache.set(key, c);
  return c;
}
