import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Fib"),
  tagline: msg("Find the truth in a pile of lies"),
  rules: [
    msg("The screen shows a true fact with a hole in it."),
    msg("Fill the hole with a lie people will believe."),
    msg("Then find the truth. You are paid for every person you fool."),
  ],
  minutes: [10, 12], min: 2, max: 24,
});
