// Builds the screens into DIST: one script, one stylesheet and one page shell each. The server writes the event into the shells at start.
// The targets are old on purpose: webOS 22 TVs run Chromium 87, and iOS 14 phones still come to parties.
import * as esbuild from "esbuild";
import type { Plugin } from "esbuild";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import "./server/overlay.ts";
import { EVENT_DIR, find, PAGES, ROOT } from "./server/paths.ts";

const SCREENS = { phone: "engine/web/phone/main.tsx", tv: "engine/web/tv/main.tsx", evening: "engine/web/evening/main.tsx", ...Object.fromEntries(PAGES.map((p) => [p, `pages/${p}.tsx`])) };
const event = EVENT_DIR;
const esm = (path: string) => JSON.stringify(path);

/** All sounds by name. The engine's are in public/audio/{music,sfx}/<name>.<n>.mp3; a game keeps music.<n>.mp3 and start.<n>.mp3 in its own public folder. */
function sounds(games: string[]) {
  const takes = (dir: string, url: string, all: Record<string, string[]>, as = (n: string) => n) => {
    const mine: Record<string, string[]> = {};
    if (existsSync(dir)) for (const f of readdirSync(dir).sort()) { const m = /^(.+?)(\.\d+)?\.mp3$/.exec(f), n = m && as(m[1]); if (n) (mine[n] ??= []).push(`${url}/${f}`); }
    Object.assign(all, mine); // an event's takes replace ours
  };
  const music: Record<string, string[]> = {}, sfx: Record<string, string[]> = {};
  for (const root of [join(ROOT, "engine"), ROOT, event]) if (root) {
    takes(join(root, "public/audio/music"), "/audio/music", music); takes(join(root, "public/audio/sfx"), "/audio/sfx", sfx);
    for (const g of games) { takes(join(root, "games", g, "public"), `/games/${g}`, music, (n) => (n === "music" ? g : "")); takes(join(root, "games", g, "public"), `/games/${g}`, sfx, (n) => (n === "start" ? `wipe.${g}` : "")); }
  }
  return `export const MUSIC = ${JSON.stringify(music)}, SFX = ${JSON.stringify(sfx)};`;
}
/** Ties the folders together: virtual modules for games, sounds and the event, and the event's copy of any of our files. */
const folders = (games: string[]): Plugin => ({
  name: "folders",
  setup(b) {
    b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: "virtual" }));
    b.onLoad({ filter: /.*/, namespace: "virtual" }, (a) => {
      const many = (name: string, file: string, what: string) => games.map((g, i) => { const f = find(`games/${g}/${file}`); if (!f) throw new Error(`games/${g} has no ${file}`); return `import { ${what} as g${i} } from ${esm(f)};`; }).join("\n") + `\nexport const ${name} = { ${games.map((g, i) => `${esm(g)}: g${i}`).join(", ")} };`;
      const own = event && ["web.tsx", "web.ts"].map((f) => join(event, f)).find(existsSync);
      const contents = a.path === "virtual:tv" ? many("TV", "tv.tsx", "Tv") : a.path === "virtual:phone" ? many("PHONE", "phone.tsx", "Phone") : a.path === "virtual:sounds" ? sounds(games) : own ? `export { default } from ${esm(own)};` : "export default {};";
      return { contents, resolveDir: ROOT, loader: "js" };
    });
    b.onResolve({ filter: /^partysmith\// }, (a) => ({ path: join(ROOT, a.path.slice(11) + (a.path.endsWith("/jsx-runtime") ? ".ts" : "")) }));
    if (event) b.onResolve({ filter: /^\./ }, (a) => {
      const path = join(a.resolveDir, a.path), rel = relative(ROOT, path), mine = join(event, rel);
      return !rel.startsWith("..") && !path.startsWith(event) && existsSync(mine) && mine !== a.importer ? { path: mine } : undefined;
    });
  },
});
const SHELL = `<!doctype html>
<html lang="%LANG%">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%NAME%</title>
<meta name="description" content="%ABOUT%">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0f3d3e">
<meta property="og:type" content="website"><meta property="og:title" content="%NAME%"><meta property="og:description" content="%ABOUT%"><meta property="og:url" content="%URL%">
<meta property="og:image" content="%SITE%/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" sizes="64x64" href="/icon-64.png"><link rel="apple-touch-icon" href="/icon-180.png">
%CSS%%FIRST%
</head>
<body><div id="root"></div><script>window.PARTY=%SETUP%</script><script src="/assets/%JS%"></script></body>
</html>
`;
/** What a screen shows first: the browser fetches it together with the script, not after it. */
const FIRST: Record<string, string> = { tv: `<link rel="preload" as="image" href="/art/lobby.webp" fetchpriority="high">` };
export async function build({ out = process.env.DIST_DIR ?? "dist", dev = false, games, screens = SCREENS as Record<string, string> }: { out?: string; dev?: boolean; games: string[]; screens?: Record<string, string> }): Promise<string[]> {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const r = await esbuild.build({
    absWorkingDir: ROOT, entryPoints: Object.fromEntries(Object.entries(screens).map(([n, f]) => [n, find(f)!])), bundle: true, minify: !dev, sourcemap: dev ? "inline" : false,
    outdir: join(process.cwd(), out.startsWith("/") ? relative(process.cwd(), out) : out, "assets"), entryNames: dev ? "[name]" : "[name]-[hash]", target: ["chrome87", "safari14"], supported: { destructuring: true }, format: "iife", jsx: "automatic", jsxImportSource: "partysmith/engine/web/jsx", metafile: true, plugins: [folders(games)],
    nodePaths: [join(ROOT, "node_modules"), join(dirname(ROOT))], define: { "process.env.NODE_ENV": dev ? '"development"' : '"production"' }, external: ["/art/*", "/fonts/*", "/games/*", "/audio/*"], logLevel: "warning", logLimit: 8, legalComments: "none",
  });
  const files = Object.entries(r.metafile.outputs).map(([f, o]) => ({ name: basename(f), entry: o.entryPoint, kb: Math.round(o.bytes / 1024) }));
  const pick = (name: string, ext: string) => files.find((f) => f.name.endsWith(ext) && f.name.slice(0, -ext.length).replace(/-[A-Z0-9]{8}$/, "") === name)?.name;
  const style = (f?: string) => (f ? `<link rel="stylesheet" href="/assets/${f}">` : ""); // a page of the party may have none
  for (const name of Object.keys(screens)) writeFileSync(join(out, `${name}.html`), SHELL.replace("%FIRST%", FIRST[name] ?? "").replace("%CSS%", style(pick(name, ".css"))).replace("%JS%", pick(name, ".js")!));
  return files.map((f) => `${f.name} ${f.kb} KB`);
}
if (process.argv[1] === import.meta.filename) {
  const { IDS } = await import("./server/games.ts");
  console.log((await build({ dev: process.argv.includes("--dev"), games: IDS })).join("\n"));
}
