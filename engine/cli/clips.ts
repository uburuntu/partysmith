// partysmith clips: the recorded host is too big for an npm package, so a language is downloaded when it is wanted.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EVENT_DIR, readJson, ROOT } from "../server/paths.ts";

const FROM = process.env.CLIPS_URL ?? "https://github.com/uburuntu/partysmith/releases/download/voices-1";
export async function download(lang: string): Promise<void> {
  const index = readJson<Record<string, { h: string }>>(join(ROOT, "voices", lang, "pack.json"));
  if (!index) throw new Error(`There is no recorded voice in "${lang}". You can record one: partysmith voice ${lang}`);
  const at = join(EVENT_DIR ?? ROOT, "voices", lang, "clips"), pack = join(at, "pack.tar.gz");
  console.log(`Downloading the voice pack "${lang}"...`);
  const r = await fetch(`${FROM}/${lang}.tar.gz`);
  if (!r.ok) throw new Error(`${FROM}/${lang}.tar.gz answered ${r.status}. The games work without a voice too.`);
  mkdirSync(at, { recursive: true }); writeFileSync(pack, Buffer.from(await r.arrayBuffer()));
  execFileSync("tar", ["-xzf", pack, "-C", at]); rmSync(pack);
  const have = new Set(readdirSync(at)), all = Object.values(index);
  console.log(`${all.filter((c) => have.has(`${c.h}.mp3`)).length} of ${all.length} clips are in ${at}`);
}
