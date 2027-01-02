// Tells Bing, Yandex and others which pages changed (https://www.indexnow.org). The key isn't a secret: it only proves that the site is ours.
//   node indexnow.ts before     before a deploy: remembers what is live
//   node indexnow.ts after      after it: sends the addresses whose date is new
// A search engine that doesn't answer never stops a deploy.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const SITE = "https://partysmith.app", OLD = "dist/.live.xml", key = readdirSync("public").find((f) => /^[0-9a-f]{32}\.txt$/.test(f))!.slice(0, -4);
const read = (xml: string) => new Map([...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)/g)].map((m) => [m[1], m[2]]));
if (process.argv[2] === "before") writeFileSync(OLD, await fetch(`${SITE}/sitemap.xml`).then((r) => (r.ok ? r.text() : ""), () => ""));
else {
  const was = read(existsSync(OLD) ? readFileSync(OLD, "utf8") : ""), urlList = [...read(readFileSync("dist/sitemap.xml", "utf8"))].filter(([u, d]) => was.get(u) !== d).map(([u]) => u);
  if (!urlList.length) console.log("No page has changed");
  else await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: "partysmith.app", key, urlList }) }).then((r) => console.log(`IndexNow: ${urlList.length} pages, answer ${r.status}`), (e) => console.log(`::warning::IndexNow didn't answer: ${e.message}`));
}
