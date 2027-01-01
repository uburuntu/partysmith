// The live line to TVs and phones. Every message is a full snapshot, so a lost one never matters.
import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";
import { room, soon } from "./hall.ts";
import { limited, visitor } from "./http.ts";
import type { Conn } from "./room.ts";

const MAX_BEHIND = 2_000_000; // bytes a stalled phone may owe us before we hang up; it reconnects to a fresh snapshot
const QUIET = 25_000, PING = 8_000;
// Far above what a party needs, and low enough that one visitor can't take the server from the others.
const MAX_LINES = 400; // open at once from one address: a whole venue may share it
const MAX_SCREENS = 12; // showing one room
const PER_SECOND = 40, BURST = 200; // messages of one phone; whoever sends more is cut off and comes back to a fresh snapshot
const lines = new Map<string, number>();
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024, perMessageDeflate: { threshold: 2048, serverNoContextTakeover: true, clientNoContextTakeover: true, zlibDeflateOptions: { level: 4, memLevel: 7 } } });
const alive = new WeakMap<WebSocket, number>();
export const sockets = () => wss.clients.size;

export function listen(server: Server) {
  server.on("upgrade", (req: IncomingMessage, sock: Duplex, head: Buffer) => {
    sock.on("error", () => sock.destroy());
    if (!req.url?.startsWith("/ws?")) return sock.destroy();
    const from = visitor(req), n = lines.get(from) ?? 0;
    if (n >= MAX_LINES) return sock.destroy();
    lines.set(from, n + 1);
    sock.once("close", () => { const left = (lines.get(from) ?? 1) - 1; if (left > 0) lines.set(from, left); else lines.delete(from); });
    const q = new URLSearchParams(req.url.slice(4));
    wss.handleUpgrade(req, sock, head, (ws) => { try { connect(ws, req, q); } catch (e) { console.error("connect failed", e); ws.close(); } });
  });
  setInterval(() => { for (const ws of wss.clients) if (Date.now() - (alive.get(ws) ?? 0) > QUIET) ws.terminate(); else ws.ping(); }, PING);
}

function connect(ws: WebSocket, req: IncomingMessage, q: URLSearchParams) {
  const here = room(q.get("room") ?? ""), tv = q.get("tv") === "1", player = here && !tv ? here.byToken(q.get("token") ?? "") : undefined;
  if (!here || (!tv && !player)) {
    // Codes could be guessed one by one, so wrong ones run out: past the limit the socket closes without an answer.
    if (!here && limited(req, "miss")) return ws.terminate();
    ws.send(JSON.stringify({ t: "gone", why: here ? "kicked" : "noroom" }));
    return ws.close();
  }
  if (!player && here.tvs.size >= MAX_SCREENS) return ws.terminate();
  const conn: Conn = { send: (s) => { if (ws.readyState !== ws.OPEN) return; if (ws.bufferedAmount > MAX_BEHIND) ws.terminate(); else ws.send(s); }, close: () => ws.close() };
  alive.set(ws, Date.now());
  if (player) here.attachPhone(player.id, conn); else here.attachTv(conn);
  here.flush();
  ws.on("pong", () => alive.set(ws, Date.now()));
  let credit = BURST, at = Date.now();
  ws.on("message", (raw) => {
    const now = Date.now(); alive.set(ws, now);
    credit = Math.min(BURST, credit + ((now - at) / 1000) * PER_SECOND) - 1; at = now;
    if (credit < 0) return ws.terminate();
    let m: any;
    try { m = JSON.parse(String(raw)); } catch { return; }
    try {
      if (m.t === "ping") return conn.send(JSON.stringify({ t: "pong", c: m.c, now: Date.now() }));
      if (m.t === "react") { if (player) here.react(player.id, Number(m.r), Number(m.k), Number(m.s)); }
      else if (m.t === "act" || m.t === "cmd") {
        const id = String(m.id).slice(0, 40);
        const err = here.seen(id) ? undefined : m.t === "act" ? (player ? here.act(player.id, String(m.key), m.a) : "late") : here.command(player?.id ?? null, m.c);
        conn.send(JSON.stringify({ t: "ack", id, ok: !err, err: err || undefined }));
      }
      soon(here);
    } catch (e) { console.error("message failed", e); }
  });
  const bye = () => { if (player) here.detachPhone(player.id, conn); else here.detachTv(conn); };
  ws.on("close", bye);
  ws.on("error", bye);
}
