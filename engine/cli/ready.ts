// partysmith ready: is everything for the evening already on this computer? Run it at home, while there is still internet.
import { existsSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { addresses, boxed } from "../server/address.ts";
import { DIST, PORT } from "../server/config.ts";
import { EVENT } from "../server/event.ts";
import { EVENT_DIR, readJson, ROOT } from "../server/paths.ts";

export async function ready(): Promise<boolean> {
  let good = true;
  const say = (ok: boolean | null, text: string) => { if (ok === false) good = false; console.log(`${ok === null ? "note " : ok ? "ok   " : "fix  "} ${text}`); };
  const built = existsSync(join(DIST, "tv.html"));
  if (!built) { const { build } = await import("../build.ts"), { IDS } = await import("../server/games.ts"); await build({ games: IDS }); }
  say(true, "The screens are built");
  for (const lang of EVENT.langs) {
    const clips = [ROOT, EVENT_DIR].flatMap((d) => { const f = d && readJson<Record<string, { h: string }>>(join(d, "voices", lang, "pack.json")); return f ? Object.values(f) : []; });
    const have = new Set([ROOT, EVENT_DIR].flatMap((d) => { const at = d && join(d, "voices", lang, "clips"); return at && existsSync(at) ? readdirSync(at) : []; }));
    const n = clips.filter((c) => have.has(`${c.h}.mp3`)).length;
    if (!clips.length) say(null, `No recorded voice in "${lang}", the host will be silent`);
    else say(n === clips.length ? true : null, n === clips.length ? `The voice "${lang}" is here: ${n} clips` : `The voice "${lang}" has ${n} of ${clips.length} clips here, the rest will be silent. To get them: partysmith clips ${lang}`);
  }
  const near = addresses();
  if (near.length) { say(true, `Phones on the same Wi-Fi open ${near[0]}`); for (const a of near.slice(1)) say(null, `or ${a}, if this computer is in two networks`); }
  else say(EVENT.site ? null : false, boxed ? "Inside a container the address has to be told: ADDRESS=http://192.168.1.20:8787" : "This computer is in no network. Connect it to the Wi-Fi the guests will use");
  const free = await new Promise<boolean>((f) => { const s = createServer().once("error", () => f(false)).once("listening", () => s.close(() => f(true))).listen(PORT); });
  say(free ? true : null, free ? `Port ${PORT} is free` : `Something already uses port ${PORT}. If it isn't this party, choose another: --port 8790`);
  console.log(good ? "\nNothing here needs the internet. Tonight: partysmith start" : "\nFix these while there is internet.");
  if (near.length) console.log("If a phone can't open the address: turn mobile data off on it, allow incoming connections on this computer, and avoid a guest Wi-Fi, which often keeps devices apart.");
  return good;
}
