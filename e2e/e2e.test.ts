// Real browsers against a real server, fast: every game is played at once, each phase is acted on and then skipped instead of waited for.
//   npm run e2e                     all, half a minute       (once: npx playwright install chromium webkit)
//   BROWSER=webkit npm run e2e      the phones are Safari's engine, the TV stays Chromium
//   npm run e2e -- --test-name-pattern=fib
//   OLD_TV=path/to/chrome npm run e2e   a second TV with that browser joins every game, pictures of both in tmp/old-tv. Chromium 68 is the oldest we promise, see .github/workflows/check.yml
// To look at a game at its real pace, and for pictures of every phase: node tools/play.mjs fib
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { availableParallelism, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium, webkit, type Browser, type Page } from "playwright";
import { robot } from "../tools/robot.mjs";
import { oldTv, type OldTv } from "./old-tv.ts";

// PARTY=~/my-party npm run e2e plays the games of a party folder instead, in its first language.
const PARTY = process.env.PARTY ?? "", own = PARTY ? (await import(pathToFileURL(resolve(PARTY, "event.ts")).href)).default as { games?: string[]; langs: string[] } : undefined;
const GAMES = own?.games ?? ["punchline", "broken-telephone", "charades", "bad-art", "fib", "top-answers", "which-one-of-us", "impostor", "great-minds", "same-wavelength", "twelve-strikes", "thumb-olympics"];
const dir = mkdtempSync(join(tmpdir(), "e2e-")), port = 18000 + Math.floor(Math.random() * 20000), U = `http://127.0.0.1:${port}`, cli = (...a: string[]) => [join(import.meta.dirname, "../bin/partysmith.js"), ...a];
const env = { ...process.env, EVENT: PARTY, PORT: String(port), DATA_DIR: join(dir, "data"), DIST_DIR: join(dir, "dist"), NEW_PER_HOUR: "1000", PRIVACY_URL: "https://partysmith.app/rules" };
let server: ChildProcess, log = "", tvs: Browser, phones: Browser;
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function up(build = true) {
  server = spawn(process.execPath, cli("start"), { env: { ...env, ...(build ? {} : { NO_BUILD: "1" }) } });
  for (const s of [server.stdout!, server.stderr!]) s.on("data", (d) => (log += d));
  for (let i = 0; i < 200; i++) { try { if ((await fetch(U + "/healthz")).ok) return; } catch { await sleep(50); } }
  throw new Error(`the server did not start:\n${log}`);
}
const down = () => new Promise((ok) => { server.once("exit", ok); server.kill("SIGTERM"); });
before(async () => { [tvs, phones] = await Promise.all([chromium.launch(), (process.env.BROWSER === "webkit" ? webkit : chromium).launch(), up()]); });
after(async () => { await Promise.all([tvs?.close(), phones?.close(), down()]); rmSync(dir, { recursive: true, force: true }); });

type Sizes = { w: number; h: number };
const BIG: Sizes = { w: 390, h: 780 }, SMALL: Sizes = { w: 360, h: 640 };
/** A room with its TV and phones, and everything that went wrong on any of them. */
class Party {
  wrong: string[] = []; old?: OldTv; tv!: Page; phones: Page[] = []; code = ""; lang: string;
  constructor(lang = "en") { this.lang = lang; }
  private watch(p: Page, who: string) {
    p.on("pageerror", (e) => this.wrong.push(`${who}: ${e.message}`));
    p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) this.wrong.push(`${who}: ${m.text().slice(0, 300)}`); });
    p.on("request", (r) => { if (/^(http|ws)/.test(r.url()) && !r.url().includes(`127.0.0.1:${port}`)) this.wrong.push(`${who} asked the internet: ${r.url()}`); });
    return p;
  }
  async page(b: Browser, who: string, { w, h }: Sizes, touch: boolean) { return this.watch(await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, locale: this.lang })).newPage(), who); }
  async open() {
    this.tv = await this.page(tvs, "tv", { w: 1920, h: 1080 }, false);
    await this.tv.goto(U + "/tv"); this.code = (await this.tv.locator(".lob-code").textContent())!.replace(/\D/g, ""); return this;
  }
  async join(name: string, size = BIG) {
    const p = await this.page(phones, name, size, true); await p.goto(`${U}/?k=${this.code}`); await p.locator(".back, .name").first().waitFor();
    if (await p.locator(".back").count()) await p.locator(".back + .btn").click();
    await p.fill(".name", name); await p.locator(".join-go .btn").click(); await p.locator(".phone").waitFor(); this.phones.push(p); return p;
  }
  state(p = this.tv) { return p.evaluate(() => { const s = (window as any).party.state, g = s?.game; return { screen: s?.screen as string, key: g?.key as string | undefined, phase: (g?.phase ?? "") as string, waiting: (g?.waiting ?? []) as string[], page: s?.page as string | undefined, you: s?.you as string, names: (s?.players ?? []).map((x: any) => x.name) as string[], online: (s?.players ?? []).filter((x: any) => x.online).length as number }; }); }
  cmd(c: object, p = this.phones[0]): Promise<{ ok: boolean; err?: string }> { return p.evaluate((x) => (window as any).party.cmd(x), c); }
  /** Every screen has drawn this phase. */
  seen(key: string) { return Promise.all([this.tv, ...this.phones].map((p) => p.waitForFunction((k) => (window as any).party.state?.game?.key !== undefined && (window as any).party.state.game.key === k || (window as any).party.state?.screen !== "game", key, { timeout: 8000, polling: 30 }))); }
  async start(game: string) { const { ok, err } = await this.cmd({ c: "start", game }); assert(ok, `no start: ${err}`); await this.tv.waitForFunction(() => (window as any).party.state?.screen === "game"); }
  async close() { await this.old?.close(); for (const p of [this.tv, ...this.phones]) await p?.context().close(); }
  /** Pictures of all screens, for whoever has to find out why. */
  async shoot(name: string) { const at = join("tmp/e2e", name); mkdirSync(at, { recursive: true }); await Promise.all([this.tv, ...this.phones].map((p, i) => p.screenshot({ path: join(at, i ? `phone-${i}.png` : "tv.png") }).catch(() => {}))); }
}
/** Runs a test with a party of its own, and fails if any screen reported an error. */
const party = (name: string, lang: string, f: (p: Party) => Promise<void>) => async () => {
  const p = new Party(lang);
  try { await p.open(); await f(p); assert.deepEqual(p.wrong, []); } catch (e) { await p.shoot(name); throw e; } finally { await p.close(); }
};

const OLD_TV = process.env.OLD_TV ?? "";
const TIMES = 2; // a phase is played twice, later rounds are only skipped
async function play(p: Party, game: string) {
  const r = robot(game, p.lang === "ru"), phases = new Map<string, number>(), looks: string[] = [];
  const [first, ...rest] = r.NAMES.slice(0, 4); await p.join(first); // whoever comes first is the host
  await Promise.all(rest.map((n, i) => p.join(n, i % 2 ? BIG : SMALL)));
  if (OLD_TV) p.old = await oldTv(OLD_TV, U, p.code, p.lang);
  const both = async (phase: string) => { if (p.old) { const at = join("tmp/old-tv", game, `${String(phases.size).padStart(2, "0")}-${phase}`); await sleep(1500); await Promise.all([p.old.picture(at + "-old.png"), p.tv.screenshot({ path: at + "-today.png" })]); } };
  await p.start(game);
  for (let n = 0; ; n++) {
    assert(n < 400, `no end in sight, ${JSON.stringify([...phases])}`);
    const s = await p.state(); if (s.screen !== "game" || !s.key) break;
    const times = (phases.get(s.phase) ?? 0) + 1; phases.set(s.phase, times);
    if (times <= TIMES) {
      await p.seen(s.key); if (p.old) assert(await p.old.seen(s.key), `the old TV never showed ${s.phase}: ${p.old.wrong}`);
      // A slow machine may not have the buttons or the drawing board ready at once, so the robots try again until the server has heard from somebody.
      for (let k = 0, heard = !s.waiting.length; k < 4 && !heard; k++) {
        await Promise.all(p.phones.map((x, i) => r.act(x, i)));
        heard = await p.tv.waitForFunction(({ key, n }) => { const g = (window as any).party.state?.game; return !g || g.key !== key || (g.waiting ?? []).length < n; }, { key: s.key, n: s.waiting.length }, { timeout: 1000, polling: 30 }).then(() => true, () => false);
      }
      if (times === 1) {
        // Things that fly in are fine, so only what stays wrong for three seconds counts: a build machine is slow.
        const all = async () => (await Promise.all([p.tv, ...p.phones.slice(0, 2)].map(async (x, i) => (await r.look(x, !i)).map((t: string) => `${s.phase}, ${i ? "phone" : "tv"}: ${t}`)))).flat() as string[];
        let bad = (await all()).filter((t) => !r.NAMES.includes(t.split(": ").at(-1)!));
        for (let k = 0; bad.length && k < 8; k++) { await sleep(400); const now = new Set(await all()); bad = bad.filter((t) => now.has(t)); }
        looks.push(...bad); await both(s.phase);
        if (p.old && (await p.state()).key === s.key) looks.push(...(await r.look(p.old, true)).map((t) => `${s.phase}, old TV: ${t}`).filter((t) => !r.NAMES.includes(t.split(": ").at(-1)!)));
      }
    }
    await p.cmd({ c: "skip", key: s.key });
    await p.tv.waitForFunction((k) => { const x = (window as any).party.state; return x.screen !== "game" || x.game.key !== k; }, s.key, { polling: 30 });
  }
  const end = await p.state(); assert.equal(end.screen, "podium"); assert(phases.size > 2, "hardly anything was played"); assert.deepEqual(looks, []);
  await p.phones[1].locator(".pod").waitFor();
  if (p.old) { assert(await p.old.seen("podium")); await sleep(3000); await both("podium"); assert.deepEqual(p.old.wrong, []); }
  return end.page!;
}

test("games", { concurrency: OLD_TV ? 2 : Math.max(2, Math.min(6, availableParallelism())) }, async (t) => {
  await Promise.all(GAMES.map((game, i) => t.test(game, party(game, own?.langs[0] ?? (i % 2 ? "ru" : "en"), async (p) => {
    const page = await play(p, game), ev = await p.page(phones, "evening", BIG, true);
    await ev.goto(`${U}/evening#${page}`); await ev.locator(".ev-rank").waitFor(); await ev.context().close();
  }))));
});

test("guests", { concurrency: 3, skip: !!own }, async (t) => {
  await Promise.all([
    t.test("the code is typed by hand, and all of it can be seen", party("code", "en", async (p) => {
      const x = await p.page(phones, "Ann", SMALL, true); await x.goto(U); const f = x.locator(".code"); await f.pressSequentially("88888");
      // As wide as it gets, with one digit missing so that the page stays: the sixth has to fit too.
      assert(await f.evaluate((e: HTMLInputElement) => { const s = getComputedStyle(e), g = document.createElement("canvas").getContext("2d")!; g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return g.measureText("000 000").width + 7 * parseFloat(s.letterSpacing) <= e.clientWidth; }), "the code is wider than its field");
      await f.fill(""); await f.pressSequentially(p.code); await x.locator(".name").waitFor(); assert.equal(await x.locator('a[href="https://partysmith.app/rules"]').count(), 1); await x.context().close();
    })),
    t.test("a phone that reloads keeps its seat, a removed guest is out", party("seat", "en", async (p) => {
      const [a, b] = [await p.join("Ann"), await p.join("Bob")]; await p.join("Cy"); await p.start("which-one-of-us");
      const me = (await p.state(b)).you; await b.reload(); await b.locator(".phone").waitFor(); assert.equal((await p.state(b)).you, me);
      await p.cmd({ c: "kick", pid: me }, a); await b.locator(".name, .back").first().waitFor(); await p.tv.waitForFunction(() => (window as any).party.state.players.filter((x: any) => x.online).length === 2);
    })),
    t.test("a name in any alphabet is in one font", party("letters", "en", async (p) => {
      for (const n of ["Айгүл", "Łukasz"]) await p.join(n);
      // The browser takes the files with Ү and Ł because the names need them, and only those.
      for (const c of ["Ү", "Ł"]) await p.tv.waitForFunction((c) => [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Nunito" && f.status === "loaded" && f.unicodeRange.split(",").some((r) => { const [a, b = a] = r.trim().slice(2).split("-").map((x) => parseInt(x, 16)); return a > 0x100 && a <= c.charCodeAt(0) && c.charCodeAt(0) <= b; })), c);
      assert(await p.tv.evaluate(async () => { await document.fonts.load("800 40px Kuznya"); return document.fonts.check("800 40px Kuznya"); }), "the font of headlines didn't come");
    })),
    t.test("phones work for people who can't see well or don't tap", party("a11y", "en", async (p) => {
      const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8"), wrong: string[] = [];
      const check = async (x: Page, where: string) => { await sleep(400); await x.evaluate(axe); wrong.push(...await x.evaluate(async (where) => (await (window as any).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.flatMap((v: any) => v.nodes.map((n: any) => `${where}: ${v.id} at ${n.target}, ${n.any[0]?.message ?? v.help}`)), where)); };
      const x = await p.page(phones, "Ann", BIG, true); await x.goto(U); await x.locator(".code").waitFor(); await check(x, "start"); await x.context().close();
      const a = await p.join("Ann"), b = await p.join("Bob"); await p.join("Cy"); await check(a, "lobby of the host"); await check(b, "lobby");
      await b.locator(".ph-menu").focus(); await b.keyboard.press("Enter"); await b.getByRole("dialog").waitFor(); await check(b, "menu");
      for (let i = 0; i < 12; i++) await b.keyboard.press("Tab"); assert(await b.evaluate(() => !!document.activeElement!.closest('[role="dialog"]')), "Tab leaves the menu");
      await b.keyboard.press("Escape"); await b.getByRole("dialog").waitFor({ state: "detached" }); assert(await b.evaluate(() => document.activeElement!.classList.contains("ph-menu")), "the focus doesn't come back from the menu");
      await p.start("broken-telephone"); await p.cmd({ c: "skip", key: (await p.state()).key }); await b.locator("textarea").waitFor(); await check(b, "writing"); await p.cmd({ c: "skip", key: (await p.state()).key }); await b.locator(".pad").waitFor(); await check(b, "drawing");
      assert.deepEqual(wrong, []);
    })),
    t.test("a photo of a guest gets to the TV", party("photo", "en", async (p) => {
      const x = await p.join("Ann"); await x.locator(".ph-menu").click(); await x.getByText("Name and face").click();
      await x.locator('input[type="file"]').setInputFiles(join(import.meta.dirname, "../engine/public/icon-180.png")); await x.locator(".crop").getByText("Done").click();
      await p.tv.waitForFunction(() => (window as any).party.state.players[0].avatar.kind === "photo"); await p.tv.waitForFunction(() => [...document.images].some((i) => i.src.includes("/photo/") && i.complete && i.naturalWidth > 0));
    })),
  ]);
});

// Last, because it takes the server away from everybody.
test("the server restarts in the middle of a game, and the game goes on", party("restart", "en", async (p) => {
  for (const n of ["Ann", "Bob", "Cy"]) await p.join(n); await p.start("punchline"); await p.cmd({ c: "skip", key: (await p.state()).key }); await p.tv.waitForFunction(() => (window as any).party.state.game?.phase !== "intro");
  const { key, phase } = await p.state(); await down(); await up(false);
  await Promise.all([p.tv, ...p.phones].map((x) => x.waitForFunction(() => (window as any).party.status === "on", undefined, { timeout: 12_000 }))); await p.tv.waitForFunction(() => (window as any).party.state.players.filter((x: any) => x.online).length === 3);
  const s = await p.state(); assert.equal(s.key, key); assert.equal(s.phase, phase); assert.equal(s.names.length, 3);
  p.wrong = p.wrong.filter((w) => !/WebSocket connection to/.test(w)); // browsers note that the server was away, as it should be
}));
test("the server had nothing to complain about", () => assert.doesNotMatch(log, /failed|stuck|uncaught|client|http /));
