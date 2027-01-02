// Pages, pictures, sounds and texts. The build makes one shell per screen; what depends on the event is written in here, at start.
import type { IncomingMessage, ServerResponse } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, normalize } from "node:path";
import { DIST } from "./config.ts";
import { EVENT, LANGS, setupOf } from "./event.ts";
import { GAMES, IDS } from "./games.ts";
import { emoji } from "./emoji.ts";
import { file, json, text } from "./http.ts";
import { find, PAGES } from "./paths.ts";
import { texts } from "./texts.ts";
import { clipFile } from "./voice.ts";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** Address → name of the shell in DIST. */
const SHELLS: Record<string, string> = { "/": "phone", "/tv": "tv", "/evening": "evening", ...Object.fromEntries(PAGES.map((p) => [`/${p}`, p])) };
const setup = JSON.stringify(setupOf(IDS.map((id) => GAMES[id]))).replaceAll("<", "\\u003c");
const pages = new Map<string, string>();
/** What a browser says that is too old for our script, in every language of the party: see TOO_OLD in engine/build.ts. */
function tooOld(tv: boolean) {
  const all: Record<string, string[]> = {};
  for (const l of LANGS) { const have = l === "en" ? {} : texts(l), t = (x: string) => have[x] ?? x; all[l] = tv ? [t("This browser is too old for the big screen"), t("Connect a laptop to the TV with a cable and open this page there")] : [t("This browser is too old"), t("Update it, or open this page in another browser")]; }
  return JSON.stringify(all).replaceAll("<", "\\u003c");
}
for (const [path, name] of Object.entries(SHELLS)) {
  const f = join(DIST, `${name}.html`);
  if (!existsSync(f)) throw new Error(`There is no ${f}. Build the screens first: npx partysmith build`);
  const about = EVENT.tagline || "Party games on one big screen, phones are the controllers";
  pages.set(path, readFileSync(f, "utf8").replaceAll("%LANG%", EVENT.langs[0]).replaceAll("%NAME%", esc(EVENT.name)).replaceAll("%ABOUT%", esc(about)).replaceAll("%URL%", esc(EVENT.site + path)).replaceAll("%SITE%", esc(EVENT.site)).replace("%SETUP%", () => setup).replace("%OLD%", () => tooOld(name === "tv")));
}

export function site(req: IncomingMessage, res: ServerResponse, path: string) {
  const page = pages.get(path);
  if (page) { res.setHeader("x-frame-options", "SAMEORIGIN"); return text(req, res, ".html", "no-cache", `page ${path}`, () => Buffer.from(page)); }
  const lang = /^\/lang\/(\w+)\.json$/.exec(path)?.[1];
  if (lang && LANGS.includes(lang)) return text(req, res, ".json", "no-cache", `lang ${lang}`, () => Buffer.from(JSON.stringify(texts(lang))));
  const clip = /^\/audio\/voice\/([\w-]+\/\w+)\.mp3$/.exec(path)?.[1], voice = clip && clipFile(clip);
  if (voice) return file(req, res, voice, "public, max-age=31536000, immutable");
  const key = /^\/emoji\/([0-9a-f-]{2,90})\.webp$/.exec(path)?.[1], own = key && find(`public${path}`), pic = key && !own && emoji(key);
  if (pic) { res.writeHead(200, { "content-type": "image/webp", "content-length": pic.length, "cache-control": "public, max-age=31536000, immutable" }); return res.end(pic); }
  const safe = normalize(path);
  if (safe.includes("..")) return json(res, 400, { err: "Bad address" });
  // Built files, then the public folders: the event's picture at the same address wins over ours, a game keeps its own in games/<id>/public. One without pictures yet gets our party scene.
  const game = /^\/games\/([\w-]+)\/(.+)$/.exec(safe), built = join(DIST, safe);
  const at = safe.startsWith("/assets/") && existsSync(built) ? built : game ? find(`games/${game[1]}/public/${game[2]}`) ?? (/^(key|thumb)\.webp$/.test(game[2]) ? find(`engine/public/art/own-${game[2]}`) : null) : find(`public${safe}`) ?? find(`engine/public${safe}`);
  if (!at || !statSync(at).isFile()) return json(res, 404, { err: "Not found" });
  // Built files carry a hash in their names. Everything else can be replaced by a party, so browsers ask again, and mostly hear "you have it".
  return file(req, res, at, safe.startsWith("/assets/") ? "public, max-age=31536000, immutable" : safe.startsWith("/fonts/") ? "public, max-age=604800, stale-while-revalidate=2592000" : "public, max-age=3600, stale-while-revalidate=604800");
}
