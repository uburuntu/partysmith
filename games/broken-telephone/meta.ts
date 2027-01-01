import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Broken Telephone"),
  tagline: msg("Draw it, guess it, ruin it"),
  rules: [
    msg("Write anything. Somebody else will have to draw it."),
    msg("The next person sees only the drawing and writes what it is. And so on."),
    msg("At the end we leaf through the albums and vote for the funniest page."),
  ],
  minutes: [10, 13], min: 3, max: 24,
});
