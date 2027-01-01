import { test } from "node:test"; import assert from "node:assert/strict";
import { asker } from "../engine/server/http.ts";
test("only a proxy next to us is believed about who is asking", () => {
  assert.equal(asker("8.8.8.8", "1.1.1.1"), "8.8.8.8");
  assert.equal(asker("::ffff:8.8.8.8", "1.1.1.1"), "::ffff:8.8.8.8");
  assert.equal(asker("10.0.1.5", "6.6.6.6, 1.1.1.1"), "1.1.1.1");
  assert.equal(asker("::ffff:172.18.0.2", "1.1.1.1"), "1.1.1.1");
  assert.equal(asker("::1", undefined), "::1");
  assert.equal(asker("172.40.0.1", "1.1.1.1"), "172.40.0.1");
});
test("behind Cloudflare the visitor is in Cloudflare's header, and nobody else may use it", () => {
  assert.equal(asker("10.0.1.5", "172.70.1.1", "203.0.113.7"), "203.0.113.7");
  assert.equal(asker("10.0.1.5", "2606:4700::1", "2001:db8::1"), "2001:db8::1");
  assert.equal(asker("10.0.1.5", "8.8.8.8", "203.0.113.7"), "8.8.8.8");
  assert.equal(asker("8.8.8.8", "172.70.1.1", "203.0.113.7"), "8.8.8.8");
  assert.equal(asker("172.70.1.1", undefined, "203.0.113.7"), "203.0.113.7");
});
