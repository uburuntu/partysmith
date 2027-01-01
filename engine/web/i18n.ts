// The language layer of the screens. Texts in the code are English; a language is one JSON file that maps them.
// The room decides the language, so the TV and every phone speak the same one.
import type { ReactNode } from "react";
import type { Msg } from "../shared/msg.ts";
import { setup } from "./setup.ts";

type Dict = Record<string, string>;
type Values = Record<string, string | number | undefined>;
const loaded = new Map<string, Dict>([["en", {}]]);
let now = "en", dict: Dict = {}, rules = new Intl.PluralRules("en");
const subs = new Set<() => void>();

export const lang = () => now;
export const onLang = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Switches the language. A file that doesn't load leaves the texts in English: a guest can still play. */
export async function setLang(id: string): Promise<void> {
  if (!loaded.has(id)) {
    try { const r = await fetch(`/lang/${id}.json`); if (!r.ok) throw new Error(String(r.status)); loaded.set(id, await r.json()); } catch (e) { console.warn("no texts for", id, e); return; }
  }
  if (now === id) return;
  now = id; dict = loaded.get(id)!; rules = new Intl.PluralRules(id);
  document.documentElement.lang = id;
  subs.forEach((f) => f());
}
/** Before there is a room: the address (?lang=), then what this phone speaks, then the event's first language. */
export function guessLang(): string {
  const asked = new URLSearchParams(location.search).get("lang"), all = [asked, ...(navigator.languages ?? [navigator.language])];
  for (const a of all) { const id = a?.toLowerCase().split("-")[0]; if (id && setup.langs.includes(id)) return id; }
  return setup.langs[0];
}

export const num = (n: number) => n.toLocaleString(now);
/** A number with a fixed count of decimals: 5.00 in English, 5,00 in Russian. */
export const dec = (n: number, digits: number) => n.toLocaleString(now, { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const day = (ms: number) => new Date(ms).toLocaleDateString(now, { day: "numeric", month: "long" });

/** {n|one|few|many}: the forms in the order the language itself lists them (English: one, other; Russian: one, few, many). */
const ORDER = ["zero", "one", "two", "few", "many", "other"];
function plural(n: number, forms: string[]): string {
  const have = new Intl.PluralRules(now).resolvedOptions().pluralCategories.slice().sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  const at = have.indexOf(rules.select(n));
  return forms[Math.min(Math.max(at, 0), forms.length - 1)];
}
const split = (text: string) => text.split(/(\{[^}]+\})/);
const find = (key: string) => dict[key] ?? key;
function value(part: string, v: Record<string, unknown>): unknown {
  const [name, ...forms] = part.slice(1, -1).split("|"), x = v[name];
  return forms.length ? plural(Number(x), forms) : typeof x === "number" ? num(x) : x ?? part;
}
/** Translates a text and puts the values in. Short units stay on the line of their number. */
export function t(m: Msg, values?: Values): string {
  const [key, v] = typeof m === "string" ? [m, values] : [m[0], { ...m[1], ...values }], text = find(key);
  return (v ? split(text).map((p) => (p[0] === "{" ? String(value(p, v)) : p)).join("") : text).replace(/(\d) (\S{1,2})(?=$|[\s.,)])/g, "$1\u00a0$2");
}
/** The same with markup inside: rich("or open {url}", { url: <b key="u">...</b> }). */
export const rich = (key: string, values: Record<string, ReactNode>): ReactNode[] => split(find(key)).map((p) => (p[0] === "{" ? (value(p, values) as ReactNode) : p));
/** Names of answers, drawings and seats: A, B, C or А, Б, В. */
export const letters = (n = 26): string[] => [...find("ABCDEFGHIJKLMNOPQRSTUVWXYZ")].slice(0, n);
