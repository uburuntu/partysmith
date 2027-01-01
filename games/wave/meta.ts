import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Same Wavelength"),
  tagline: msg("Guess the number behind the hint"),
  rules: [
    msg("You get a number from 0 to 100. Zero is \"No big deal\", a hundred is \"Disaster\"."),
    msg("Describe it in a word or two. For 36, \"burnt dinner\" works."),
    msg("The others guess the number. The closer they get, the more you all score."),
  ],
  minutes: [7, 10], min: 3, max: 24,
});
