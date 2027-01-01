// The agent's texts, straight from the repository, readable at the domain. One source: nobody keeps two copies in step.
import { readFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = join(process.cwd(), ".."), HOME = "https://partysmith.app";
export const DOCS = ["settings", "games", "engine", "hosting"];
/** A file of the repository with links that work on the web. */
export function text(path: string): string {
  const dir = path.split("/").slice(0, -1);
  return readFileSync(join(ROOT, path), "utf8").replace(/\]\((?!https?:|#|mailto:)([^)#\s]+)(#[^)]*)?\)/g, (_, to: string, hash = "") => {
    const at = [...dir]; for (const p of to.split("/")) if (p === "..") at.pop(); else if (p !== ".") at.push(p);
    const f = at.join("/"), doc = /^docs\/(\w+)\.md$/.exec(f)?.[1];
    return `](${f === "skills/partysmith/SKILL.md" ? `${HOME}/skill.md` : f === "ASSETS.md" ? `${HOME}/docs/assets.md` : doc && DOCS.includes(doc) ? `${HOME}/docs/${doc}.md` : `https://github.com/uburuntu/partysmith/blob/main/${f}`}${hash})`;
  });
}
export const md = (s: string) => new Response(s, { headers: { "content-type": "text/markdown; charset=utf-8" } });
