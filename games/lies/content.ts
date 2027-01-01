import { sentence } from "../../engine/shared/msg.ts";
import { list, object, text } from "../../engine/shared/shape.ts";

/** `accept`: other wordings of the truth and other true answers, refused when somebody types them as a lie. `url`: where the fact was checked. Neither leaves the server. */
export interface Fact { text: string; truth: string; form: string; accept: string[]; lies: string[]; why: string; url?: string }
export interface Content { facts: Fact[] }
export const shape = object({
  facts: list(object({
    text: text({ max: 140, has: "____", what: "a true fact with a gap" }), truth: text({ max: 40, what: "what belongs in the gap" }),
    form: text({ max: 60, what: "what kind of answer is needed: one word, a number" }), accept: list(text({ max: 60 }), 0), lies: list(text({ max: 40 }), 4, { what: "ready lies" }),
    why: text({ max: 170, what: "one sentence shown after the truth" }), url: text({ optional: true, what: "the source" }),
  }), 14),
});
/** What the host reads aloud: [the text as the game asks for it, the words to say]. "=" marks the answer to a question. {beep} is a beep in place of the missing word. */
export const readings = (c: Content): [string, string][] => c.facts.flatMap((f) => [[f.text, sentence(f.text.replace(/_{2,}/g, " {beep} "))], ["=" + f.text, `${sentence(f.text.replace(/_{2,}/g, f.truth))} ${sentence(f.why)}`]]);
