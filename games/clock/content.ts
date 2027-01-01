import { sentence } from "../../engine/shared/msg.ts";
import { list, number, object, text } from "../../engine/shared/shape.ts";

/** `level`: 1 easy, 3 hard. Easy questions come first. `about` is a sentence shown with the answer. */
export interface Question { level: number; q: string; right: string; wrong: string[]; about: string }
export interface Content { categories: { name: string; questions: Question[] }[] }
export const shape = object({
  categories: list(object({
    name: text({ max: 24 }),
    questions: list(object({ level: number(1, 3), q: text({ max: 120 }), right: text({ max: 40 }), wrong: list(text({ max: 40 }), 3, { max: 3 }), about: text({ max: 130 }) }), 1),
  }), 1, { what: "twelve or more categories give every question its own" }),
});
/** What the host reads aloud: [the text as the game asks for it, the words to say]. "=" marks the answer to a question. */
export const readings = (c: Content): [string, string][] => c.categories.flatMap((x) => x.questions).flatMap((q) => [[q.q, q.q], ["=" + q.q, `${sentence(q.right)} ${sentence(q.about)}`]]);
