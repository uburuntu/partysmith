// What the build does for old TVs.
import { test } from "node:test"; import assert from "node:assert/strict";
import { stops } from "../engine/build.ts";

test("a gradient with two places for one colour is written out, everything else stays", () => {
  assert.equal(stops("a{background:linear-gradient(#e5402c 0 8px, transparent 8px), #0b3a92}"), "a{background:linear-gradient(#e5402c 0, #e5402c 8px, transparent 8px), #0b3a92}");
  assert.equal(stops("a{background:radial-gradient(circle, rgba(255, 255, 255, .34) 0 3px, transparent 3.6px) 0 0 / 18px 18px}"), "a{background:radial-gradient(circle, rgba(255, 255, 255, .34) 0, rgba(255, 255, 255, .34) 3px, transparent 3.6px) 0 0 / 18px 18px}");
  assert.equal(stops("a{background:repeating-linear-gradient(90deg, var(--a) 0 2%, red 2% 5%)}"), "a{background:repeating-linear-gradient(90deg, var(--a) 0, var(--a) 2%, red 2%, red 5%)}");
  for (const same of ["a{background:radial-gradient(ellipse 900px 620px at 50% 42%, red, blue 70%)}", "a{background:repeating-conic-gradient(from 3deg at 50% 52%, #ff3d94 0 9deg, #ff62a8 9deg 18deg)}", "a{box-shadow:inset 0 9px #000, red 0 8px 2px;transform:translate(0 8px)}"]) assert.equal(stops(same), same);
});
