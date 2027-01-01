// How heavy is a page? Slows the processor down and counts frames, scripting, painting. node tools/perf.mjs URL/kuranty?tv [slowdown] [seconds]
import { homedir } from "node:os";
const { chromium } = await import(process.env.PW ?? `${homedir()}/Developer/widget-sandbox/node_modules/@playwright/test/index.mjs`);
const [url, rate = "6", secs = "6"] = process.argv.slice(2), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(), c = await p.context().newCDPSession(p);
await p.goto(url); await p.waitForTimeout(5000); await c.send("Emulation.setCPUThrottlingRate", { rate: +rate }); await c.send("Performance.enable"); await p.waitForTimeout(1000);
const m = async () => Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])), a = await m();
const fps = await p.evaluate((s) => new Promise((ok) => { let n = 0, worst = 0, l = performance.now(); const t = l, f = (x) => { n++; worst = Math.max(worst, x - l); l = x; x - t < s * 1000 ? requestAnimationFrame(f) : ok([Math.round(n / s), Math.round(worst)]); }; requestAnimationFrame(f); }), +secs), z = await m();
await c.send("LayerTree.enable"); const layers = await new Promise((ok) => { c.once("LayerTree.layerTreeDidChange", (e) => ok(e.layers ?? [])); setTimeout(() => ok([]), 1500); });
const mpx = layers.filter((l) => l.drawsContent).reduce((s, l) => s + l.width * l.height, 0) / 1e6, d = (k) => (((z[k] - a[k]) / +secs) * 100).toFixed(1) + "%";
console.log(JSON.stringify({ fps: fps[0], worstMs: fps[1], script: d("ScriptDuration"), style: d("RecalcStyleDuration"), layout: d("LayoutDuration"), task: d("TaskDuration"), layers: layers.filter((l) => l.drawsContent).length, layerMpx: +mpx.toFixed(1) })); await b.close();
