import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import WebSocket from "ws";
import { isPhoto, PHOTO_BYTES } from "../engine/server/photo.ts";
import { Store } from "../engine/server/store.ts";
import { Room } from "../engine/server/room.ts";
import { BOTS } from "./bots.ts";
import { simulate } from "./sim.ts";
const dir = () => mkdtempSync(join(tmpdir(), "elka-"));

test("store: a played room comes back the same, its games are logged once", () => {
  const d = dir(), st = simulate({ game: "twelve-strikes", n: 3, bot: BOTS["twelve-strikes"] }).st, a = new Store(d);
  assert.equal(a.save(st), 1); assert.equal(a.save(st), 1); a.close();
  const b = new Store(d); assert.deepEqual(b.load(st.code), JSON.parse(JSON.stringify(st))); assert.equal(b.load("0000"), undefined); b.close();
  const log = new DatabaseSync(join(d, "rooms.sqlite")).prepare("SELECT * FROM results").all(); assert.equal(log.length, 1); assert.equal(log[0].game, "twelve-strikes"); assert.equal(log[0].people, st.history[0].places.length);
  rmSync(d, { recursive: true });
});
test("store: a forgotten room leaves a count, and no code", () => {
  const d = dir(), st = simulate({ game: "twelve-strikes", n: 3, bot: BOTS["twelve-strikes"] }).st, a = new Store(d); a.save(st); a.forget(st.code); a.close();
  const log = new DatabaseSync(join(d, "rooms.sqlite")).prepare("SELECT * FROM results").all(); assert.equal(log.length, 1); assert.notEqual(log[0].room, st.code); assert.equal(JSON.stringify(log).includes(st.code), false);
  rmSync(d, { recursive: true });
});
test("store: a failed batch leaves nothing behind", () => {
  const d = dir(), s = new Store(d); assert.throws(() => s.batch(() => { s.save(Room.create("1234", 1, "ru")); throw new Error("x"); })); assert.equal(s.count(), 0); s.batch(() => s.save(Room.create("1234", 1, "ru"))); assert.equal(s.count(), 1); s.close(); rmSync(d, { recursive: true });
});
test("store: old and empty rooms go first, photos go with them", () => {
  const d = dir(), s = new Store(d), put = (code: string, t: number, people: number) => { const st = Room.create(code, t, "ru"); if (people) new Room(st, () => t).join("Аня", 1); s.save(st); };
  put("1111", 10, 0); put("2222", 10, 1); put("3333", 50, 0); put("4444", 90, 1); s.putPhoto("2222-a.jpg", new Uint8Array([1, 2]));
  assert.deepEqual(s.expired(20, 5), ["1111"]); assert.deepEqual(s.idle(80, 9), ["1111", "3333", "2222"]);
  assert.deepEqual([...s.photo("2222-a.jpg")!], [1, 2]); s.forget("2222"); assert.equal(s.photo("2222-a.jpg"), undefined); assert(!s.has("2222")); s.close(); rmSync(d, { recursive: true });
});
test("what goes over the wire equals the view", () => {
  simulate({ game: "broken-telephone", n: 5, seed: 3, bot: BOTS["broken-telephone"], onStep(r) {
    const got = new Map<string | null, string>(), c = (id: string | null) => ({ send: (s: string) => void got.set(id, s), close() {} });
    const tv = c(null), id = r.st.players[0].id, mine = c(id), old = r.phones.get(id); r.tvs.add(tv); r.phones.set(id, mine); r.dirty = true; r.flush(); r.tvs.delete(tv); if (old) r.phones.set(id, old); else r.phones.delete(id);
    for (const p of [null, id]) assert.deepEqual(JSON.parse(got.get(p)!), JSON.parse(JSON.stringify({ t: "state", s: r.view(p) })));
  } });
});
/** The header of a JPEG, which is all the server reads of it. */
const jpeg = (w: number, h: number) => [0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0];
test("a guest's picture is a small JPEG and nothing else", () => {
  const ok = (b: number[], pad = 0) => isPhoto(Uint8Array.from([...b, ...Array(pad).fill(0)]));
  assert(ok(jpeg(512, 512))); assert(ok(jpeg(512, 512), 300_000)); assert(ok(jpeg(200, 100)));
  assert(!ok(jpeg(513, 512))); assert(!ok(jpeg(512, 4000))); assert(!ok(jpeg(0, 0))); assert(!ok(jpeg(512, 512), PHOTO_BYTES));
  assert(!ok([0xff, 0xd8, 0xff, 7])); assert(!ok([0xff, 0xd8, 0xff, 0xda, 0, 2, 0, 0, 0, 0, 0, 0])); assert(!ok([0x89, 0x50, 0x4e, 0x47])); assert(!ok([])); assert(!ok([0xff, 0xd8, ...Array(50).fill(0xff)]));
});

test("server: sockets find their room, a restart keeps rooms, seats and photos", async () => {
  const d = dir(), DIST_DIR = join(d, "dist"), port = 18000 + Math.floor(Math.random() * 20000), U = `http://127.0.0.1:${port}`, sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const up = async () => { const p = spawn(process.execPath, ["engine/server/index.ts"], { env: { ...process.env, PORT: String(port), DATA_DIR: d, DIST_DIR }, stdio: "ignore" }); for (let i = 0; i < 100; i++) { try { if ((await fetch(U + "/healthz")).ok) return p; } catch { /* not yet */ } await sleep(100); } throw new Error("did not start"); };
  const down = (p: Awaited<ReturnType<typeof up>>) => new Promise((ok) => { if (p.exitCode !== null) return ok(0); p.on("exit", ok); p.kill("SIGTERM"); });
  const post = async (path: string, body?: unknown) => (await fetch(U + path, { method: "POST", body: body ? JSON.stringify(body) : undefined })).json() as Promise<any>;
  const listen = (q: string) => new Promise<{ ws: WebSocket; s: any }>((ok, bad) => { const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?${q}`), o = { ws, s: null as any }; ws.on("message", (m) => { const x = JSON.parse(String(m)); if (x.t === "state") { o.s = x.s; ok(o); } }); ws.on("error", bad); });
  execFileSync(process.execPath, ["bin/partysmith.js", "build"], { env: { ...process.env, DIST_DIR }, stdio: "ignore" });
  let p = await up();
  try {
    const rooms = []; for (let i = 0; i < 6; i++) { const { code } = await post("/api/rooms"); rooms.push({ code, ...(await post(`/api/rooms/${code}/join`, { name: "Аня " + i, char: 1 })) }); }
    assert.equal(new Set(rooms.map((r) => r.code)).size, 6);
    const { url } = await (await fetch(`${U}/api/rooms/${rooms[0].code}/photo`, { method: "POST", headers: { authorization: "Bearer " + rooms[0].token }, body: new Uint8Array(jpeg(512, 512)) })).json() as any;
    for (const [i, r] of rooms.entries()) { const tv = await listen(`room=${r.code}&tv=1`), ph = await listen(`room=${r.code}&token=${r.token}`); assert.equal(ph.s.you, r.id); assert.equal(tv.s.players[0].name, "Аня " + i); ph.ws.send(JSON.stringify({ t: "cmd", id: "1", c: { c: "start", game: "twelve-strikes" } })); await sleep(300); assert.equal(tv.s.screen, "game"); tv.ws.close(); ph.ws.close(); }
    await down(p); p = await up();
    for (const [i, r] of rooms.entries()) assert.equal((await (await fetch(`${U}/api/rooms/${r.code}`)).json() as any).players[0].name, "Аня " + i);
    const back = await listen(`room=${rooms[3].code}&token=${rooms[3].token}`); assert.equal(back.s.game.id, "twelve-strikes"); back.ws.close();
    assert.deepEqual([...new Uint8Array(await (await fetch(U + url)).arrayBuffer())], jpeg(512, 512));
  } finally { await down(p); rmSync(d, { recursive: true }); }
});

test("a saved room whose game is gone opens in the lobby", () => {
  const st = structuredClone(simulate({ game: "fib", n: 4, bot: BOTS.fib }).st); st.screen = "game"; st.paused = "host"; const stars = { ...st.stars };
  st.game = { id: "no-such-game", phase: "write" } as any; st.history[0].game = "no-such-game";
  const r = new Room(st); r.view(null);
  assert.equal(r.st.screen, "lobby"); assert.equal(r.st.game, null); assert.equal(r.st.paused, null); assert.deepEqual(r.st.stars, stars);
});

test("server: a reported room is deleted at once, and only from this computer", async () => {
  const d = dir(), DIST_DIR = join(d, "dist"), port = 18000 + Math.floor(Math.random() * 20000), U = `http://127.0.0.1:${port}`, env = { ...process.env, PORT: String(port), DATA_DIR: d, DIST_DIR }, sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  execFileSync(process.execPath, ["bin/partysmith.js", "build"], { env, stdio: "ignore" });
  const p = spawn(process.execPath, ["engine/server/index.ts"], { env, stdio: "ignore" }); for (let i = 0; i < 100; i++) { try { if ((await fetch(U + "/healthz")).ok) break; } catch { await sleep(100); } }
  try {
    const { code } = await (await fetch(U + "/api/rooms", { method: "POST" })).json() as any, me = await (await fetch(`${U}/api/rooms/${code}/join`, { method: "POST", body: JSON.stringify({ name: "Ann" }) })).json() as any;
    const said: any[] = [], ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=${code}&token=${me.token}`); ws.on("message", (m) => said.push(JSON.parse(String(m)))); await new Promise((ok) => ws.on("open", ok));
    const ask = (headers: Record<string, string>) => fetch(U + "/api/forget", { method: "POST", headers, body: JSON.stringify({ code }) });
    assert.equal((await ask({})).status, 404); assert.equal((await ask({ "x-partysmith": "1", "x-forwarded-for": "1.1.1.1" })).status, 404); assert.equal((await fetch(`${U}/api/rooms/${code}`)).status, 200);
    assert.match(execFileSync(process.execPath, ["bin/partysmith.js", "forget", `${code.slice(0, 3)} ${code.slice(3)}`], { env, encoding: "utf8" }), /are deleted/);
    await sleep(1500); assert.equal((await fetch(`${U}/api/rooms/${code}`)).status, 404); assert.deepEqual(said.at(-1), { t: "gone", why: "noroom" });
  } finally { p.kill("SIGTERM"); await new Promise((ok) => p.on("exit", ok)); rmSync(d, { recursive: true }); }
});
