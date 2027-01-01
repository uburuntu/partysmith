// The whole server: one process, one port, one database file.
import "./overlay.ts";
import { createServer } from "node:http";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { addresses } from "./address.ts";
import { api } from "./api.ts";
import { MAX_PLAYING, ORIGINS, PORT, VERSION } from "./config.ts";
import { EVENT } from "./event.ts";
import { playing, rooms, start, stop, store } from "./hall.ts";
import { json } from "./http.ts";
import { site } from "./site.ts";
import { listen, sockets } from "./sockets.ts";

const lag = monitorEventLoopDelay({ resolution: 20 }); lag.enable();
setInterval(() => lag.reset(), 300_000);
/** `playing` tells a deploy script whether a restart would interrupt anyone. */
const health = () => ({ ok: true, v: VERSION, rooms: store.count(), awake: rooms.size, live: [...rooms.values()].filter((r) => r.phones.size).length, playing: playing(), most: MAX_PLAYING, sockets: sockets(), lagP99: Math.round(lag.percentile(99) / 1e6), rssMb: Math.round(process.memoryUsage().rss / 1048576) });

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname), origin = req.headers.origin;
    if (origin && ORIGINS.includes(origin)) {
      res.setHeader("access-control-allow-origin", origin);
      res.setHeader("access-control-allow-headers", "content-type, authorization");
      res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
      res.setHeader("access-control-max-age", "86400");
      res.setHeader("vary", "origin");
    }
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "no-referrer");
    if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
    if (path === "/healthz") return json(res, 200, health());
    if (await api(req, res, path)) return;
    if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { err: "That doesn't work here" });
    site(req, res, path);
  } catch (e) {
    console.error("http", (e as Error).message);
    if (!res.headersSent) json(res, 400, { err: "Something went wrong. Try again" }); else res.end();
  }
});
listen(server);

let stopped = false;
const bye = () => { if (stopped) return; stopped = true; stop(); process.exit(0); };
process.on("SIGTERM", bye);
process.on("SIGINT", bye);
process.on("uncaughtException", (e) => {
  if ((e as { code?: string }).code === "EADDRINUSE") { console.error(`Port ${PORT} is taken, perhaps by this party in another window. Choose another: --port ${PORT + 3}`); process.exit(1); }
  console.error("uncaught", e);
});
process.on("unhandledRejection", (e) => console.error("unhandled", e));
start();
// A full hall connects in the same second, and the default queue of 511 would turn people away.
server.listen({ port: PORT, backlog: 8192 }, () => {
  const near = addresses();
  console.log(`${EVENT.name} is running.\n  Big screen: http://localhost:${PORT}/tv\n  Phones:     ${near.length ? `${near[0]} (same Wi-Fi, internet not needed)` : EVENT.site || `this computer's address, port ${PORT}`}`);
});
