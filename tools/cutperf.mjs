// Frames while the cover moves between scenes, per game, on a slowed-down processor. What happens behind a closed cover isn't seen. node tools/cutperf.mjs URL [slowdown] [game...]
// Starts a real room with silent players, so never point it at production while people play.
import { homedir } from "node:os";
const { chromium } = await import(process.env.PW ?? `${homedir()}/Developer/widget-sandbox/node_modules/@playwright/test/index.mjs`);
const [url, rate = "6", ...only] = process.argv.slice(2), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await p.goto(url + "/tv"); await p.waitForFunction(() => window.party?.state); const code = await p.evaluate(() => window.party.state.code);
for (let i = 0; i < 5; i++) await fetch(`${url}/api/rooms/${code}/join`, { method: "POST", body: JSON.stringify({ name: "Робот " + i, char: i }) });
// Silent seats count as present for twenty seconds after joining; a socket keeps them for good.
await p.evaluate(async ([c]) => { const info = await (await fetch(`/api/rooms/${c}`)).json(); window.seats = []; for (const q of info.players) { const r = await (await fetch(`/api/rooms/${c}/reclaim`, { method: "POST", body: JSON.stringify({ id: q.id }) })).json(); const w = new WebSocket(`${location.origin.replace("http", "ws")}/ws?room=${c}&token=${r.token}`); window.seats.push(w); } }, [code]);
await p.waitForTimeout(2500);
await p.evaluate(() => { window.cuts = []; let l = performance.now(), cur = null; const f = (t) => { const on = document.querySelector(".cut"); if (on && !cur) cur = { look: on.className.match(/c-(\w+)/)?.[1], gaps: [], t0: t }; if (cur) { if (t - cur.t0 < 430 || on?.classList.contains("is-open") || !on) cur.gaps.push(t - l); else cur.still = (cur.still ?? 0) + t - l; if (!on) { window.cuts.push({ ...cur, ms: t - cur.t0 }); cur = null; } } l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const c = await p.context().newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate: +rate });
const games = only.length ? only : ["punchline", "bad-art", "fib", "which-one-of-us", "twelve-strikes", "thumb-olympics", "same-wavelength", "charades", "broken-telephone", "impostor", "great-minds"];
const cmd = (x) => p.evaluate((x) => window.party.cmd(x), x); const rows = {};
for (const g of games) { await p.evaluate(() => (window.cuts.length = 0)); await cmd({ c: "start", game: g }); await p.waitForTimeout(3500); await cmd({ c: "skip" }); await p.waitForTimeout(3500); await cmd({ c: "quit" }); await p.waitForTimeout(3500);
  rows[g] = await p.evaluate(() => window.cuts.map((x) => { const s = [...x.gaps].sort((a, b) => b - a); return `${Math.round((x.gaps.length / x.gaps.reduce((a, y) => a + y, 0)) * 1000)} fps, worst ${Math.round(s[0])} ms, ${Math.round(x.ms)} ms long`; })); }
for (const [g, r] of Object.entries(rows)) console.log(g.padEnd(8), r.map((x, i) => `${["in", "play", "out"][i] ?? i}: ${x}`).join(" | ")); await b.close();
