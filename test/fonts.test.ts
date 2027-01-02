// The fonts of the screens: files and rules fit together, and Kuznya has every letter a headline can need.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync, readdirSync, existsSync } from "node:fs"; import { join } from "node:path";
const ROOT = join(import.meta.dirname, ".."), FONTS = join(ROOT, "engine/public/fonts"), read = (f: string) => readFileSync(join(ROOT, f), "utf8");
const css = read("engine/web/ui/fonts.css") + read("engine/web/ui/fonts-more.css");

test("every font file has a rule, and every rule a file", () => {
  const named = [...css.matchAll(/url\(\/fonts\/([^)]+)\)/g)].map((m) => m[1]!).sort(), there = readdirSync(FONTS).filter((f) => f.endsWith(".woff2")).sort();
  assert.deepEqual(named, there);
});

test("every font that a stylesheet names is included", () => {
  const have = new Set([...css.matchAll(/font-family: '([^']+)'/g)].map((m) => m[1]!)), license = readFileSync(join(FONTS, "LICENSE.txt"), "utf8");
  for (const f of have) assert(license.includes(`${f}: Copyright`), `${f} is not in LICENSE.txt`);
  const sheets = ["engine/web", "games", "examples"].flatMap((d) => (readdirSync(join(ROOT, d), { recursive: true }) as string[]).filter((f) => f.endsWith(".css") && !f.includes("node_modules")).map((f) => `${d}/${f}`));
  for (const f of sheets) for (const m of read(f).matchAll(/--(?:display|body): ([^;}]+)/g)) for (const q of m[1]!.matchAll(/"([^"]+)"/g)) assert(have.has(q[1]!), `${f} names ${q[1]}, which is not included`);
});

/** The characters of a TTF: its cmap table, format 4. */
function letters(file: string) {
  const b = readFileSync(file), out = new Set<number>(); let at = 0;
  for (let i = 0; i < b.readUInt16BE(4); i++) if (b.toString("latin1", 12 + i * 16, 16 + i * 16) === "cmap") at = b.readUInt32BE(20 + i * 16);
  for (let i = 0; i < b.readUInt16BE(at + 2); i++) {
    const t = at + b.readUInt32BE(at + 8 + i * 8); if (b.readUInt16BE(t) !== 4) continue;
    const n = b.readUInt16BE(t + 6); for (let k = 0; k < n; k += 2) for (let c = b.readUInt16BE(t + 16 + n + k); c <= b.readUInt16BE(t + 14 + k) && c < 0xffff; c++) out.add(c);
  }
  return out;
}

test("Kuznya has every letter of our texts and of names", () => {
  const have = letters(join(ROOT, "art/fonts/kuznya/Kuznya.ttf")), texts = [...readdirSync(join(ROOT, "engine/lang")).map((f) => `engine/lang/${f}`), ...readdirSync(join(ROOT, "games")).flatMap((g) => ["en", "ru"].map((l) => `games/${g}/content/${l}.json`))].filter((f) => f.endsWith(".json") && existsSync(join(ROOT, f)));
  assert(texts.length > 12);
  const missing = new Set([...texts.map(read).join(""), ..."ӘәҒғҚқҢңӨөҰұҮүҺһІіЇїЄєҐґЎўЂђЉљЊњЋћЏџĄąĆćĘęŁłŃńŚśŹźŻżŘřŠšČčŽžĚěŮůŐőŰűĞğİıŞşÆæØøÅåÞþÐðßŒœẞỄễỨứỢợỆệẶặ0123456789"].filter((c) => /[\p{L}\p{N}\p{Sc}]/u.test(c) && !have.has(c.codePointAt(0)!)));
  assert.deepEqual([...missing], []);
});
