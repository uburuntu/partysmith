// After every build: dates, sitemap.xml, and the mistakes that search engines see before people do.
//   node seo.ts          writes dates.json and dist/sitemap.xml, stops at a mistake
// Dates are honest: a page's date changes when its text changes, not when the site is built.
import { createHash } from "node:crypto";
import { existsSync, globSync, readFileSync, writeFileSync } from "node:fs";
type Dates = Record<string, { hash: string; first: string; last: string }>;
const DIST = "dist", FILE = "src/data/dates.json", SITE = "https://partysmith.app", today = new Date().toISOString().slice(0, 10), bad: string[] = [];
const old: Dates = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {}, now: Dates = {};
const one = (html: string, re: RegExp) => html.match(re)?.[1] ?? "", all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1]);
const plain = (s: string) => s.replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/&#39;|&#x27;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const pages = globSync("**/*.html", { cwd: DIST }).sort().map((f) => {
  const html = readFileSync(`${DIST}/${f}`, "utf8"), path = `/${f.replace(/\.html$/, "")}`.replace(/\/index$/, "").replace(/^\/index$/, "/") || "/", main = plain(one(html, /<main[^>]*>([\s\S]*?)<\/main>/));
  return { path, html, main, words: main.split(" ").length, hidden: /name="robots" content="noindex/.test(html), title: plain(one(html, /<title>([\s\S]*?)<\/title>/)), about: plain(one(html, /name="description" content="([^"]*)"/)), canonical: one(html, /rel="canonical" href="([^"]*)"/), image: one(html, /property="og:image" content="([^"]*)"/), langs: [...html.matchAll(/rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]] as const), h1: all(html, /<h1[^>]*>([\s\S]*?)<\/h1>/g).length, links: all(html, /<a [^>]*href="(\/[^"]*)"/g), data: all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) };
});
const shown = pages.filter((p) => !p.hidden), paths = new Set(pages.map((p) => p.path)), into = new Map<string, number>(), url = (p: string) => (p === "/" ? `${SITE}/` : SITE + p);
const files = new Set(globSync("**/*", { cwd: DIST }).map((f) => `/${f}`));
for (const key of ["title", "about"] as const) { const seen = new Map<string, string>(); for (const p of shown) { if (seen.has(p[key])) bad.push(`${p.path} has the same ${key} as ${seen.get(p[key])}`); seen.set(p[key], p.path); } }
for (const p of shown) {
  const say = (s: string) => bad.push(`${p.path}: ${s}`);
  if (p.title.length < 15 || p.title.length > 75) say(`title of ${p.title.length} letters`);
  if (p.about.length < 70 || p.about.length > 170) say(`description of ${p.about.length} letters`);
  const raw = plain(p.html.replace(/<pre[\s\S]*?<\/pre>/g, " ")).match(/.{0,30}\{(who|name)\}.{0,20}/); if (raw) say(`a name is still in braces: ${raw[0]}`);
  if (p.h1 !== 1) say(`${p.h1} main headings`);
  if (p.canonical !== url(p.path) && p.canonical !== SITE + p.path) say(`canonical address is ${p.canonical}`);
  if (!files.has(p.image.replace(SITE, ""))) say(`no preview picture ${p.image}`);
  for (const [lang, href] of p.langs) { const to = href.replace(SITE, "").replace(/(.)\/$/, "$1") || "/", twin = pages.find((x) => x.path === to); if (!twin) say(`${lang} version ${href} doesn't exist`); else if (!twin.langs.some(([, h]) => h === p.canonical)) say(`${href} doesn't point back`); }
  for (const d of p.data) try { JSON.parse(d); } catch { say("broken structured data"); }
  if (!p.data.length) say("no structured data");
  for (const l of p.links) { const to = l.split(/[?#]/)[0].replace(/(.)\/$/, "$1"); if (!paths.has(to) && !files.has(to)) say(`link to ${l} leads nowhere`); if (to !== p.path) into.set(to, (into.get(to) ?? 0) + 1); }
  if (/^\/(ru\/)?(for|games|guides|lists|players|like|on)\//.test(p.path) && p.words < 200) say(`only ${p.words} words`);
  const hash = createHash("sha256").update(p.main).digest("hex").slice(0, 12), was = old[p.path];
  now[p.path] = was ? { hash, first: was.first, last: was.hash === hash ? was.last : today } : { hash, first: today, last: today };
}
for (const p of shown) if (!into.get(p.path) && p.path !== "/") bad.push(`${p.path}: no page links to it`);
// Two pages that say nearly the same compete with each other.
const grams = (s: string) => { const w = s.toLowerCase().split(/[^\p{L}\d]+/u).filter(Boolean), g = new Set<string>(); for (let i = 0; i + 4 < w.length; i++) g.add(w.slice(i, i + 5).join(" ")); return g; }, sets = shown.map((p) => [p.path, grams(p.main)] as const);
for (let i = 0; i < sets.length; i++) for (let k = i + 1; k < sets.length; k++) { const [a, A] = sets[i], [b, B] = sets[k], small = A.size < B.size ? A : B, big = small === A ? B : A; let n = 0; for (const g of small) if (big.has(g)) n++; if (small.size > 60 && n / small.size > 0.5) bad.push(`${a} and ${b} share ${Math.round(n / small.size * 100)}% of their text`); }
writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(now).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + "\n");
writeFileSync(`${DIST}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${shown.map((p) => `<url><loc>${url(p.path)}</loc><lastmod>${now[p.path].last}</lastmod>${p.langs.map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${h}"/>`).join("")}</url>`).join("\n")}\n</urlset>\n`);
console.log(`${shown.length} pages in the sitemap, ${shown.filter((p) => now[p.path].last === today).length} new or changed today, shortest: ${shown.toSorted((a, b) => a.words - b.words).slice(0, 5).map((p) => `${p.path} (${p.words})`).join(", ")}`);
if (bad.length) { console.error(`\n${bad.length} to fix:\n${bad.join("\n")}`); process.exit(1); }
