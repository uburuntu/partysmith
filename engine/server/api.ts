// The few things that go over plain HTTP: opening a room, taking a seat, photos, drawings and the evening page.
// Errors are English texts, translated by the screens.
import { randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { msg } from "../shared/msg.ts";
import type { Evening } from "../shared/types.ts";
import { addresses } from "./address.ts";
import { KEEP_DAYS } from "./event.ts";
import { DEFS } from "./games.ts";
import { erase, open, room, save, store } from "./hall.ts";
import { body, json, limited } from "./http.ts";

const JPEG = [0xff, 0xd8, 0xff];
/** Asked on this very computer, not through a proxy. */
const local = (req: IncomingMessage) => /^(localhost|127\.|\[::1\])/.test(req.headers.host ?? "") && /^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress ?? "") && !req.headers["x-forwarded-for"];
/** Answers an /api/ or /photo/ address. Returns false if it isn't one. */
export async function api(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  const no = (code: number, err: ReturnType<typeof msg>) => { json(res, code, { err }); return true; }, yes = (x: unknown) => { json(res, 200, x); return true; };
  const read = async (max: number) => JSON.parse((await body(req, max)).toString() || "{}");

  // Browsers report their crashes here: nobody opens a console on a TV.
  if (path === "/api/oops" && req.method === "POST") {
    if (limited(req, "oops")) return no(429, "");
    const b = await read(4000);
    console.error("client", String(b.where).slice(0, 20), JSON.stringify(String(b.m).slice(0, 1200)), JSON.stringify(String(b.ua).slice(0, 200)));
    return yes({ ok: true });
  }
  if (path === "/api/time") return yes({ now: Date.now() });
  // Only a screen opened on this very computer needs it; nobody else learns our inner address.
  if (path === "/api/address") return yes({ list: local(req) ? addresses() : [] });
  // For `partysmith forget`. A web page open on this computer can't send the header without asking first, and is refused.
  if (path === "/api/forget" && req.method === "POST" && local(req) && req.headers["x-partysmith"]) {
    const b = await read(200), code = b.page ? store.pageOf(String(b.page)) : String(b.code);
    return yes({ gone: !!code && erase(code) });
  }
  if (path === "/api/rooms" && req.method === "POST") {
    if (limited(req, "create")) return no(429, msg("Too many new rooms. Wait a little"));
    const b = await read(200).catch(() => ({})), r = open(String(b.lang), /Headless|^$/.test(String(req.headers["user-agent"] ?? "")));
    return r ? yes({ code: r.st.code }) : no(503, msg("Every room is taken right now. Try again a little later"));
  }
  const m = /^\/api\/rooms\/(\d{4}|\d{6})(?:\/(\w+)(?:\/([\w.-]+))?)?$/.exec(path);
  if (m) {
    const [, code, what, id = ""] = m, r = room(code);
    if (!r) return limited(req, "miss") ? no(429, msg("Too many tries. Wait a little")) : no(404, msg("No such room. Check the code on the screen"));
    if (!what && req.method === "GET") return yes(r.joinInfo());
    if (what === "blob" && req.method === "GET") { const g = r.st.game, b = g?.s && DEFS[g.id].blob?.(g.s, id); return b ? yes(b) : no(404, msg("No such drawing")); }
    if (req.method !== "POST") return no(405, msg("That doesn't work here"));
    if (what === "join" || what === "reclaim") {
      const b = await read(2000), p = what === "join" ? r.join(b.name, b.char, b.key) : r.reclaim(String(b.id));
      if ("err" in p) return no(409, p.err);
      save([r]);
      return yes({ id: p.id, token: p.token });
    }
    if (what === "photo") {
      const p = r.byToken(String(req.headers.authorization ?? "").replace(/^Bearer /, ""));
      if (!p) return no(401, msg("Join the room first"));
      if (limited(req, "photo")) return no(429, msg("Too many photos. Wait a little"));
      const img = await body(req, 800_000);
      if (JPEG.some((x, i) => img[i] !== x)) return no(415, msg("Couldn't read that photo"));
      const name = `${code}-${randomBytes(9).toString("hex")}.jpg`;
      store.putPhoto(name, img);
      if (p.avatar.kind === "photo") store.dropPhoto(p.avatar.url.split("/").pop()!);
      p.avatar = { kind: "photo", url: `/photo/${name}` };
      r.touch(); save([r]);
      return yes({ url: p.avatar.url });
    }
    return no(404, msg("Not found"));
  }
  // The evening page. The secret is 128 random bits and never appears in a search engine, a listing or a log of page addresses.
  const ev = /^\/api\/evening\/([\w-]{22})$/.exec(path);
  if (ev && req.method === "GET") {
    if (limited(req, "evening")) return no(429, msg("Too many requests. Wait a little"));
    const code = store.pageOf(ev[1]), st = code ? room(code)?.st : undefined;
    if (!code || !st) return limited(req, "miss") ? no(429, msg("Too many tries. Wait a little")) : no(404, msg("This page is gone. Evenings are kept for {n} {n|day|days}", { n: KEEP_DAYS }));
    const seen = new Set(st.history.flatMap((h) => h.places.map((p) => p.pid)));
    res.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
    return yes({
      at: st.createdAt, until: st.touchedAt + KEEP_DAYS * 86400_000, lang: st.lang, stars: st.stars, history: st.history, keeps: store.keeps(code),
      players: st.players.filter((p) => seen.has(p.id)).map(({ id, name, avatar, color }) => ({ id, name, avatar, color })),
    } satisfies Evening);
  }
  const photo = /^\/photo\/((?:\d{4}|\d{6})-[0-9a-f]{18}\.jpg)$/.exec(path);
  if (photo) {
    const f = store.photo(photo[1]);
    if (!f) return no(404, msg("No such photo"));
    res.writeHead(200, { "content-type": "image/jpeg", "content-length": f.length, "cache-control": "private, max-age=604800, immutable" });
    res.end(f);
    return true;
  }
  return path.startsWith("/api/") ? no(404, msg("Not found")) : false;
}
