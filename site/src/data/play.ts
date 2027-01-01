/** Address of our open server, where anybody may start a room. PLAY_URL="" builds a site that doesn't mention it. */
export const PLAY: string = process.env.PLAY_URL ?? "https://play.partysmith.app", PLAY_HOST = PLAY.replace("https://", "");
/** What a person says to their agent. The file is this site's copy of skills/partysmith/SKILL.md. */
export const SKILL = "https://partysmith.app/skill.md", sayTo = (who: string) => `Read ${SKILL} and make a party for ${who}`;
/** Is the package on npm? Until it is, nobody may be told to run `npx partysmith`: whoever takes that name first could run anything. NPM=1 switches it on. */
export const NPM = process.env.NPM === "1";
/** The same party from a copy of the repository. */
export const CLONE = "git clone https://github.com/uburuntu/partysmith\ncd partysmith && npm ci\nnode bin/partysmith.js new ../party\nnode bin/partysmith.js dev --event ../party";
