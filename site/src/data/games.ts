// What the pages say about the games. Samples come from the very files the games play with, so the site can't promise other questions.
import jokes from "../../../games/punchline/content/en.json" with { type: "json" };
import who from "../../../games/which-one-of-us/content/en.json" with { type: "json" };
import top from "../../../games/top-answers/content/en.json" with { type: "json" };
import lies from "../../../games/fib/content/en.json" with { type: "json" };
import croc from "../../../games/charades/content/en.json" with { type: "json" };
import spy from "../../../games/impostor/content/en.json" with { type: "json" };
import solo from "../../../games/great-minds/content/en.json" with { type: "json" };
import wave from "../../../games/same-wavelength/content/en.json" with { type: "json" };
import clock from "../../../games/twelve-strikes/content/en.json" with { type: "json" };
import doodles from "../../../games/bad-art/content/en.json" with { type: "json" };
import gossip from "../../../games/broken-telephone/content/en.json" with { type: "json" };

export interface Game {
  /** The folder in games/, the address on the site and the name of its pictures */ slug: string; name: string; /** What it is */ line: string; /** What it is, on the cards, where the picture explains the rest */ joke: string; bg: string; ink: string;
  kind: "write" | "draw" | "talk" | "guess" | "move"; min: number; max: number; minutes: [number, number];
  /** What it is, in the words people search with. */
  search: string; title: string; about: string;
  how: string[]; best: string; notFor: string; tip: string; many: string;
  samplesAre: string; samples: string[]; change: { file: string; text: string };
  like?: string;
}
const q = clock.categories.flatMap((c) => c.questions.slice(0, 1).map((x) => x.q));
export const GAMES: Game[] = [
  { slug: "punchline", name: "Punchline", line: "Two answers fight for the bigger laugh", joke: "Finish the sentence. Beat your aunt", bg: "#3a0a1c", ink: "#fff6e6", kind: "write", min: 3, max: 24, minutes: [12, 15],
    search: "funny fill in the blank party game", title: "Punchline: a write-a-joke party game about your own friends",
    about: "Everybody gets the start of a joke on the phone and finishes it. Two answers to the same line meet on the big screen, without names, and the room votes. Then the names appear, and somebody's aunt turns out to be the funniest person in the building.",
    how: ["Each phone gets two lines to finish. Nobody else sees them.", "Answers to the same line fight in pairs on the TV. Everybody else votes.", "Votes are points. Win the whole room and there is a bonus.", "In the final everybody answers the same line."],
    best: "Groups where people know each other a little too well.", notFor: "The first ten minutes, before anybody has had a drink. Warm up with Charades.",
    tip: "Write ten lines about the person whose party it is. One real story beats fifty general jokes.", many: "With 13 to 24 people everybody still writes, and the final shows all lines on one screen.",
    samplesAre: "Lines from the game. {name} becomes somebody in the room", samples: jokes.prompts.slice(0, 8), change: { file: "games/punchline/content/en.json", text: '{\n  "add": true,\n  "prompts": [\n    "What is really in the box Anna never unpacked?",\n    "Anna\'s autobiography is out. What is it called?"\n  ]\n}' }, like: "Quiplash" },
  { slug: "broken-telephone", name: "Broken Telephone", line: "Draw it, guess it, ruin it", joke: "A cat on a tram goes in. A wedding comes out", bg: "#a8e6c0", ink: "#123", kind: "draw", min: 3, max: 24, minutes: [10, 13],
    search: "draw and guess telephone game online", title: "Broken Telephone: the draw-and-guess game for a room with a TV",
    about: "A sentence becomes a drawing, the drawing becomes a sentence, and so on around the room. In the end the TV turns the pages, and everybody sees how a cat on a tram became a wedding.",
    how: ["Everybody writes a small scene.", "You get somebody else's scene and draw it.", "The next person sees only your drawing and says what it is.", "The TV shows the whole chain, page by page."],
    best: "People who say they can't draw. They are the best part.", notFor: "A hurry. The albums need time to be laughed at.",
    tip: "Save the albums as a GIF from the evening page. It is made on your phone, with the names.", many: "Every scene visits five people. With a full room twelve albums are shown, and everybody has pages in them.",
    samplesAre: "Scenes the game offers when you have no idea", samples: gossip.ideas.slice(0, 8), change: { file: "games/broken-telephone/content/en.json", text: '{\n  "add": true,\n  "ideas": [\n    "Anna parking at the supermarket"\n  ]\n}' }, like: "Gartic Phone" },
  { slug: "charades", name: "Charades", line: "One performs, the others shout", joke: "Act out a snoring uncle, in front of the uncle", bg: "#ffc62e", ink: "#3b1605", kind: "move", min: 3, max: 24, minutes: [8, 11],
    search: "charades game with words generator and timer", title: "Charades with a word list, a timer and a scoreboard on the TV",
    about: "One person gets the words on the phone and has 60 seconds. The TV spins a wheel that says how: silently, in a pose, with sounds, in three words. The performer taps who guessed.",
    how: ["The wheel picks the way to perform.", "Words appear only on the performer's phone.", "The others shout. Tap the face of whoever got it.", "After the bell you can correct who guessed what."],
    best: "The start of the evening, and children from about seven.", notFor: "A full table with soup.",
    tip: "Add words from your own life: places, neighbours, the car that never starts.", many: "Up to eight people perform in one game. Everybody else shouts.",
    samplesAre: "Words to act out", samples: [...croc.act.slice(0, 5), ...croc.poseAndSound.slice(0, 3)], change: { file: "games/charades/content/en.json", text: '{\n  "add": true,\n  "act": [\n    "Dad looking for his glasses"\n  ]\n}' } },
  { slug: "bad-art", name: "Bad Art", line: "What on earth is this drawing?", joke: "You draw. They decide what went wrong", bg: "#fbf4e2", ink: "#123a8c", kind: "draw", min: 3, max: 24, minutes: [10, 14],
    search: "drawing party game for phones and tv", title: "Bad Art: draw badly, title it, fool your friends",
    about: "You draw something absurd with a finger. The others invent a title for it. Then everybody looks for the real title among the fakes.",
    how: ["Your phone gives you a secret thing to draw.", "Everybody writes a fake title for your drawing.", "Find the real one.", "Points for finding it, and for every person your fake fooled."],
    best: "Mixed groups: it needs no common history.", notFor: "People who want to win by skill. Good drawings are no help.",
    tip: "Ugly is an advantage. A good drawing gives the answer away.", many: "Everybody draws. With a full room ten drawings are played, and the others go to the page of the evening.",
    samplesAre: "Things to draw", samples: doodles.tasks.slice(0, 8), change: { file: "games/bad-art/content/en.json", text: '{\n  "add": true,\n  "tasks": ["Anna as a ship captain"]\n}' }, like: "Drawful" },
  { slug: "fib", name: "Fib", line: "Find the truth in a pile of lies", joke: "One answer is true. Yours isn't", bg: "#e9dfc6", ink: "#1a1712", kind: "write", min: 2, max: 24, minutes: [10, 12],
    search: "bluffing trivia game with fake answers", title: "Fib: trivia where you invent the wrong answers",
    about: "A true fact with a hole in it. Everybody fills the hole with a lie that sounds true, and then everybody looks for the truth. The facts are checked, and each one has a source.",
    how: ["Read the strange fact on the TV.", "Write a lie that could be true.", "Find the truth among the lies.", "Points for the truth, and for every person who believed you."],
    best: "People who would lose a normal quiz. Here they win by lying.", notFor: "Two people in a bad mood.",
    tip: "Put in true stories about your friends. Nobody will believe them.", many: "Equal lies are joined into one, and everybody lies and votes.",
    samplesAre: "Facts from the game", samples: lies.facts.slice(0, 6).map((f) => f.text.replace("____", "...")), change: { file: "games/fib/content/en.json", text: '{\n  "add": true,\n  "facts": [{\n    "text": "On her first day at work Anna locked ____ in the lift",\n    "truth": "the mayor",\n    "form": "who or what", "accept": [],\n    "lies": ["a cake", "her boss", "a dog", "herself", "a piano"],\n    "why": "He was very polite about it."\n  }]\n}' }, like: "Fibbage" },
  { slug: "top-answers", name: "Top Answers", line: "Write what everybody else will write", joke: "Be as unoriginal as you possibly can", bg: "#a63a0a", ink: "#ffeed0", kind: "guess", min: 3, max: 24, minutes: [7, 10],
    search: "survey game like family feud to play at home", title: "Top Answers: a survey game where your own room is the survey",
    about: "Name something people forget to pack. You don't look for the clever answer, but for the one everybody else will write. No prepared statistics: the room itself is the survey.",
    how: ["A simple question, three answers each.", "An answer scores for every person who wrote it too.", "The board opens from the last place to the first.", "The last question counts double."],
    best: "Grandparents, children and colleagues at the same table.", notFor: "People who can't help being original.",
    tip: "Ask about the group: \"Name something Anna says every day\".", many: "It gets better with every person. 24 is ideal.",
    samplesAre: "Questions from the game", samples: top.questions.slice(0, 8).map((x) => x.text), change: { file: "games/top-answers/content/en.json", text: '{\n  "add": true,\n  "questions": [\n    { "text": "Name something Anna says every day",\n      "same": [["where are my keys", "keys"]] }\n  ]\n}' }, like: "Family Feud" },
  { slug: "which-one-of-us", name: "Which One of Us?", line: "The room decides who would do it", joke: "Who would befriend the burglar? The room votes", bg: "#ff3d94", ink: "#17101f", kind: "talk", min: 3, max: 24, minutes: [6, 8],
    search: "most likely to questions game", title: "Which One of Us? Most-likely-to questions with a secret vote",
    about: "Who would befriend the burglar? Everybody votes in secret, the votes fly to the pictures on the TV, and somebody gets a title for the rest of the evening.",
    how: ["A question appears: which one of us...", "Vote for anybody, also for yourself.", "Points if you voted with the majority.", "The winner gets a title, whether they want it or not."],
    best: "The shortest way from strangers to friends.", notFor: "Groups with a fresh quarrel.",
    tip: "Take photos for the avatars. The game is twice as funny with real faces.", many: "Everybody votes, and all pictures fit on the screen.",
    samplesAre: "Which one of us...", samples: who.questions.slice(0, 8).map((x) => `${x.text}?`), change: { file: "games/which-one-of-us/content/en.json", text: '{\n  "add": true,\n  "questions": [\n    { "text": "would move to Portugal without telling anybody",\n      "title": "Gone by Monday" }\n  ]\n}' } },
  { slug: "impostor", name: "Impostor", line: "Somebody here doesn't know the word", joke: "Everybody knows the word. One person is just nodding", bg: "#0e3a22", ink: "#f6e7c8", kind: "talk", min: 4, max: 24, minutes: [10, 13],
    search: "impostor word game for a group", title: "Impostor: the word game where one of you is bluffing",
    about: "Twelve words on the TV. Everybody knows which one is secret, except the impostor. One hint each, a minute of accusations, a vote. Nobody has to remember who said what: it stays on the screen.",
    how: ["Your phone shows the secret word, or that you are the impostor.", "Everybody writes one hint.", "Talk out loud. Who sounds vague?", "Vote. A caught impostor can still win by guessing the word."],
    best: "Loud groups.", notFor: "Fewer than four people.",
    tip: "A hint that is too good helps the impostor.", many: "There is always one impostor, and up to 23 suspects. All hints stay on the screen, so nobody has to remember them.",
    samplesAre: "Topics", samples: spy.topics.slice(0, 8).map((x) => `${x.name}: ${x.words.slice(0, 3).join(", ")}`), change: { file: "games/impostor/content/en.json", text: '{\n  "add": true,\n  "topics": [{\n    "name": "Our street",\n    "words": ["bakery", "Mr Novak", "the broken lamp", "..."]\n  }]\n}' }, like: "Spyfall" },
  { slug: "great-minds", name: "Great Minds", line: "Give the hint nobody else gives", joke: "Same hint as somebody else? Both burn", bg: "#173f9c", ink: "#fff", kind: "guess", min: 3, max: 24, minutes: [9, 12],
    search: "one word hint cooperative party game", title: "Great Minds: a hint game where equal hints burn",
    about: "One person has to guess a word. The others write one hint each. But if two people had the same idea, both hints go up in flames.",
    how: ["Everybody but one sees the word.", "Write one hint, one word.", "Equal hints burn.", "The guesser sees what is left and has three tries. The first is worth the most."],
    best: "People who like to win together.", notFor: "Showing off.",
    tip: "The obvious hint is the one that burns. So is the second most obvious one.", many: "Up to eight people take a turn at guessing. Everybody else writes hints, and with 24 people a lot of them burn.",
    samplesAre: "Words to guess", samples: solo.words.slice(0, 8), change: { file: "games/great-minds/content/en.json", text: '{\n  "add": true,\n  "words": ["caravan", "Lisbon", "karaoke"]\n}' }, like: "Just One" },
  { slug: "same-wavelength", name: "Same Wavelength", line: "Guess the number behind the hint", joke: "Is a burnt dinner a 3 or a 90?", bg: "#3a1c0c", ink: "#ffe3b3", kind: "guess", min: 3, max: 24, minutes: [7, 10],
    search: "wavelength style guessing game", title: "Same Wavelength: how well do you read each other?",
    about: "On a scale from \"no big deal\" to \"disaster\", where is a burnt dinner? One person knows the number and writes a hint. The others turn the dial.",
    how: ["One person sees a secret number on a scale.", "They write something that belongs exactly there.", "Everybody moves a slider on the phone.", "The closer, the more points. The hint-giver scores with you."],
    best: "Couples and old friends. It starts discussions.", notFor: "People who need one right answer.",
    tip: "Try it after a practice round. The game starts with one.", many: "Up to eight hints are played in one game, and everybody guesses every time.",
    samplesAre: "Scales", samples: wave.scales.slice(0, 8).map((x: string[]) => `${x[0]} ... ${x[1]}`), change: { file: "games/same-wavelength/content/en.json", text: '{\n  "add": true,\n  "scales": [["Dad would like it", "Dad would leave"]]\n}' }, like: "Wavelength" },
  { slug: "twelve-strikes", name: "Twelve Strikes", line: "Twelve questions, and the clock is ticking", joke: "Twelve questions, from easy to cruel", bg: "#0e1a48", ink: "#ffe9a6", kind: "guess", min: 1, max: 24, minutes: [7, 9],
    search: "quiz game for tv with phones as buzzers", title: "Twelve Strikes: a quiz on the TV, phones are the buzzers",
    about: "A short quiz with a big clock. Twelve questions, from easy to cruel. Fast and right is best, slow and right is fine, and the host tells you something about the answer either way.",
    how: ["A question and four answers.", "Tap yours on the phone.", "Quick answers score more.", "Right answers in a row earn a bonus, and the last question counts double."],
    best: "Mixed ages, and the quiet minutes before the cake.", notFor: "An evening that needs noise.",
    tip: "Replace a category with questions about the birthday person.", many: "Plays the same with one person or with 24.",
    samplesAre: "Questions from the game", samples: q.slice(0, 8), change: { file: "games/twelve-strikes/content/en.json", text: '{ "add": true, "categories": [ ... ] }' }, like: "Kahoot" },
  { slug: "thumb-olympics", name: "Thumb Olympics", line: "Seven tiny games on your phone", joke: "Seven sports for people who won't get up", bg: "#1d0b45", ink: "#e9ddff", kind: "move", min: 1, max: 24, minutes: [6, 8],
    search: "quick reaction mini games for a group on phones", title: "Thumb Olympics: tiny reaction games for a whole room",
    about: "Tap the fastest, stop at exactly five seconds, cut things in half by eye, remember a row of lights. Each takes under a minute, and the worst at trivia often wins.",
    how: ["The TV shows the discipline.", "You play on your own phone, everybody at once.", "The TV shows the race.", "Seven disciplines out of twelve, drawn by lot."],
    best: "Children, and adults who claim they don't care about winning.", notFor: "Freshly painted nails.",
    tip: "In the snail race several fingers are allowed.", many: "Everybody always plays at the same time.",
    samplesAre: "Some of the disciplines", samples: ["Snail race: tap as fast as you can", "Green light: tap the moment it turns green", "Five seconds: stop the clock at exactly 5.00", "Fair share: cut everything into two equal parts", "Lights: repeat the order", "Ink: tap the colour, don't read the word", "Moles: and don't hit the cat", "Pairs: find all six first"], change: { file: "event.json", text: '{\n  "games": ["thumb-olympics", "charades", "which-one-of-us"]\n}' } },
];
export const game = (slug: string) => GAMES.find((g) => g.slug === slug || g.id === slug)!;
