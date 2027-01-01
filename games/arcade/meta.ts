import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Thumb Olympics"),
  tagline: msg("Seven tiny games on your phone"),
  rules: [
    msg("Everybody plays at once, each on their own phone."),
    msg("The screen shows what to do before each event."),
    msg("The higher you finish, the more you score."),
  ],
  minutes: [6, 8], min: 1, max: 24,
});
