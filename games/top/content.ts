import { list, object, text } from "../../engine/shared/shape.ts";

/** `same`: wordings that mean one thing and don't look alike, [["phone", "mobile"]]. Plurals, articles and small typos are matched anyway. */
export interface Question { text: string; same?: string[][] }
export interface Content { questions: Question[] }
export const shape = object({
  questions: list(object({
    text: text({ max: 80, what: "something with a few obvious answers and no right one" }),
    same: { ...list(list(text({ max: 40 }), 2), 0, { what: "groups of words that count as one answer" }), optional: true },
  }), 24),
});
/** What the host reads aloud: [the text as the game asks for it, the words to say]. */
export const readings = (c: Content): [string, string][] => c.questions.map((q) => [q.text, /[.?!]$/.test(q.text) ? q.text : q.text + "."]);
