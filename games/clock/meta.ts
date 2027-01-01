import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Twelve Strikes"),
  tagline: msg("Twelve questions, and the clock is ticking"),
  rules: [
    msg("One try for every question."),
    msg("The faster the right answer, the more points."),
    msg("Right answers in a row earn a bonus, and the last question counts double."),
  ],
  minutes: [7, 9], min: 1, max: 24,
});
