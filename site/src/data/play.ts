import type { Lang } from "./types.ts";
/** Address of our open server, where anybody may start a room. PLAY_URL="" builds a site that doesn't mention it. */
export const PLAY: string = process.env.PLAY_URL ?? "https://play.partysmith.app", PLAY_HOST = PLAY.replace("https://", "");
/** What a person says to their agent. The file is this site's copy of skills/partysmith/SKILL.md. */
export const SKILL = "https://partysmith.app/skill.md", sayTo = (who: string, lang: Lang = "en") => (lang === "ru" ? `Прочитай ${SKILL} и сделай вечеринку. Главный герой: ${who}` : `Read ${SKILL} and make a party for ${who}`);
