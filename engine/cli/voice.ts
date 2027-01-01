// partysmith voice: records the host. Finds every line and every text that is read aloud, sees which clips are missing,
// says what they cost, and records them only with --spend. A clip is named after its voice, model and words, so a changed
// line costs only itself and packs can be copied between events.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { content } from "../server/content.ts";
import { EVENT_DIR, find, gameIds, readJson, ROOT } from "../server/paths.ts";
import { readId } from "../server/voice.ts";
import { texts } from "../server/texts.ts";

/** voices/<lang>/lines.json: who speaks, and every line of the host with its takes. */
interface Cast { name?: string; voice: string; model: string; settings?: Record<string, number | boolean>; lines: Record<string, string[]> }
interface Clip { h: string; s: number; say: string; voice: string; model: string }
interface Want { id: string; say: string; h: string }
const API = "https://api.elevenlabs.io/v1", BEEP = 0.62, LOUD = "loudnorm=I=-15:TP=-1.5:LRA=9";
const TRIM = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse";

/** Everything the host may say in a language, in the event's version. */
async function script(lang: string, cast: Cast): Promise<Want[]> {
  const words = texts(lang), t = (en: string) => words[en] ?? en, out: Want[] = [], { own, base } = gameIds();
  const add = (id: string, say: string) => { say = say.replace(/\s+/g, " ").replace(/\} ([.,!?])/g, "}$1").trim(); out.push({ id, say, h: createHash("sha256").update(`${cast.voice}|${cast.model}|${say}`).digest("hex").slice(0, 16) }); };
  for (const [id, takes] of Object.entries(cast.lines)) takes.forEach((say, i) => add(`${id}.${i + 1}`, say));
  for (const game of [...own, ...base]) {
    const file = find(`games/${game}/content.ts`), { readings } = file ? await import(pathToFileURL(file).href) : {};
    if (readings) for (const [text, say] of readings(content(game, lang), t) as [string, string][]) add(readId(game, text), say);
  }
  return out;
}

export async function voice(lang: string, o: { spend?: boolean; only?: string; limit?: number; from?: string }): Promise<void> {
  const mine = readJson<Cast>(EVENT_DIR && join(EVENT_DIR, "voices", lang, "lines.json")), ours = readJson<Cast>(join(ROOT, "voices", lang, "lines.json"));
  const cast = mine ?? (ours && EVENT_DIR ? { ...ours, lines: {} } : ours);
  if (!cast) throw new Error(`No voice is chosen for "${lang}". Copy voices/en/lines.json to voices/${lang}/lines.json and change the voice and the lines.`);
  const at = join(EVENT_DIR ?? ROOT, "voices", lang), clips = join(at, "clips"), packs = [...new Set([ROOT, EVENT_DIR ?? ROOT])].map((d) => join(d, "voices", lang));
  mkdirSync(clips, { recursive: true });
  const all = await script(lang, { ...ours, ...cast, lines: cast.lines ?? {} }), file = (h: string) => packs.map((p) => join(p, "clips", `${h}.mp3`)).find(existsSync);
  // Clips recorded elsewhere, for an older version or another event, are used again.
  if (o.from) for (const w of all) { const f = join(o.from, `${w.h}.mp3`); if (!file(w.h) && existsSync(f)) copyFileSync(f, join(clips, `${w.h}.mp3`)); }
  let todo = [...new Map(all.filter((w) => w.id.startsWith(o.only ?? "") && !file(w.h)).map((w) => [w.h, w])).values()];
  if (o.limit) todo = todo.slice(0, o.limit);
  const chars = todo.reduce((n, w) => n + w.say.replace("{beep}", "…").length, 0);
  console.log(`${lang}: ${all.length} texts, ${todo.length} to record with ${cast.name ?? cast.voice}.`);
  if (todo.length) console.log(`About ${chars.toLocaleString("en")} characters. ElevenLabs takes 0.5 to 1 credit for each, depending on the model; your plan and balance are at elevenlabs.io/app/subscription.`);
  if (todo.length && !o.spend) { console.log(todo.slice(0, 5).map((w) => `  ${w.id}  ${w.say}`).join("\n") + "\nAdd --spend to record them. Without a clip the text is simply shown in silence."); }
  if (todo.length && o.spend) await record(todo, cast, clips);
  // The index says which clip belongs to which text, and serves as the list of everything recorded.
  const before = readJson<Record<string, Clip>>(join(at, "pack.json")) ?? {}, pack: Record<string, Clip> = {}, have = new Set(readdirSync(clips));
  for (const w of all) if (have.has(`${w.h}.mp3`)) pack[w.id] = before[w.id]?.h === w.h ? before[w.id] : { h: w.h, s: length(join(clips, `${w.h}.mp3`)), say: w.say, voice: cast.voice, model: cast.model };
    else if (before[w.id]?.h === w.h) pack[w.id] = before[w.id]; // downloaded separately
  writeFileSync(join(at, "pack.json"), JSON.stringify(pack, null, 0).replace(/\},"/g, '},\n"') + "\n");
  const stray = [...have].filter((f) => !all.some((w) => `${w.h}.mp3` === f)).length;
  console.log(`${join(at, "pack.json")}: ${Object.keys(pack).length} clips${stray ? `; ${stray} files in clips/ belong to no text any more` : ""}`);
}

const length = (f: string) => Math.round(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" })) * 100) / 100;

interface Spoken { audio_base64: string; alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } }
async function record(todo: Want[], cast: Cast, clips: string) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("Set ELEVENLABS_API_KEY to your key from elevenlabs.io/app/settings/api-keys.");
  try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch { throw new Error("ffmpeg is needed to trim and level the clips. Install it and try again."); }
  let credits = 0, done = 0; const failed: string[] = [], queue = [...todo];
  const one = async (w: Want) => {
    for (let tries = 0; ; tries++) {
      const r = await fetch(`${API}/text-to-speech/${cast.voice}/with-timestamps`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json" }, body: JSON.stringify({ text: w.say.replaceAll("{beep}", "…"), model_id: cast.model, voice_settings: cast.settings }) });
      if ((r.status === 429 || r.status >= 500) && tries < 5) { await new Promise((f) => setTimeout(f, 2000 * 2 ** tries)); continue; }
      if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
      credits += Number(r.headers.get("character-cost") ?? w.say.length);
      const s = (await r.json()) as Spoken;
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "pipe:0", "-filter_complex", filter(w.say, s.alignment), "-map", "[o]", "-ar", "32000", "-ac", "1", "-b:a", "56k", join(clips, `${w.h}.mp3`)], { input: Buffer.from(s.audio_base64, "base64") });
      if (++done % 25 === 0) console.log(`  ${done} of ${todo.length}, ${credits} credits`);
      return;
    }
  };
  await Promise.all([0, 1, 2].map(async () => { for (let w = queue.shift(); w; w = queue.shift()) try { await one(w); } catch (e) { failed.push(`${w.id}: ${(e as Error).message}`); if (/ 401|quota|^.*: 401/.test(failed.at(-1)!)) queue.length = 0; } }));
  console.log(`Recorded ${done} for ${credits} credits.`);
  if (failed.length) console.log(`${failed.length} failed, run the command again for them:\n  ${failed.slice(0, 5).join("\n  ")}`);
}
/** ffmpeg filter for one take: trimmed and levelled, with a beep wherever the voice paused for a missing word. */
function filter(say: string, al: Spoken["alignment"]): string {
  if (!say.includes("{beep}")) return `[0:a]${TRIM},${LOUD}[o]`;
  const { characters: ch, character_start_times_seconds: from, character_end_times_seconds: to } = al, f: string[] = [], parts: string[] = [];
  let pos: number | null = 0;
  ch.forEach((c, i) => {
    if (c !== "…" || pos === null) return;
    const k = parts.length / 2, next = ch.findIndex((x, j) => j > i && /[\p{L}\p{N}]/u.test(x));
    f.push(`[0:a]atrim=${pos.toFixed(3)}:${((i ? to[i - 1] : 0) + 0.06).toFixed(3)},asetpts=N/SR/TB,aresample=44100,aformat=channel_layouts=mono[p${k}]`,
      `sine=f=880:d=${BEEP}:r=44100,volume=0.35,afade=t=in:d=0.02,afade=t=out:st=${BEEP - 0.03}:d=0.03,apad=pad_dur=0.1,adelay=80,aformat=channel_layouts=mono[b${k}]`);
    parts.push(`[p${k}]`, `[b${k}]`); pos = next < 0 ? null : from[next] - 0.04;
  });
  if (pos !== null) { f.push(`[0:a]atrim=start=${(pos as number).toFixed(3)},asetpts=N/SR/TB,aresample=44100,aformat=channel_layouts=mono[tail]`); parts.push("[tail]"); }
  return `${f.join(";")};${parts.join("")}concat=n=${parts.length}:v=0:a=1,${TRIM},${LOUD}[o]`;
}
