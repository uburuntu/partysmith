// What the invented guests say. CONTENT narrows the games to what we have answers for.
export const GUESTS = [["Kate", 1], ["Tom", 5], ["Aunt Vera", 9], ["Grandpa", 13], ["Mia", 17], ["Ben", 21]];
export const TITLES = ["Aunt Vera in Mallorca", "The last photo before the sunburn", "Our new estate agent", "Grandpa without his glasses", "He said it was a business trip", "Uncle Keith has retired"];
export const ANSWERS = {
  word: "Moon", bluff: "Delicious", guess: "hedgehog",
  punchline: {
    "What is really in the box nobody unpacked after the move?": ["The previous box", "Dave"],
    "Tom's autobiography is out. What is it called?": ["I Was About To", "Five More Minutes"],
    "The cat has left a review of this flat": ["Staff slow. Warm laptop. Three stars", "Would scratch again"],
    "The first thing aliens ask when they land here": ["Which bin is this for?", "Is this a bad time?"],
    "A polite way to say that the soup is terrible": ["I can taste every ingredient. Both", "My compliments to the kettle"],
    "What does the printer whisper at night?": ["Magenta. Magenta. Magenta", "They need me tomorrow at nine"],
  },
  topAnswers: { "forget to pack": [["charger", "toothbrush", "socks"], ["phone charger", "toothbrush", "sun cream"], ["sun cream", "pyjamas", "charger"], ["glasses", "toothbrush", "pyjamas"], ["charger", "socks", "toothbrush"], ["the children", "charger", "socks"]] },
  sameWavelength: [[["Trifle", "Disaster"], ["Cold tea", "Burnt dinner", "Wrong airport"]], [["Silent", "Deafening"], ["Thinking snail", "A kettle", "A sneeze"]], [["Easy to forgive", "Never"], ["Slightly late", "Eaten yoghurt", "Spoilers"]], [["Rubbish", "Heirloom"], ["Used teabag", "Fridge magnet", "Gran's teapot"]], [["Takes a minute", "Takes a weekend"], ["Watering cactus", "Cleaning oven", "Sorting garage"]], [["Nobody would eat it", "All gone in a minute"], ["Cold porridge", "Carrot cake", "Chips"]]],
  impostor: ["Cheese", "Tides", "Werewolves", "Night light", "Small step"],
  greatMinds: ["Spiky", "Spiky", "Snuffles", "Pincushion", "Prickly"],
  brokenTelephone: ["A cat on holiday", "The cat's first holiday", "A cat on the beach", "Cat, sea, no regrets", "A cat in the sun", "A cat with a drink"],
};
const like = (list, key, re) => list.filter((x) => re.test(x[key]));
export const CONTENT = {
  punchline: (c) => ({ ...c, prompts: Object.keys(ANSWERS.punchline) }),
  "bad-art": (c) => ({ ...c, tasks: ANSWERS.brokenTelephone }),
  "top-answers": () => ({ questions: [{ text: "Name something people always forget to pack", same: [["charger", "phone charger"], ["sun cream", "sunscreen"]] }] }),
  "same-wavelength": () => ({ scales: ANSWERS.sameWavelength.map((x) => x[0]) }),
  impostor: () => ({ topics: [{ name: "Space", words: ["Moon", "Sun", "Mars", "comet", "astronaut", "black hole", "rocket", "satellite", "Saturn", "telescope", "alien", "star"] }] }),
  "great-minds": () => ({ words: ["hedgehog"] }),
  fib: (c) => ({ facts: like(c.facts, "text", /Wombat|Bluetooth|sloth|barcode|narwhal|Gloucestershire|penguin|Pringles/) }),
  "which-one-of-us": (c) => ({ questions: like(c.questions, "text", /burglar|houseplant|instructions|breakfast|Mars|lost in|snail|goose|ghost|sandwich|nap|queue|bread/i) }),
};
