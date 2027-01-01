import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Punchline"),
  tagline: msg("Two answers fight for the bigger laugh"),
  rules: [
    msg("You get two unfinished lines. Finish them so that the room laughs."),
    msg("Answers meet in duels, and everybody else picks the winner."),
    msg("Stuck? \"Hand me a joke\" saves you for half the points."),
  ],
  minutes: [12, 15], min: 3, max: 24,
});
