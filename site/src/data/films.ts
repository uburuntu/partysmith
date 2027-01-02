// The films: on the front page all three, on the page of a game its own. English, with captions.
import PICS from "./pics.json";
export interface Film { file: string; game: string; name: string; label: string; about: string; seconds: number; date: string }
export const FILMS: Film[] = [
  { file: "granny", game: "punchline", name: "Granny was going to sit quietly", label: "Granny at Punchline", about: "A plasticine granny, a phone and one unfinished line: how Punchline turns the quietest guest into the funniest.", seconds: 24, date: "2027-01-01" },
  { file: "which", game: "which-one-of-us", name: "The walrus has a lawyer now", label: "A walrus at Which One of Us?", about: "The room votes in secret, and the walrus wins a title he didn't ask for: Which One of Us? in half a minute.", seconds: 27, date: "2027-01-01" },
  { file: "impostor", game: "impostor", name: "Nobody told the egg", label: "An egg at Impostor", about: "Everybody knows the secret word except the egg. One hint each, and a vote: Impostor in half a minute.", seconds: 23, date: "2027-01-01" },
];
export const poster = (f: Film) => `/img/${(PICS as any)[`film-${f.file}`].webp.at(-1)[1]}`;
export const video = (f: Film) => ({ "@context": "https://schema.org", "@type": "VideoObject", name: f.name, description: f.about, thumbnailUrl: `https://partysmith.app${poster(f)}`, uploadDate: `${f.date}T20:00:00Z`, duration: `PT${f.seconds}S`, contentUrl: `https://partysmith.app/films/${f.file}.mp4`, inLanguage: "en" });
