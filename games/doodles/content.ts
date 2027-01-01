import { list, object, text } from "../../engine/shared/shape.ts";

/** What people draw: two to five absurd words that anybody can manage with a finger. Capital first letter and no full stop, like the invented titles. */
export interface Content { tasks: string[]; decoys: string[] }
export const shape = object({
  tasks: list(text({ max: 45 }), 48),
  decoys: list(text({ max: 45, what: "extra titles for small companies, never drawn" }), 12),
});
