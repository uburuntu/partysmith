import test from "node:test";
import assert from "node:assert/strict";
import { seat } from "./sim.ts";
import { Room } from "../engine/server/room.ts";
test("two parties at once don't touch each other", () => {
  let now = Date.UTC(2026, 11, 20, 12);
  const mk = (code: string) => { const r = new Room(Room.create(code, now, "ru"), () => now); r.attachTv({ send() {}, close() {} }); const ids = ["А", "Б", "В"].map((n) => { const p = seat(r, n, 1); r.attachPhone(p.id, { send() {}, close() {} }); return p; }); return { r, ids }; };
  const a = mk("1111"), b = mk("2222"), before = JSON.stringify(b.r.st);
  assert.equal(b.r.byToken(a.ids[0].token), undefined, "a seat works only in its own room");
  a.r.command(null, { c: "start", game: "twelve-strikes" });
  for (let i = 0; i < 400; i++) { now += 500; a.r.tick(); }
  assert.equal(a.r.st.screen === "lobby", false);
  assert.equal(JSON.stringify(b.r.st), before);
});
test("a room whose game breaks can be rescued without losing people", () => {
  const r = new Room(Room.create("3333", 1, "ru"), () => Date.UTC(2026, 11, 20, 12)); r.attachTv({ send() {}, close() {} });
  for (const n of ["А", "Б"]) { const p = seat(r, n, 1); r.attachPhone(p.id, { send() {}, close() {} }); }
  r.command(null, { c: "start", game: "fib" }); r.command(null, { c: "skip" });
  r.st.game!.s.facts = [99999]; r.st.game!.s.i = 0; r.dirty = true;
  assert.throws(() => r.flush());
  r.rescue(); r.dirty = true; r.flush();
  assert.equal(r.st.screen, "podium"); assert.equal(r.active().length, 2);
});
test("a double tap on Next skips one step, not two", () => {
  const r = new Room(Room.create("4444", 1, "ru"), () => Date.UTC(2026, 11, 20, 12)); r.attachTv({ send() {}, close() {} });
  for (const n of ["А", "Б", "В"]) { const p = seat(r, n, 1); r.attachPhone(p.id, { send() {}, close() {} }); }
  r.command(null, { c: "start", game: "bad-art" }); const key = r.view(null).game!.key;
  r.command(null, { c: "skip", key }); r.command(null, { c: "skip", key });
  assert.equal(r.st.game?.phase, "draw");
});

test("a repeated join request gets the same seat, a stranger with the same name does not", () => {
  const r = new Room(Room.create("5555", 1, "ru"), () => 1), a = r.join("Аня", 1, "abcdefabcdef"), b = r.join("Аня", 1, "abcdefabcdef");
  assert(!("err" in a) && a === b); assert("err" in r.join("Аня", 1, "zzzzzzzzzzzz")); assert("err" in r.join("Аня", 1)); assert.equal(r.active().length, 1);
});

test("the host can hand the evening to somebody else, and only the host can", () => {
  const r = new Room(Room.create("123456", 1, "ru"), () => 1), conn = () => ({ send() {}, close() {} });
  const [a, b] = ["Аня", "Боря"].map((n, i) => { const p = seat(r, n, i); r.attachPhone(p.id, conn()); return p; });
  assert.equal(r.hostId(), a.id); assert.equal(typeof r.command(b.id, { c: "crown", pid: b.id }), "string");
  assert.equal(r.command(a.id, { c: "crown", pid: b.id }), undefined); assert.equal(r.hostId(), b.id); assert.equal(typeof r.command(a.id, { c: "start", game: "twelve-strikes" }), "string");
});
