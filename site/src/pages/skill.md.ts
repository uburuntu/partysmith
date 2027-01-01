import { md, text } from "../lib/docs.ts";
// The web copy of the skill. In a party's folder the same text comes with the installed version, and that one is right about it.
const NOTE = `> You are reading the newest version at https://partysmith.app/skill.md. Nothing is installed yet? Start with section 1, and section 2 makes the folder. Once it exists, read \`node_modules/partysmith/skills/partysmith/SKILL.md\` there instead: it matches the version that the party uses.\n`;
export const GET = () => md(text("skills/partysmith/SKILL.md").replace(/\n# Partysmith\n/, `\n# Partysmith\n\n${NOTE}`));
