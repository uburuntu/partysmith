import { list, object, text } from "../../engine/shared/shape.ts";

/** One common noun each: something that can be hinted at with one word in many ways. */
export interface Content { words: string[] }
export const shape = object({ words: list(text({ max: 20 }), 40) });
