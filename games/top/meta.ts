import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Top Answers"),
  tagline: msg("Write what everybody else will write"),
  rules: [
    msg("Everybody gets the same question and writes three answers."),
    msg("An answer scores for every person who wrote it too."),
    msg("Don't be original. Be obvious."),
  ],
  minutes: [7, 10], min: 3, max: 24,
});
