// partysmith new: a folder for one party. It works at once; everything in it is an example to be changed or deleted.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ROOT } from "../server/paths.ts";

const EXAMPLE: Record<string, string[]> = {
  en: ["{name} writes a cookbook. What is the first recipe?", "The one thing we should never have let {name} organise", "What does {name} whisper to the cat?"],
  ru: ["{name} пишет поваренную книгу. Какой рецепт первый?", "Чего ни в коем случае нельзя поручать {name}?", "Что {name} шепчет коту?"],
};
export function create(dir: string, o: { name?: string; lang: string }): void {
  if (existsSync(dir) && readdirSync(dir).some((f) => !f.startsWith("."))) throw new Error(`${dir} is not empty. Choose another folder: partysmith new my-party`);
  if (!EXAMPLE[o.lang]) throw new Error(`There are no texts in "${o.lang}" yet, only in ${Object.keys(EXAMPLE).join(" and ")}. Start with one of them, then see "Another language" in docs/settings.md`);
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")), name = o.name ?? "Our party", { lang } = o;
  const put = (file: string, text: string | object) => { const at = join(dir, file); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, typeof text === "string" ? text : JSON.stringify(text, null, 2) + "\n"); };
  put("event.json", { name, tagline: "", langs: [lang], colors: { bg: "#123c69", accent: "#ffc233", ink: "#ffffff" } });
  put(`games/punchline/content/${lang}.json`, { $schema: "../../../schemas/punchline.json", add: true, prompts: EXAMPLE[lang] });
  // The exact version: nothing may change by itself in the week of the party.
  put("package.json", { private: true, type: "module", scripts: { dev: "partysmith dev", check: "partysmith check", start: "partysmith start" }, dependencies: { partysmith: version } });
  put(".gitignore", "node_modules\ndist\ndata\nvoices/*/clips\n");
  put("Dockerfile", `FROM ghcr.io/uburuntu/partysmith:${version}\nCOPY . /event\n`);
  put(".dockerignore", "node_modules\ndist\ndata\n.git\n");
  put("AGENTS.md", `# ${name}

A party made with Partysmith ${version}. This folder holds only what is special about it; a file here wins over the one at the same path in the package.

Read \`node_modules/partysmith/skills/partysmith/SKILL.md\` before doing anything: it says how to interview the host, what can be changed and how to test it.

- \`event.json\`: name, colours, languages, games, the big moment
- \`games/<id>/content/<lang>.json\`: texts. \`"add": true\` puts them in front of ours, without it they replace ours
- \`npm run dev\` to play, \`npm run check\` after every change to texts or settings

What is written here about guests stays here: no names, photos or jokes in public places.
`);
  console.log(`${dir} is ready.

  cd ${dir}
  npm install
  npm run dev

Open http://localhost:8787/tv on the big screen and http://localhost:8787 on the phones.`);
}
