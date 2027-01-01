import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Bad Art"),
  tagline: msg("What on earth is this drawing?"),
  rules: [
    msg("Draw your secret task on the phone."),
    msg("Invent a fake title for everybody else's drawing."),
    msg("Points for finding the real title, and for everyone who fell for yours."),
  ],
  minutes: [10, 14], min: 3, max: 24,
});
