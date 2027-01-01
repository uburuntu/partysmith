import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { Room } from "../engine/server/room.ts";
import { MAX_REACTION, REACTION_KINDS, REACTIONS } from "../engine/shared/types.ts";
import { seat } from "./sim.ts";

test("reactions: the size and the picture are kept within limits, garbage is dropped", () => {
  let now = 1e12; const r = new Room(Room.create("123456", now, "en"), () => now), p = seat(r, "Kate").id;
  const send = (...a: any[]) => { now += 500; (r.react as any)(p, ...a); return r.reactions.at(-1); };
  assert.deepEqual([send(1, 2, 1.44)].map((x) => [x!.r, x!.k, x!.s]), [[1, 2, 1.4]]);
  assert.equal(send(1, 99, 99)!.s, MAX_REACTION); assert.equal(r.reactions.at(-1)!.k, 0);
  assert.equal(send(1, NaN, NaN)!.s, 1); assert.equal(send(1, 1, -5)!.s, 1);
  const n = r.reactions.length; send(99, 1, 1); send(1.5, 1, 1); send(NaN, 1, 1); assert.equal(r.reactions.length, n);
});
test("every reaction has all its pictures", () => { for (const n of REACTIONS) for (let k = 1; k <= REACTION_KINDS; k++) assert(existsSync(new URL(`../engine/public/art/r/${n}.${k}.webp`, import.meta.url)), `${n}.${k}`); });
