import { test } from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { execFileSync } from "node:child_process";
test("a party's own page is found by its file name", () => {
  const dir = mkdtempSync(join(tmpdir(), "party-")); mkdirSync(join(dir, "pages")); for (const f of ["clock.tsx", "Bad.tsx", "notes.md", "../event.json"]) writeFileSync(join(dir, "pages", f), "{}");
  const out = execFileSync(process.execPath, ["-e", `import("./engine/server/paths.ts").then((m) => console.log(JSON.stringify(m.PAGES)))`], { env: { ...process.env, EVENT: dir } }).toString();
  assert.deepEqual(JSON.parse(out), ["clock"]);
});
