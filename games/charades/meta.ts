import { defineGame } from "../../engine/shared/types.ts";
import { msg } from "../../engine/shared/msg.ts";

export default defineGame({
  title: msg("Charades"),
  tagline: msg("One performs, the others shout"),
  rules: [
    msg("Your turn? Stand up. The word is in your phone, the wheel decides how you show it."),
    msg("Tap the name of whoever got it. You both score and you get a new word."),
    msg("Three quick ones in a row earn a bonus. Three skips per turn."),
  ],
  minutes: [8, 11], min: 3, max: 24, quiet: true,
});
