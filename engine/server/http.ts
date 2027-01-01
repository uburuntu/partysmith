// Small helpers for plain HTTP: answers, bodies, files and rate limits.
import type { IncomingMessage, ServerResponse } from "node:http";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, statSync } from "node:fs";
import { BlockList, isIPv6 } from "node:net";
import { extname } from "node:path";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { LIMITS } from "./config.ts";

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".mp4": "video/mp4", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };

export function json(res: ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
/** Texts are squeezed once and kept: a phone on a train gets a quarter of the bytes. */
const small = new Map<string, { tag: string; br: Buffer; gzip: Buffer; plain: Buffer }>();
function squeeze(key: string, make: () => Buffer) {
  let x = small.get(key);
  if (!x) { const plain = make(); small.set(key, (x = { plain, tag: `"${createHash("sha256").update(plain).digest("base64url").slice(0, 16)}"`, br: brotliCompressSync(plain, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gzip: gzipSync(plain) })); }
  return x;
}
/** Has the browser got exactly this already? Proxies may mark a tag as weak, which is fine here. */
const same = (req: IncomingMessage, tag: string) => (req.headers["if-none-match"] ?? "").split(",").some((t) => t.trim().replace(/^W\//, "") === tag);
/** Sends a text, squeezed if the browser can read that. `key` must change whenever the text does. */
export function text(req: IncomingMessage, res: ServerResponse, type: string, cache: string, key: string, make: () => Buffer) {
  const x = squeeze(key, make), can = String(req.headers["accept-encoding"] ?? ""), how = /\bbr\b/.test(can) ? "br" : /\bgzip\b/.test(can) ? "gzip" : "plain";
  const head = { "content-type": TYPES[type], "cache-control": cache, etag: x.tag, vary: "accept-encoding" };
  if (same(req, x.tag)) { res.writeHead(304, head); return res.end(); }
  res.writeHead(200, { ...head, "content-length": x[how].length, ...(how === "plain" ? {} : { "content-encoding": how }) });
  res.end(req.method === "HEAD" ? undefined : x[how]);
}
export function body(req: IncomingMessage, max: number): Promise<Buffer> {
  return new Promise((ok, bad) => {
    const parts: Buffer[] = [];
    let n = 0;
    req.on("data", (b: Buffer) => { n += b.length; if (n > max) { bad(new Error("too big")); req.destroy(); } else parts.push(b); });
    req.on("end", () => ok(Buffer.concat(parts)));
    req.on("error", bad);
  });
}
/** Sends a file, or the part of it the browser asked for: Safari wants ranges for sound and video. */
export function file(req: IncomingMessage, res: ServerResponse, path: string, cache: string) {
  const { size, mtimeMs } = statSync(path), ext = extname(path);
  if (/^\.(js|css|svg|json|txt|webmanifest)$/.test(ext)) return text(req, res, ext, cache, `${path} ${mtimeMs} ${size}`, () => readFileSync(path));
  const tag = `"${size.toString(36)}-${Math.round(mtimeMs).toString(36)}"`, head = { "content-type": TYPES[ext] ?? "application/octet-stream", "cache-control": cache, "accept-ranges": "bytes", etag: tag };
  if (!req.headers.range && same(req, tag)) { res.writeHead(304, head); return res.end(); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? ""), from = m ? Number(m[1]) : 0, to = m?.[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m && from > to) { res.writeHead(416, { "content-range": `bytes */${size}` }); return res.end(); }
  res.writeHead(m ? 206 : 200, { ...head, "content-length": to - from + 1, ...(m ? { "content-range": `bytes ${from}-${to}/${size}` } : {}) });
  if (req.method === "HEAD") return res.end();
  createReadStream(path, { start: from, end: to }).pipe(res);
}

// ---------- rate limits: a whole party shares one address, so these are generous ----------
const hits = new Map<string, { n: number; till: number }>();
const INSIDE = /^(::1$|f[cd]|fe80|(::ffff:)?(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.))/;
/** Cloudflare's own addresses, from https://www.cloudflare.com/ips/ (1 January 2027). They change about once in years. */
const CLOUDFLARE = new BlockList();
for (const net of "173.245.48.0/20 103.21.244.0/22 103.22.200.0/22 103.31.4.0/22 141.101.64.0/18 108.162.192.0/18 190.93.240.0/20 188.114.96.0/20 197.234.240.0/22 198.41.128.0/17 162.158.0.0/15 104.16.0.0/13 104.24.0.0/14 172.64.0.0/13 131.0.72.0/22 2400:cb00::/32 2606:4700::/32 2803:f800::/32 2405:b500::/32 2405:8100::/32 2a06:98c0::/29 2c0f:f248::/32".split(" ")) {
  const [at, bits] = net.split("/"); CLOUDFLARE.addSubnet(at, Number(bits), isIPv6(at) ? "ipv6" : "ipv4");
}
/**
 * Who is asking. Headers can be written by anybody, so only a proxy next to us is believed, and only the address it added itself: the last one.
 * If that one is Cloudflare, the visitor is in Cloudflare's header. Whoever comes past Cloudflare can't use that trick, because their address isn't Cloudflare's.
 */
export function asker(remote: string, forwarded: string | undefined, cloudflare?: string): string {
  const last = forwarded && INSIDE.test(remote) ? forwarded.split(",").at(-1)!.trim() : remote, ip = last.replace(/^::ffff:/, "");
  return cloudflare && CLOUDFLARE.check(ip, isIPv6(ip) ? "ipv6" : "ipv4") ? cloudflare.trim() : last;
}
/** One home has one IPv4 address, but billions of IPv6 ones that share the first half. So a visitor is counted by that half. */
export function household(ip: string): string {
  if (!isIPv6(ip) || /^::ffff:\d+\./i.test(ip)) return ip;
  const [head, tail] = ip.split("::"), a = head.split(":").filter(Boolean), b = (tail ?? "").split(":").filter(Boolean);
  const all = tail === undefined ? a : [...a, ...Array<string>(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return `${all.slice(0, 4).map((x) => parseInt(x, 16).toString(16)).join(":")}::/64`;
}
export const visitor = (req: IncomingMessage) => household(asker(req.socket.remoteAddress ?? "", req.headers["x-forwarded-for"]?.toString(), req.headers["cf-connecting-ip"]?.toString()));
export function limited(req: IncomingMessage, what: keyof typeof LIMITS): boolean {
  const [max, windowMs] = LIMITS[what], k = `${what} ${visitor(req)}`, now = Date.now(), h = hits.get(k);
  if (!h || now > h.till) { hits.set(k, { n: 1, till: now + windowMs }); return false; }
  return ++h.n > max;
}
setInterval(() => { const now = Date.now(); for (const [k, h] of hits) if (now > h.till) hits.delete(k); }, 60_000).unref();
