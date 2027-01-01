// Pages with the games' own material, useful also without the games. They are made from the content files, so they grow with them.
import jokes from "../../../games/punchline/content/en.json" with { type: "json" };
import who from "../../../games/which-one-of-us/content/en.json" with { type: "json" };
import top from "../../../games/top-answers/content/en.json" with { type: "json" };
import lies from "../../../games/fib/content/en.json" with { type: "json" };
import croc from "../../../games/charades/content/en.json" with { type: "json" };
import spy from "../../../games/impostor/content/en.json" with { type: "json" };
import wave from "../../../games/same-wavelength/content/en.json" with { type: "json" };
import clock from "../../../games/twelve-strikes/content/en.json" with { type: "json" };
import doodles from "../../../games/bad-art/content/en.json" with { type: "json" };
import gossip from "../../../games/broken-telephone/content/en.json" with { type: "json" };
export interface Line { text: string; more?: string; url?: string }
export interface List { slug: string; game: string; title: string; about: string; lede: string; use: string; parts: { name?: string; lines: Line[] }[]; n: number }
const t = (xs: string[]): Line[] => xs.map((text) => ({ text }));
const list = (x: Omit<List, "n">): List => ({ ...x, n: x.parts.reduce((a, p) => a + p.lines.length, 0) });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const N = { who: who.questions.length, top: top.questions.length, lies: lies.facts.length, jokes: jokes.prompts.length + jokes.finals.length, croc: croc.pose.length + croc.poseAndSound.length + croc.act.length + croc.actAndSound.length, clock: clock.categories.reduce((n, c) => n + c.questions.length, 0), draw: doodles.tasks.length + gossip.ideas.length };
export const LISTS: List[] = [
  list({ slug: "most-likely-to-questions", game: "which-one-of-us", title: `${N.who} "most likely to" questions that hurt nobody`, about: `${N.who} most-likely-to questions for friends, families and colleagues, with a title for the winner. Nothing about looks, money, drinking or exes.`,
    lede: "Read one aloud, count to three, and everybody points. The title in the second line goes to whoever gets the most fingers.", use: "Good teasing is something the person would repeat themselves. That is the rule we wrote these by, and the one to use for your own.", parts: [{ lines: who.questions.map((q) => ({ text: `Which one of us ${q.text}?`, more: q.title })) }] }),
  list({ slug: "charades-words", game: "charades", title: `${N.croc} charades words, sorted by how to show them`, about: `${N.croc} charades words and ideas for children and adults: things you can show with one pose, with noises, or only by acting them out.`,
    lede: "Not every word works in every way. A giraffe is one pose, a hamster has to move. So the list is sorted by what it takes.", use: "Sixty seconds per person is enough. Two words the performer has to act better than one good player.", parts: [{ name: "One pose is enough", lines: t(croc.pose) }, { name: "A pose, and it makes a noise", lines: t(croc.poseAndSound) }, { name: "You have to move", lines: t(croc.act) }, { name: "Movement and noise", lines: t(croc.actAndSound) }] }),
  list({ slug: "funny-fill-in-the-blank-prompts", game: "punchline", title: `${N.jokes} funny prompts to finish`, about: `${N.jokes} fill-in-the-blank prompts for a party: one line, everybody finishes it on paper or on the phone, the room votes.`,
    lede: "Everybody gets the same line, writes an ending and folds the paper. Read them all in the same flat voice. Vote.", use: "{name} is a person in the room. Take turns, so that everybody gets teased once.", parts: [{ name: "For a duel", lines: t(jokes.prompts) }, { name: "For the final: everybody answers the same one", lines: t(jokes.finals) }] }),
  list({ slug: "survey-questions", game: "top-answers", title: `${N.top} survey questions to play like Family Feud`, about: `${N.top} survey-style questions for a home version of Family Feud. No prepared statistics needed: your guests are the survey.`,
    lede: "You need no list of answers from a hundred strangers. Everybody writes three answers, and an answer scores for each person who wrote it too.", use: "Accept \"charger\" for \"phone charger\". In the game that happens by itself.", parts: [{ lines: top.questions.map((q) => ({ text: q.text })) }] }),
  list({ slug: "strange-facts", game: "fib", title: `${N.lies} strange facts that sound like lies, with sources`, about: `${N.lies} true facts that nobody believes, each with the explanation and a source. For a bluffing game or to win an argument.`,
    lede: "Read the fact without the last words, let everybody invent an ending, and mix the truth in. Each has a source, because somebody will object.", use: "The best lie is a little boring. Exact numbers help.", parts: [{ lines: lies.facts.map((f) => ({ text: f.text.replace("____", f.truth), more: f.why, url: f.url })) }] }),
  list({ slug: "quiz-questions", game: "twelve-strikes", title: `${N.clock} quiz questions with answers, from easy to cruel`, about: `${N.clock} general knowledge quiz questions with answers and a remark for the host, by topic.`,
    lede: "Every answer comes with something to say about it, so that a quiz sounds like a host and not like an exam.", use: "Three topics and four questions each are enough. Nobody has ever asked for a longer quiz.", parts: clock.categories.map((c) => ({ name: c.name, lines: c.questions.map((x) => ({ text: x.q, more: `${x.right}. ${x.about}` })) })) }),
  list({ slug: "drawing-ideas", game: "bad-art", title: `${N.draw} drawing ideas for people who can't draw`, about: `${N.draw} funny things to draw for a party game: animals with jobs, scenes that go wrong, and grandma winning at arm wrestling.`,
    lede: "One minute, one finger, no letters. The worse the drawing, the better the game.", use: "For a chain game take the scenes, for a guessing game the single things.", parts: [{ name: "Single things", lines: t(doodles.tasks) }, { name: "Whole scenes", lines: t(gossip.ideas) }] }),
  list({ slug: "impostor-words", game: "impostor", title: `Word lists for the impostor game: ${spy.topics.length} topics`, about: `${spy.topics.length} topics with twelve words each for the impostor or spy word game. Print one, pick a word, don't tell one person.`,
    lede: "Put a list on the table. Everybody but one knows which word it is. Each says one hint, then you vote.", use: "Words in a list should be close to each other. If one hint is enough, the list is too easy.", parts: spy.topics.map((x) => ({ name: x.name, lines: t(x.words.map(cap)) })) }),
  list({ slug: "scales-for-wavelength", game: "same-wavelength", title: `${wave.scales.length} scales for a Wavelength-style game`, about: `${wave.scales.length} pairs of opposites for a guessing game about opinions: from trifle to disaster, from rubbish to heirloom.`,
    lede: "One person gets a secret number from 0 to 100 and says something that belongs exactly there. The others guess the number.", use: "The best scales have no right answer. They start an argument, and that is the game.", parts: [{ lines: wave.scales.map(([a, b]: string[]) => ({ text: `${a} ... ${b}` })) }] }),
];
