// The round of Punchline on the landing page. Names and votes of the other guests are invented.
export interface Round { q: string; a: { text: string; by: string; votes: number }[]; /** What the room says, by what the visitor picked */ after: [string, string] }
export const ROUNDS: Round[] = [
  { q: "What is really in the box {who} never unpacked after the move?", a: [{ text: "The other box", by: "Grandpa", votes: 2 }, { text: "Dave", by: "Aunt Vera", votes: 5 }], after: ["Aunt Vera wins. Grandpa saw your vote and is pouring you a drink.", "Aunt Vera wins. She would like that in writing."] },
  { q: "What does {who} whisper to the houseplants?", a: [{ text: "You were on sale", by: "Ben", votes: 3 }, { text: "Kevin didn't make it either", by: "Kate", votes: 3 }], after: ["It was a tie. Ben wins because of you, and Kate knows where you sit.", "It was a tie. Kate wins because of you. Kevin was a fern."] },
  { q: "{who} has been banned from the supermarket. Why?", a: [{ text: "Opened a till", by: "Mia", votes: 1 }, { text: "Brought a trolley from home", by: "Tom", votes: 5 }], after: ["Tom wins. Mia says that hers is a true story.", "Tom wins. He has been waiting for this since April."] },
];
/** Lines that take turns under the headline. The first one is in the page already. */
export const LINES = ["The last words before {who} missed the flight", "{who} has been banned from the supermarket. Why?", "A statue of {who} is unveiled. What is it holding?", "What does {who} whisper to the houseplants?", "What will {who} still be explaining in ten years?"];
