// A TV with an old browser, for OLD_TV=path/to/chrome npm run e2e: it joins every room next to the TV of today and has to keep up.
// Playwright can't drive engines this old, so this speaks the browser's own protocol.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { transformSync } from "esbuild";

const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export type OldTv = Awaited<ReturnType<typeof oldTv>>;
export async function oldTv(path: string, url: string, code: string, lang: string) {
  const dir = mkdtempSync(join(tmpdir(), "old-tv-")), wrong: string[] = [];
  const browser = spawn(path, ["--headless", "--disable-gpu", "--no-sandbox", "--remote-debugging-port=0", "--window-size=1920,1080", `--lang=${lang}`, `--user-data-dir=${dir}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const port = await new Promise<string>((ok, no) => { let said = ""; browser.stderr.on("data", (d) => { said += d; const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec(said); if (m) ok(m[1]!); }); browser.once("exit", () => no(new Error(`the old TV did not start: ${said.slice(-400)}`))); });
  let tab: { webSocketDebuggerUrl: string } | undefined; for (let i = 0; i < 50 && !tab; i++) { tab = ((await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as any[]).find((x) => x.type === "page"); if (!tab) await sleep(100); }
  const ws = new WebSocket(tab!.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
  let id = 0; const waiting = new Map<number, (x: any) => void>();
  ws.onmessage = (m) => { const d = JSON.parse(String(m.data)); const done = d.id && waiting.get(d.id); if (typeof done === "function") { waiting.delete(d.id); done(d.result ?? {}); } else if (d.method === "Runtime.exceptionThrown") wrong.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
  ws.onclose = () => { for (const f of waiting.values()) f({}); waiting.clear(); };
  const send = (method: string, params: object = {}) => new Promise<any>((ok) => { if (ws.readyState !== 1) return ok({}); waiting.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
  /** Like the one of Playwright. The function is translated first: the old browser can't read today's JavaScript. */
  const evaluate = async <T>(f: ((x: any) => T) | string, arg?: unknown): Promise<T> => {
    const src = transformSync(typeof f === "string" ? f : `(${f})(${JSON.stringify(arg) ?? ""})`, { target: "chrome68" }).code.trim().replace(/;$/, "");
    return (await send("Runtime.evaluate", { expression: src, returnByValue: true, awaitPromise: true })).result?.value;
  };
  await send("Runtime.enable"); await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: url + "/healthz" }); await sleep(400); await evaluate(`localStorage.setItem("party.tv", "${code}")`); await send("Page.navigate", { url: url + "/tv" });
  return {
    wrong, evaluate,
    /** Waits until it shows this phase. */
    async seen(key: string) { for (let i = 0; i < 160; i++) { const now = await evaluate<string>(`(window.party && party.state) ? (party.state.game ? party.state.game.key : party.state.screen) : ""`); if (now === key) return true; await sleep(50); } return false; },
    async picture(at: string) { const { data } = await send("Page.captureScreenshot"); if (data) { mkdirSync(join(at, ".."), { recursive: true }); writeFileSync(at, Buffer.from(data, "base64")); } },
    async close() { const gone = new Promise((ok) => browser.once("exit", ok)); browser.kill(); await gone; rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); },
  };
}
