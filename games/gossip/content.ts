import { list, object, text } from "../../engine/shared/shape.ts";

/** First lines for whoever can't think of one. Everything here can be drawn. */
export interface Content { ideas: string[] }
export const shape = object({ ideas: list(text({ max: 60 }), 30) });
