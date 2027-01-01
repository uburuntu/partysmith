// npm run release 0.1.3: writes the new version everywhere it stands and dates its notes in CHANGELOG.md. Commit, push, and tag when Check is green.
// node tools/release.mjs --notes 0.1.3: prints the notes of a version, for the release page.
import { readFileSync, writeFileSync } from "node:fs";
const [a, b] = process.argv.slice(2), v = a === "--notes" ? b : a, stop = (why) => { console.error(why); process.exit(1); };
if (!/^\d+\.\d+\.\d+$/.test(v ?? "")) stop("Which version? npm run release 0.1.3");
const log = readFileSync("CHANGELOG.md", "utf8"), part = (head) => log.split(/^(?=## )/m).find((x) => x.startsWith(`## ${head}`))?.replace(/^.*\n/, "").trim();
if (a === "--notes") { console.log(part(`${v},`) || stop(`CHANGELOG.md says nothing about ${v}`)); process.exit(); }
if (!part("Next")) stop('Write what has changed under "## Next" in CHANGELOG.md first');
const old = JSON.parse(readFileSync("package.json", "utf8")).version, day = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
writeFileSync("CHANGELOG.md", log.replace(/^## Next$/m, `## ${v}, ${day}`));
for (const [file, from, to] of [["package.json", `"version": "${old}"`, `"version": "${v}"`], ["package-lock.json", `"version": "${old}"`, `"version": "${v}"`], ["Dockerfile", `partysmith:${old}`, `partysmith:${v}`], ["docs/hosting.md", `partysmith:${old}`, `partysmith:${v}`]]) {
  const was = readFileSync(file, "utf8"), lines = was.split("\n"), head = file === "package-lock.json" ? 12 : lines.length; // further down the lock file other packages may have the same number
  writeFileSync(file, [...lines.slice(0, head).map((l) => l.replaceAll(from, to)), ...lines.slice(head)].join("\n"));
}
console.log(`${old} → ${v}. Now: git commit -am "${v}", push, wait for Check, then git tag v${v} && git push origin v${v}`);
