// Texts that the server writes and the screens translate. The server speaks English and never knows who is reading.
/** An English text, or one with values to put in: ["{n} of {of}", { n: 3, of: 8 }]. */
export type Msg = string | [text: string, values: Record<string, string | number>];
/** Marks a text for translation. `partysmith check` finds every `msg("...")` and `t("...")` in the code. */
export const msg = (text: string, values?: Record<string, string | number>): Msg => (values ? [text, values] : text);
/** Starts with a capital and ends with a mark, so that a voice reads it as a sentence. */
export const sentence = (s: string): string => s[0].toUpperCase() + s.slice(1) + (/[.!?…:]$/.test(s) ? "" : ".");
