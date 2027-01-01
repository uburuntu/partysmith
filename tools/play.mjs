// Playtest robot: a TV and several phones in real browsers play whole games through the real UI.
//   node tools/play.mjs punchline [--n 7] [--url http://localhost:8787] [--fast] [--webkit] [--keep]
// Screenshots of every phase go to tmp/shots/<game>/. Exits 1 on page errors or if the game doesn't reach the podium.
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { robot } from "./robot.mjs";
/** Playwright from the folder you are in, or from PW. */
const browsers = async () => { try { return await import(process.env.PW ?? (() => { const r = createRequire(`${process.cwd()}/`); try { return r.resolve("@playwright/test"); } catch { return r.resolve("playwright"); } })()); } catch { console.error("The robots need a browser: npm i -D @playwright/test && npx playwright install chromium"); process.exit(1); } };
const pw = await browsers(), { chromium, webkit } = pw.default ?? pw;
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf("--" + k); return i < 0 ? d : argv[i + 1] };
const has = (k) => argv.includes("--" + k), game = argv[0] ?? "punchline", N = Number(opt("n", 7)), URL_ = opt("url", "http://localhost:8787");
const LANG = opt("lang", "en"), ru = LANG === "ru";
const FUN = has("emoji"), { NAMES, look, act } = robot(game, ru, FUN);
const dir = opt("out", `tmp/shots/${game}`); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
const errors = [];
const b = await chromium.launch(), pb = has("webkit") ? await webkit.launch() : b;
const watch = (p, who) => { p.on("request", (r) => { const u = new URL(r.url()); if (/^(http|ws)/.test(u.protocol) && u.host !== new URL(URL_).host) errors.push(`${who} asked the internet: ${u.href.slice(0, 120)}`); }); p.on("pageerror", (e) => errors.push(`${who}: ${e.message}`)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(`${who}: ${m.text().slice(0, 300)}`); }); };
const tv = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: LANG })).newPage(); watch(tv, "tv");
{ const t = Date.now(); await tv.goto(URL_ + "/tv", { waitUntil: "domcontentloaded" }); await tv.waitForSelector(".lob-code"); console.error("tv ready in", Date.now() - t, "ms"); } await tv.waitForSelector(".lob-code"); await tv.mouse.click(5, 5); const heard = new Set(); tv.on("response", (r) => { if (/\/audio\/voice\//.test(r.url())) { if (r.ok()) heard.add(r.url()); else errors.push("reading " + r.status()); } });
const code = (await tv.textContent(".lob-code")).trim();
const phones = [];
for (let i = 0; i < N; i++) {
  const p = await (await pb.newContext({ viewport: i % 3 === 2 ? { width: 360, height: 640 } : { width: 390, height: 780 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: LANG })).newPage(); watch(p, NAMES[i]);
  await p.goto(`${URL_}/?k=${code}`);
  if (i) await p.locator(".back, .name").first().waitFor();
  if (await p.locator(".back").count()) await p.locator(".back + .btn").click();
  await p.fill(".name", FUN ? `${NAMES[i].slice(0, 8)} ${["🦊", "👩🏽‍🍳", "🇷🇸"][i % 3]}` : NAMES[i]); await p.locator(".avgrid button").nth((i * 4 + 1) % 27).click();
  if (i === 0) await p.screenshot({ path: `${dir}/00-join.png` });
  await p.locator(".join-go .btn").click(); await p.waitForSelector(".phone"); phones.push(p);
}
await tv.waitForTimeout(900); await tv.screenshot({ path: `${dir}/00-lobby-tv.png` }); await phones[0].screenshot({ path: `${dir}/00-lobby-phone.png`, fullPage: true });
await phones[0].evaluate((g) => party.cmd({ c: "start", game: g }), game);
await tv.waitForFunction(() => party.state?.screen === "game");
const st = () => tv.evaluate(() => ({ screen: party.state.screen, key: party.state.game?.key, phase: party.state.game?.phase, wait: party.state.game?.waiting.length ?? 0 }));
// Two things a finished game says nothing about: words nobody translated, and words that left the screen or went under something.
const NAMES_ = new Set(NAMES), seen = new Set();
/** Said only when it is still there a moment later: things that fly in are fine. */
async function inspect(where) {
  for (const [who, p] of [["tv", tv], ["phone", phones[1] ?? phones[0]]]) { const a = await look(p, p === tv); if (!a.length) continue; await p.waitForTimeout(700); const b = new Set(await look(p, p === tv)); for (const x of a) if (b.has(x) && !NAMES_.has(x.split(": ")[1])) seen.add(`${where} ${who}: ${x}`); }
}
let last = "", k = 0, t0 = Date.now(), since = 0; const phases = {};
while (Date.now() - t0 < 900_000) {
  const s = await st();
  if (s.screen !== "game") break;
  if (s.key !== last) {
    last = s.key; since = Date.now(); phases[s.phase] = (phases[s.phase] ?? 0) + 1;
    if (phases[s.phase] <= (has("all") ? 99 : 2)) { const id = `${String(++k).padStart(2, "0")}-${s.phase}`; await tv.waitForTimeout(s.phase === "intro" ? 3800 : 700); if (s.phase === "board" && game === "top-answers") await tv.waitForTimeout(9500); if (s.wait) { await (phones[1] ?? phones[0]).screenshot({ path: `${dir}/${id}-phone.png` }); if (phones[2]) await phones[2].screenshot({ path: `${dir}/${id}-phone-s.png` }); } else await tv.waitForTimeout(2600); await tv.screenshot({ path: `${dir}/${id}-tv.png` }); await inspect(s.phase); if (!s.wait) await (phones[1] ?? phones[0]).screenshot({ path: `${dir}/${id}-phone.png` }); }
  }
  if (s.wait) { await Promise.all(phones.map(act)); if (phases[s.phase] <= 1 && Date.now() - since < 4000) await (phones[1] ?? phones[0]).screenshot({ path: `${dir}/${String(k).padStart(2, "0")}-${s.phase}-phone-after.png` }); }
  else if ((has("fast") || s.phase === "intro") && Date.now() - since > 3200) await phones[0].evaluate((key) => party.cmd({ c: "skip", key }), s.key);
  await tv.waitForTimeout(150);
}
await tv.waitForTimeout(4200); await tv.screenshot({ path: `${dir}/98-podium-tv.png` }); await (phones[1] ?? phones[0]).screenshot({ path: `${dir}/98-podium-phone.png` });
const end = await st();
// What people take home: the photo screen and the evening page.
const reads = heard.size, page = await tv.evaluate(() => party.state.page); let keeps = {};
if (page) { await phones[0].evaluate(() => party.cmd({ c: "finale" })); await tv.waitForSelector(".wl-people", { timeout: 9000 }).catch(() => errors.push("no photo screen")); await tv.waitForTimeout(1800); await tv.screenshot({ path: `${dir}/99-wall-tv.png` }); const ep = await phones[1].context().newPage(); watch(ep, "evening"); await ep.goto(`${URL_}/evening#${page}`); await ep.waitForSelector(".ev-rank").catch(() => errors.push("no evening page")); await ep.screenshot({ path: `${dir}/99-evening.png`, fullPage: true }); keeps = await ep.evaluate(async (k) => { const e = await (await fetch(`/api/evening/${k}`)).json(), n = {}; for (const x of e.keeps) n[x.x.k] = (n[x.x.k] ?? 0) + 1; return n; }, page); } else errors.push("no evening after a finished game");
console.log(JSON.stringify({ game, code, reads, keeps, seconds: Math.round((Date.now() - t0) / 1000), phases, end: end.screen, looks: [...seen].slice(0, 20), errors: errors.slice(0, 10) }, null, 1));
if (has("keep")) await new Promise(() => {});
await b.close(); if (pb !== b) await pb.close(); process.exit(errors.length || end.screen !== "podium" ? 1 : 0);
