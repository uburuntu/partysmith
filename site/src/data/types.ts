// What the pages are made of. Each language has its own texts in data/en and data/ru, and the same templates.
export type Lang = "en" | "ru";
export interface Game {
  /** The folder in games/, the address on the site and the name of its pictures */ slug: string; name: string; /** What it is */ line: string; /** What it is, on the cards, where the picture explains the rest */ joke: string; bg: string; ink: string;
  kind: "write" | "draw" | "talk" | "guess" | "move"; min: number; max: number; minutes: [number, number];
  title: string; /** For search results, up to 160 letters */ meta: string; about: string;
  how: string[]; best: string; notFor: string; tip: string; many: string;
  samplesAre: string; samples: string[]; change: { file: string; text: string };
  /** A known game with the same idea */ like?: string;
}
/** {who} in a text becomes the name the visitor typed, or `who`. */
export interface Occasion { slug: string; group: string; name: string; title: string; about: string; lede: string; plan: [when: string, game: string, why: string][]; lines: string[]; care: string; moment?: string; who: string; ask?: string; more: string[] }
/** A guide answers one question. HTML in strings, because nobody but us writes them. `more`: which pages help after it. */
export interface Guide { slug: string; title: string; about: string; short: string; html: string; faq?: [string, string][]; more?: string[] }
export interface Line { text: string; more?: string; url?: string }
export interface List { slug: string; /** The game that plays with it. Without one the list stands for itself */ game: string; title: string; about: string; lede: string; use: string; parts: { name?: string; lines: Line[] }[]; n: number }
/** So many people: what changes, and what to play. */
export interface Players { n: number; title: string; about: string; lede: string; /** What changes with so many */ changes: string; /** The best games, and why just now */ best: [game: string, why: string][]; evening: string; avoid: string; faq?: [string, string][] }
/** Next to a known game. */
export interface Like { slug: string; /** Its name */ name: string; game?: string; title: string; about: string; lede: string; rows: [what: string, theirs: string, ours: string][]; theirs: string[]; ours: string[]; more: string; maker: string }
/** A way to get the big screen onto a screen. */
export interface Screen { slug: string; name: string; /** In one line, for the table of all */ way: string; title: string; about: string; lede: string; steps: string[]; html: string; faq: [string, string][] }
export interface Texts { GAMES: Game[]; OCCASIONS: Occasion[]; GROUPS: [string, string][]; GUIDES: Guide[]; LISTS: List[]; PLAYERS: Players[]; LIKE: Like[]; SCREENS: Screen[] }
