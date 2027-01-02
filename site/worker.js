// The site is plain files on Cloudflare. Only the films pass through here: Safari asks for a film in pieces, and the file server alone always sends the whole.
export default {
  async fetch(req, env) {
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? ""), ask = new Request(req.url, { method: "GET" }), res = await env.ASSETS.fetch(ask);
    if (!res.ok) return res;
    const head = new Headers({ "content-type": res.headers.get("content-type") ?? "application/octet-stream", "cache-control": res.headers.get("cache-control")?.includes("immutable") ? res.headers.get("cache-control") : "public, max-age=86400, stale-while-revalidate=604800", "accept-ranges": "bytes", "x-content-type-options": "nosniff" }), tag = res.headers.get("etag");
    if (tag) head.set("etag", tag);
    if (tag && !range && req.headers.get("if-none-match")?.replace(/^W\//, "") === tag.replace(/^W\//, "")) return new Response(null, { status: 304, headers: head });
    const all = await res.arrayBuffer(), size = all.byteLength;
    let from = 0, to = size - 1;
    if (range && (range[1] || range[2])) {
      if (range[1]) { from = Number(range[1]); if (range[2]) to = Math.min(Number(range[2]), to); } else from = Math.max(0, size - Number(range[2]));
      if (from > to) { head.set("content-range", `bytes */${size}`); return new Response(null, { status: 416, headers: head }); }
      head.set("content-range", `bytes ${from}-${to}/${size}`);
    }
    head.set("content-length", String(to - from + 1));
    return new Response(req.method === "HEAD" ? null : all.slice(from, to + 1), { status: head.has("content-range") ? 206 : 200, headers: head });
  },
};
