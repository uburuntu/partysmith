// When a page appeared and when its text last changed. seo.ts keeps the file up to date after every build.
import { existsSync, readFileSync } from "node:fs";
type Dates = Record<string, { hash: string; first: string; last: string }>;
const FILE = "src/data/dates.json", ALL: Dates = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {}, today = new Date().toISOString().slice(0, 10);
export const dates = (path: string) => ({ datePublished: ALL[path]?.first ?? today, dateModified: ALL[path]?.last ?? today });
