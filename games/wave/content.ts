import { list, object, text } from "../../engine/shared/shape.ts";

/** The left and the right end of the dial. */
export interface Content { scales: [string, string][] }
export const shape = object({ scales: list(list(text({ max: 26 }), 2, { max: 2, what: "left end, right end" }), 24) });
