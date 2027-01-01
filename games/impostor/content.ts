import { list, object, text } from "../../engine/shared/shape.ts";

/** Twelve words per topic: close enough to hide among, different enough to hint at. */
export interface Topic { name: string; words: string[] }
export interface Content { topics: Topic[] }
export const shape = object({ topics: list(object({ name: text({ max: 28 }), words: list(text({ max: 24 }), 12, { max: 12 }) }), 8) });
