// Finds the texts a folder's code asks for: everything inside t("..."), msg("...") and rich("...").
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? (f === "node_modules" || f === "public" ? [] : files(p)) : /\.tsx?$/.test(f) && f !== "i18n.ts" ? [p] : []; });
/** Strings of the first argument of a call that opens at `i`, nested calls left out. */
function strings(src: string, i: number): string[] {
  const out: string[] = [];
  for (let depth = 0; i < src.length; i++) {
    const c = src[i];
    if (c === '"') { const m = /^"(?:[^"\\\n]|\\.)*"/.exec(src.slice(i)); if (!m) break; if (!depth) out.push(JSON.parse(m[0])); i += m[0].length - 1; }
    // Single quotes would hide a text from us and from a translator, so they are an error, see early().

    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) { if (!depth--) break; }
    else if (c === "," && !depth) break;
  }
  return out;
}
/** Comparisons like `kind === "x"` are code, not text. */
const code = (src: string) => src.replace(/(===|!==|\?\?)\s*""/g, "$1 _").replace(/[!=]==\s*"[^"]*"/g, "=== _");
/** Mistakes that leave a text in English for ever: translated while the file loads, or written in quotes we don't read. */
export function early(dir: string): string[] {
  return files(dir).flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((l, i) => {
    const at = `${f}:${i + 1}`;
    if (/(?<![\w.$'"])(?:t|msg|rich)\(['`]/.test(l)) return [`${at}: write t("...") with double quotes, otherwise the text can't be found for translation`];
    return /^(?:export )?(?:const|let) \w+(?::[^=]+)? = (?!.*=>).*(?<![\w.$])t\("/.test(l) ? [`${at}: t() runs here before the language is known. Use msg("...") and call t() inside the component`] : [];
  }));
}
export function wordsOf(dir: string): string[] {
  const out = new Set<string>();
  for (const f of files(dir)) { const src = code(readFileSync(f, "utf8")); for (const m of src.matchAll(/(?<![\w.$])(?:t|msg|rich)\(/g)) for (const s of strings(src, m.index + m[0].length)) if (/[A-Za-z]/.test(s.replace(/^\{\w+\}$/, ""))) out.add(s); }
  return [...out];
}
