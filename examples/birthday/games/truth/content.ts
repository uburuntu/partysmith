import { list, object, text, yes } from "partysmith/engine/shared/shape.ts";

export interface Content { about: string; facts: { text: string; true: boolean; story: string }[] }
/** `partysmith check` holds the texts against this and explains mistakes. */
export const shape = object({
  about: text({ max: 20, what: "whose birthday it is" }),
  facts: list(object({ text: text({ max: 110 }), true: yes("did it happen?"), story: text({ max: 110, what: "what really happened, shown after the vote" }) }), 6),
});
/** What the host may read aloud: [the text on the screen, the words to say]. Recorded with `partysmith voice en`. */
export const readings = (c: Content): [string, string][] => c.facts.map((f) => [f.text, f.text]);
