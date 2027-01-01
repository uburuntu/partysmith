// The host's voice. A pack is voices/<lang>/pack.json plus clips/, made by `partysmith voice`. A clip is found by what it says,
// so adding or reordering questions breaks nothing, and a text that nobody has recorded is simply shown in silence.
import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { EVENT_DIR, readJson, ROOT } from "./paths.ts";

interface Clip { h: string; s: number }
/** `name`: the address under /audio/voice/. `dur`: seconds. */
export interface Take { name: string; dur: number }
interface Voice { lines: Map<string, Take[]>; reads: Map<string, Take> }
const voices = new Map<string, Voice>(), files = new Map<string, string>();

function voice(lang: string): Voice {
  const had = voices.get(lang);
  if (had) return had;
  const v: Voice = { lines: new Map(), reads: new Map() };
  const dirs = [ROOT, EVENT_DIR].filter((d): d is string => !!d).map((d) => join(d, "voices", lang)), have = new Map<string, string>();
  // Our index comes with the package; its clips are downloaded, here or into the event's folder.
  for (const at of dirs) if (existsSync(join(at, "clips"))) for (const f of readdirSync(join(at, "clips"))) have.set(f, join(at, "clips", f));
  for (const at of dirs) {
    const pack = readJson<Record<string, Clip>>(join(at, "pack.json")) ?? {}, fresh = new Set<string>();
    for (const [id, c] of Object.entries(pack)) {
      const f = have.get(`${c.h}.mp3`); if (!f) continue;
      const take: Take = { name: `${lang}/${c.h}`, dur: c.s }, line = /^(.+)\.\d+$/.exec(id)?.[1];
      files.set(take.name, f);
      if (!line) { v.reads.set(id, take); continue; }
      // An event that records a line of its own replaces all our takes of it.
      if (!fresh.has(line)) { fresh.add(line); v.lines.set(line, []); }
      v.lines.get(line)!.push(take);
    }
  }
  voices.set(lang, v);
  return v;
}
/** The file behind /audio/voice/<name>.mp3, or null. Only files of a pack are ever served. */
export const clipFile = (name: string): string | null => { voice(name.split("/")[0]); return files.get(name) ?? null; };

/** Whether anything recorded in this language is on the disk. */
export const hasVoice = (lang: string) => { const v = voice(lang); return v.reads.size + v.lines.size > 0; };

const last = new Map<string, string>();
/** A random take of a line, never the same one twice in a row. */
export function voiceTake(lang: string, line: string, rnd: () => number): Take | null {
  let all = voice(lang).lines.get(line);
  if (!all?.length) return null;
  if (all.length > 1) all = all.filter((x) => x.name !== last.get(lang + line));
  const take = all[Math.floor(rnd() * all.length)];
  last.set(lang + line, take.name);
  return take;
}
/** Pure letters in the hash, so an id of a reading never looks like "line.1". */
export const readId = (game: string, text: string) => `${game}.x${createHash("sha256").update(text).digest("hex").slice(0, 10)}`;
export const reading = (lang: string, game: string, text: string): Take | null => voice(lang).reads.get(readId(game, text)) ?? null;
