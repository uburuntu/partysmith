import { list, object, text } from "../../engine/shared/shape.ts";

/** {name} becomes somebody in the room who isn't answering. Keep it kind: grandparents and teenagers play together. */
export interface Content { prompts: string[]; finals: string[]; canned: string[] }
export const shape = object({
  prompts: list(text({ max: 90, what: "an unfinished line or a question, {name} is a random guest" }), 48),
  finals: list(text({ max: 90, what: "the last line, answered by everybody" }), 2),
  canned: list(text({ max: 60, what: "ready answers for those who are stuck" }), 20),
});
/** What the host reads aloud: [the text as the game asks for it, the words to say]. "=" marks the answer to a question. Lines with a player's name are different every time, so they stay silent. */
export const readings = (c: Content): [string, string][] => [...c.prompts, ...c.finals].filter((p) => !p.includes("{name}")).map((p) => [p, /[.!?…:]$/.test(p) ? p : p.replace(/_{2,}/g, "…") + (ASKS.test(p) ? "?" : ".")]);
const ASKS = /^((О|За|С|На|В|Из|Для|По|К|У) )?(что|чего|чему|чем|чём|как|какой|какая|какое|какие|какую|каким|какого|почему|зачем|кто|кого|кому|где|куда|откуда|сколько)[ ,]|^(what|how|who|why|where|when|which)\b/i;
