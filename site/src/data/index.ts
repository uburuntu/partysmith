// All texts of the pages, by language.
import type { Game, Lang, Texts } from "./types.ts";
import { GAMES } from "./en/games.ts"; import { GROUPS, OCCASIONS } from "./en/occasions.ts"; import { GUIDES } from "./en/guides.ts"; import { LISTS } from "./en/lists.ts"; import { PLAYERS } from "./en/players.ts"; import { LIKE } from "./en/like.ts"; import { SCREENS } from "./en/screens.ts";
import * as games from "./ru/games.ts"; import * as occasions from "./ru/occasions.ts"; import * as guides from "./ru/guides.ts"; import * as lists from "./ru/lists.ts"; import * as players from "./ru/players.ts"; import * as like from "./ru/like.ts"; import * as screens from "./ru/screens.ts";
export const TEXTS: Record<Lang, Texts> = {
  en: { GAMES, OCCASIONS, GROUPS, GUIDES, LISTS, PLAYERS, LIKE, SCREENS },
  ru: { ...games, ...occasions, ...guides, ...lists, ...players, ...like, ...screens },
};
export const LANGS: Lang[] = ["en", "ru"];
export const game = (lang: Lang, slug: string): Game => { const g = TEXTS[lang].GAMES.find((g) => g.slug === slug); if (!g) throw new Error(`There is no game "${slug}"`); return g; };
/** Static paths for a template in pages/[...lang]: English has no prefix, other languages have theirs. */
export const paths = <T>(of: (t: Texts) => T[], slug: (x: T) => string) => LANGS.flatMap((lang) => of(TEXTS[lang]).map((x) => ({ params: { lang: lang === "en" ? undefined : lang, slug: slug(x) }, props: { lang, x } })));
export const both = () => LANGS.map((lang) => ({ params: { lang: lang === "en" ? undefined : lang }, props: { lang } }));
/** Where a link like "guides/big-groups" leads, and what it is called. For "Read next". */
export function link(lang: Lang, to: string): { href: string; name: string } {
  if (to === "play") return { href: href(lang, "/play"), name: lang === "ru" ? "Играть сегодня" : "Play tonight" };
  const [kind, slug] = to.includes("/") ? to.split("/") : ["guides", to], t = TEXTS[lang];
  const name = { guides: () => t.GUIDES.find((g) => g.slug === slug)?.title, lists: () => t.LISTS.find((l) => l.slug === slug)?.title, for: () => t.OCCASIONS.find((o) => o.slug === slug)?.title, players: () => t.PLAYERS.find((p) => String(p.n) === slug)?.title, like: () => t.LIKE.find((l) => l.slug === slug)?.title, on: () => t.SCREENS.find((s) => s.slug === slug)?.title, games: () => t.GAMES.find((g) => g.slug === slug)?.title }[kind]?.();
  if (!name) throw new Error(`"${to}" leads nowhere in ${lang}`); return { href: href(lang, `/${kind}/${slug}`), name };
}
export const href = (lang: Lang, path: string) => (lang === "en" ? path : `/${lang}${path === "/" ? "" : path}`);
