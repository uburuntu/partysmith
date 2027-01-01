import { defineGame } from "partysmith/engine/shared/types.ts";
import { msg } from "partysmith/engine/shared/msg.ts";

export default defineGame({
  title: msg("True or Anna"),
  tagline: msg("How well do you know her, really?"),
  rules: [msg("A story about Anna appears on the big screen."), msg("Decide on your phone: did it happen?"), msg("Right answers score. Quick ones score a little more.")],
  minutes: [5, 7], min: 2, max: 24,
});
