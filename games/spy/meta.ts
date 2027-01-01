import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Impostor"),
  tagline: msg("Somebody here doesn't know the word"),
  rules: [
    msg("Twelve words on the screen. One is secret, and everybody knows it except the impostor."),
    msg("Everybody writes a hint: clear to friends, useless to the impostor."),
    msg("Argue and vote. A caught impostor can still guess the word."),
  ],
  minutes: [10, 13], min: 4, max: 24,
});
