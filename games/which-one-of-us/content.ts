import { list, object, text } from "../../engine/shared/shape.ts";

/** `text` ends the phrase "Which one of us..."; `title` is what the chosen one is called. Titles must suit anybody from 14 to 90.
 * Warm teasing only: no looks, weight, age, money, health, love life or drinking. */
export interface Content { questions: { text: string; title: string }[] }
export const shape = object({ questions: list(object({ text: text({ max: 80, what: "the end of the phrase, without a question mark" }), title: text({ max: 40 }) }), 20) });
/** What the host reads aloud: [the text as the game asks for it, the words to say]. "=" marks the answer to a question. */
export const readings = (c: Content, t: (en: string) => string): [string, string][] => c.questions.map((q) => [q.text, `${t("Which one of us")} ${q.text}?`]);
