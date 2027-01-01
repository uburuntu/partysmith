// Many families at once, over real sockets: node tools/load.ts URL [--rooms 20] [--players 7] [--secs 60] [--host NAME]
// Never aim it at production during a party: it creates rooms and counts against the rate limits.
import WebSocket from "ws";
import { request as h } from "node:http"; import { request as hs } from "node:https";
import { BOTS } from "../test/bots.ts";
const arg = (k: string, d: string) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const U = new URL(process.argv[2]), ROOMS = +arg("rooms", "20"), N = +arg("players", "7"), SECS = +arg("secs", "60"), HOST = arg("host", U.host);
const acks: number[] = [], pings: number[] = [], sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const IDS = Object.keys(BOTS);
let bytes = 0, msgs = 0, refused = 0, lost = 0, games = 0, stop = false; const errors = new Map<string, number>(), oops = (e: string) => errors.set(e, (errors.get(e) ?? 0) + 1);
const head = (i: number) => ({ host: HOST, "x-forwarded-for": `10.9.${i >> 8}.${i & 255}` });
const post = (path: string, i: number, body: unknown) => new Promise<any>((ok, bad) => { const r = (U.protocol === "https:" ? hs : h)({ hostname: U.hostname, port: U.port || undefined, path, method: "POST", headers: head(i), rejectUnauthorized: false, servername: HOST } as any, (res) => { let s = ""; res.on("data", (d) => (s += d)); res.on("end", () => (res.statusCode === 200 ? ok(JSON.parse(s)) : bad(new Error(res.statusCode + " " + s)))); }); r.on("error", bad); r.end(JSON.stringify(body)); });
// A real drawing is far heavier than the simulator's single line.
const scribble = () => Array.from({ length: 40 }, () => ({ c: "#1d1d2b", w: 16, p: Array.from({ length: 80 }, () => Math.floor(Math.random() * 1000)) }));

class Client {
  s: any; wait = new Map<string, number>(); q = 0; ws!: WebSocket;
  i: number; query: string;
  constructor(i: number, query: string) { this.i = i; this.query = query; this.open(); setInterval(() => this.ws.readyState === 1 && this.ws.send(JSON.stringify({ t: "ping", c: performance.now() })), 3000).unref(); }
  open() { const { i, query } = this;
    this.ws = new WebSocket(`${U.protocol === "https:" ? "wss" : "ws"}://${U.host}/ws?${query}`, { headers: head(i), rejectUnauthorized: false, servername: HOST } as any);
    this.ws.on("message", (raw) => { const t = String(raw); bytes += t.length; msgs++; const m = JSON.parse(t);
      if (m.t === "state") { this.s = m.s; } else if (m.t === "pong") pings.push(performance.now() - m.c);
      else if (m.t === "ack") { acks.push(performance.now() - this.wait.get(m.id)!); this.wait.delete(m.id); if (!m.ok) refused++; } else oops("gone " + m.why); });
    this.ws.on("error", (e) => oops(e.message)); this.ws.on("close", () => { if (!stop) { lost++; setTimeout(() => this.open(), 500 + Math.random() * 1500); } });
  }
  send(m: any) { if (this.ws.readyState !== 1) return; const id = `${++this.q}`; this.wait.set(id, performance.now()); this.ws.send(JSON.stringify({ ...m, id })); }
}
async function family(i: number) {
  const { code } = await post("/api/rooms", i, {});
  const tv = new Client(i, `room=${code}&tv=1`);
  const phones: Client[] = []; for (let p = 0; p < N; p++) { const { token } = await post(`/api/rooms/${code}/join`, i, { name: "Игрок " + (p + 1), char: p }); phones.push(new Client(i, `room=${code}&token=${token}`)); }
  await sleep(1500); let next = i;
  while (!stop) {
    await sleep(400 + Math.random() * 200);
    if (!tv.s) continue;
    if (tv.s.screen !== "game") { tv.send({ t: "cmd", c: { c: "start", game: IDS[next++ % IDS.length] } }); games++; await sleep(1000); continue; }
    for (const p of phones) { const g = p.s?.game; if (!g?.v || !g.waiting.includes(p.s.you) || Math.random() < 0.6) continue;
      let a: any = BOTS[g.id as keyof typeof BOTS](g.v, p.s.you, p.s, Math.random); if (a?.k === "draft" || a?.k === "send") if (g.v.kind === "draw") a = { ...a, s: scribble() };
      if (a) { p.send({ t: "act", key: g.key, a }); } }
    if (Math.random() < 0.3 && phones[0].ws.readyState === 1) phones[0].ws.send(JSON.stringify({ t: "react", r: 1 }));
  }
  await sleep(700); unanswered += [tv, ...phones].reduce((n, c) => n + c.wait.size, 0); for (const c of [tv, ...phones]) c.ws.close();
}
let unanswered = 0;
const pc = (a: number[]) => { a.sort((x, y) => x - y); const f = (q: number) => +(a[Math.min(a.length - 1, Math.floor(a.length * q))] ?? 0).toFixed(1); return { n: a.length, p50: f(0.5), p95: f(0.95), p99: f(0.99), max: f(1) }; };
const all = Promise.all(Array.from({ length: ROOMS }, async (_, i) => { await sleep(i * +arg("ramp", "20")); await family(i).catch((e) => oops("family: " + e.message)); }));
setTimeout(() => (stop = true), SECS * 1000); await all;
console.log(JSON.stringify({ rooms: ROOMS, sockets: ROOMS * (N + 1), secs: SECS, games, "ack ms": pc(acks), "ping ms": pc(pings), "msg/s": Math.round(msgs / SECS), "KB/s": Math.round(bytes / SECS / 1024), refused, unanswered, lost, errors: Object.fromEntries(errors) }));
process.exit(0);
