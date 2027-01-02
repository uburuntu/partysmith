import { TEXTS } from "../data/index.ts"; import { PLAY } from "../data/play.ts";
const U = "https://partysmith.app", { GAMES, GUIDES, LIKE, LISTS, OCCASIONS, PLAYERS, SCREENS } = TEXTS.en;
export const GET = () => new Response(`# Partysmith

> Party games about the people in the room: one TV, phones as controllers, twelve games, up to 24 players, English and Russian. Source available, free for private and in-house events of up to 100 people. Runs on a laptop without internet, on a server, or on our open server.

## For agents
- [Make a party](${U}/skill.md): how to interview the host, write the questions, set up and test
- [Settings](${U}/docs/settings.md), [write a game](${U}/docs/games.md), [engine](${U}/docs/engine.md), [hosting](${U}/docs/hosting.md), [sounds and pictures](${U}/docs/assets.md)
${PLAY ? `\n## Play without setup\n- ${PLAY}/tv on the big screen, then scan the code with the phones\n` : ""}
## Games
${GAMES.map((g) => `- [${g.name}](${U}/games/${g.slug}): ${g.line}. ${g.min} to ${g.max} people, ${g.minutes.join(" to ")} minutes`).join("\n")}

## Occasions
${OCCASIONS.map((o) => `- [${o.name}](${U}/for/${o.slug})`).join("\n")}

## Guides
${GUIDES.map((g) => `- [${g.short}](${U}/guides/${g.slug})`).join("\n")}

## By number of people
${PLAYERS.map((p) => `- [${p.n} people](${U}/players/${p.n})`).join("\n")}

## Getting it onto a screen
${SCREENS.map((s) => `- [${s.name}](${U}/on/${s.slug}): ${s.way}`).join("\n")}

## Compared with known games
${LIKE.map((l) => `- [${l.name}](${U}/like/${l.slug})`).join("\n")}

## Questions and words
${LISTS.map((l) => `- [${l.title}](${U}/lists/${l.slug})`).join("\n")}

## In Russian
- [Partysmith по-русски](${U}/ru), with its own questions: [игры](${U}/ru/games), [поводы](${U}/ru/for), [списки](${U}/ru/lists)

## Terms
- [What it costs](${U}/cost), [license](${U}/license), [privacy](${U}/privacy)
`);
