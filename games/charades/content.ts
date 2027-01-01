import { list, object, text } from "../../engine/shared/shape.ts";

/** Words by what can be done with them. A trumpet can be posed and heard, "peels a potato" can only be acted. */
export interface Content { pose: string[]; poseAndSound: string[]; act: string[]; actAndSound: string[] }
const words = (what: string) => list(text({ max: 40 }), 30, { what });
export const shape = object({
  pose: words("one frozen pose is enough"), poseAndSound: words("a pose or a noise"),
  act: words("needs movement"), actAndSound: words("movement or a noise"),
});
