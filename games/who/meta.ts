import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Which One of Us?"),
  tagline: msg("The room decides who would do it"),
  rules: [
    msg("The question is about somebody in this room."),
    msg("Secretly pick one person. Yourself is fine too."),
    msg("You score when you agree with the majority."),
  ],
  minutes: [6, 8], min: 3, max: 24,
});
