import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "../engine/server/room.ts";
import { BOTS } from "./bots.ts";
import { rng, simulate, seat } from "./sim.ts";

const bot = BOTS["same-wavelength"];

test("same-wavelength: complete games, second deal, cap, scores and double finale", () => {
  for (let n = 3; n <= 10; n++) {
    const sequence: string[] = [], authors: string[] = [], doubles: number[] = [];
    let key = "";
    const r = simulate({ game: "same-wavelength", n, seed: n, bot, onStep(room) {
      const g = room.view(null).game;
      if (!g || g.key === key) return;
      key = g.key;
      sequence.push(g.phase);
      if (g.phase === "guess") {
        authors.push(g.v.author);
        if (g.v.last) doubles.push(authors.length);
      }
    } });
    const count = n <= 4 ? n * 2 : Math.min(n, 8);
    assert.equal(authors.length, count);
    assert.equal(new Set(authors.slice(0, n)).size, Math.min(8, n));
    if (n <= 4) assert.deepEqual([...authors.slice(n)].sort(), authors.slice(0, n).sort());
    assert.deepEqual(doubles, [count]);
    assert.equal(sequence.filter(p => p === "clue").length, n <= 4 ? 2 : 1);
    assert.equal(sequence.filter(p => p === "scores").length, 2);
    assert.equal(sequence.slice(0, sequence.indexOf("scores")).filter(p => p === "reveal").length, Math.ceil(count / 2));
    const awards = r.st.history[0].awards;
    assert.equal(new Set(awards.map(a => a.pid)).size, awards.length);
  }
});
test("same-wavelength: disconnects, restarts and garbage", () => {
  for (let seed = 1; seed <= 32; seed++) simulate({ game: "same-wavelength", n: 3 + seed % 8, bot, chaos: 0.04, seed });
});
test("same-wavelength: silence reaches podium", () => {
  for (const n of [3, 7]) assert(simulate({ game: "same-wavelength", n, bot: () => null }).st.history[0].places.every(p => !p.score));
});

function table(n = 5) {
  const room = new Room(Room.create("1234", 1000, "ru"), () => 1000, rng(7));
  const conn = { send() {}, close() {} };
  room.attachTv(conn);
  const ids = Array.from({ length: n }, (_, i) => {
    const p = seat(room, "Имя" + i, i); room.attachPhone(p.id, conn); return p.id;
  });
  const tv = () => room.view(null).game!;
  const phone = (i: number) => room.view(ids[i]).game!.v;
  const act = (i: number, a: unknown) => room.act(ids[i], tv().key, a);
  const next = () => room.command(null, { c: "skip" });
  room.command(null, { c: "start", game: "same-wavelength" }); next(); assert.equal(tv().phase, "try"); next(); next();
  return { room, tv, phone, ids, act, next };
}

test("same-wavelength: validation, private stations, guesses and drumroll", () => {
  const { tv, phone, ids, act, next } = table();
  assert.equal(tv().timer.total, 75000); assert(tv().canExtend);
  const { poles, target } = phone(0);
  assert(target >= 6 && target <= 94);
  for (const text of [poles[1].split(" ")[0].toUpperCase() + "!", "Ту134", "Раз два три", "д".repeat(31), "!!!"]) {
    assert.equal(typeof act(0, { k: "send", text }), "string");
  }
  act(0, { k: "send", text: "Черновик" }); act(0, { k: "edit" });
  act(0, { k: "draft", text: "Снежный ком" }); act(1, { k: "draft", text: "А123" });
  assert.deepEqual(Object.keys(tv().v).sort(), ["draw", "second"]);
  assert(!JSON.stringify(phone(1)).includes("Снежный"));
  assert.notDeepEqual(phone(1).poles, poles);
  next();
  assert.equal(tv().timer.total, 28000);
  assert.equal(tv().v.author, ids[0]); assert.equal(phone(0).target, target); assert(tv().v.last);
  assert.equal(typeof act(0, { k: "lock", v: 1 }), "string");
  for (const v of [null, "1", -1, 0.2, 101, {}]) assert.equal(typeof act(1, { k: "lock", v }), "string");
  act(1, { k: "lock", v: 42 }); act(1, { k: "draft", v: 93 });
  assert(tv().waiting.includes(ids[1])); assert.equal(phone(1).value, 93);
  assert.deepEqual(Object.keys(tv().v).sort(), ["author", "input", "last", "locked", "n", "poles", "text", "wide"]);
  assert.deepEqual(phone(2), { kind: "guess", input: true, text: "Снежный ком", poles, mine: false, last: true, value: null, locked: false });
  next();
  assert.equal(tv().phase, "tune"); assert.deepEqual(tv().v.needles, [{ pid: ids[1], value: 93 }]);
  assert(!("target" in tv().v)); assert.deepEqual(phone(2), {}); assert(Object.values(tv().scores).every(x => !x));
  next(); assert.equal(tv().v.target, target);
});

test("same-wavelength: a silent listener blocks the family bonus, late arrivals join the next tune", () => {
  const { room, tv, phone, ids, act, next } = table();
  const target = phone(0).target;
  act(0, { k: "send", text: "Перчатки" }); next();
  const late = seat(room, "Гость", 7);
  assert(!tv().waiting.includes(late.id)); assert.deepEqual(room.view(late.id).game!.v, {});
  act(1, { k: "lock", v: target }); act(2, { k: "lock", v: target + 5 });
  act(3, { k: "lock", v: target }); room.remove(ids[3], "left");
  next(); next();
  assert.equal(tv().v.result.sync, false);
  assert.equal(tv().v.result.hits, 2);
  assert.equal(tv().v.result.gain[ids[0]], 1500); // (500 + 250) doubled
});

test("same-wavelength: inclusive bands, drafts, silence, author cap and doubled family bonus", () => {
  const { room, tv, ids, act, next } = table(8);
  for (const i of [0, 1]) {
    room.st.game!.s.stations[ids[i]].target = 50;
    act(i, { k: "send", text: "Комета" });
  }
  next();
  const round = (distances: number[]) => {
    const author = tv().v.author, others = ids.filter(p => p !== author);
    distances.forEach((d, i) => act(ids.indexOf(others[i]), { k: "draft", v: d + 50 }));
    next(); next();
    const result = tv().v.result;
    return [result.sync, ...[author, ...others].map(p => result.gain[p])];
  };
  assert.deepEqual(round([4, -5, 10, -11, 18, -19]), [false, 1500, 1000, 600, 600, 300, 300, 0, 0]);
  next();
  assert.deepEqual(round([0, 0, 0, 0, 0, 0, 0]), [true, 3600, 2600, 2600, 2600, 2600, 2600, 2600, 2600]);
  assert.equal(tv().v.result.streak, 2); assert(tv().v.result.record);
  next(); assert.equal(tv().phase, "scores");
});

test("same-wavelength: the practice round shows the scale, gives no points and leaves nothing behind", () => {
  const { room, tv, ids, act, next } = table(4);
  room.command(null, { c: "quit" }); room.command(null, { c: "lobby" }); room.command(null, { c: "start", game: "same-wavelength" }); next();
  assert.equal(tv().phase, "try"); assert(!JSON.stringify(tv().v).includes("36"));
  assert.equal(act(0, { k: "lock", v: 38 }), undefined); next();
  assert.equal(tv().v.target, 36); assert.equal(tv().v.result.gain[ids[0]], 1000); assert(Object.values(tv().scores).every(x => !x));
  next(); assert.equal(tv().phase, "clue");
});
