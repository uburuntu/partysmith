import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Great Minds"),
  tagline: msg("Give the hint nobody else gives"),
  rules: [
    msg("One person guesses a word, the others write one hint each."),
    msg("Matching hints burn. Think of what nobody else will write."),
    msg("Guessed it? Points for the guesser and for every hint that survived."),
  ],
  minutes: [9, 12], min: 3, max: 24,
});
