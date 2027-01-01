// "A cat on holiday", drawn by somebody with one finger. The sheet is 1000 x 1000.
const K = "#1d1d2b", RED = "#e63946", ORANGE = "#ff8c1a", YELLOW = "#ffd21f", BLUE = "#2b7fff";
const ring = (x, y, r, c = K, w = 14, q = 1) => ({ c, w, p: Array.from({ length: 41 }, (_, i) => [Math.round(x + r * q * Math.sin((i * Math.PI) / 20)), Math.round(y - r * Math.cos((i * Math.PI) / 20) + (i % 3) * 2)]).flat() });
const line = (c, w, ...p) => ({ c, w, p }), fill = (x, y, c) => ({ c, w: 16, p: [x, y], f: 1 });
export const cat = [
  line(K, 14, 0, 560, 250, 548, 500, 562, 760, 550, 1000, 560), fill(60, 300, "#bfe6ff"), line(K, 14, 0, 700, 220, 684, 520, 700, 800, 688, 1000, 702), fill(60, 630, BLUE), fill(60, 900, YELLOW),
  ring(850, 150, 82), fill(850, 150, YELLOW), line(ORANGE, 14, 710, 150, 660, 150), line(ORANGE, 14, 750, 250, 712, 290), line(ORANGE, 14, 850, 275, 850, 330),
  ring(420, 760, 190, K, 14, 0.85), fill(420, 800, ORANGE), ring(420, 440, 165), fill(420, 500, ORANGE), line(K, 14, 285, 350, 262, 205, 372, 286), fill(298, 280, ORANGE), line(K, 14, 468, 286, 578, 205, 556, 350), fill(540, 280, ORANGE),
  ring(350, 420, 52), fill(350, 420, K), ring(490, 420, 52), fill(490, 420, K), line(K, 16, 400, 412, 440, 412), line(K, 12, 405, 492, 435, 492, 420, 510, 420, 530), line(K, 12, 370, 530, 395, 556, 420, 532, 446, 556, 470, 530),
  line(K, 8, 300, 500, 180, 480), line(K, 8, 300, 520, 180, 535), line(K, 8, 540, 500, 660, 480), line(K, 8, 540, 520, 660, 535), line(K, 14, 575, 800, 690, 760, 730, 640), line(K, 14, 690, 650, 770, 650, 752, 520, 708, 520, 690, 650), fill(730, 600, RED), line(RED, 10, 735, 520, 775, 430),
  line(K, 14, 270, 850, 170, 930, 110, 880), line(ORANGE, 30, 360, 700, 480, 700), line(ORANGE, 30, 350, 790, 490, 790),
];
// "Our new estate agent", drawn by the next one in the chain: the cat got a tie, a house, and lost everything else.
export const agent = [
  line(K, 12, 0, 800, 300, 812, 640, 796, 1000, 806), fill(300, 900, "#9ad36a"),
  line(K, 14, 640, 800, 636, 520, 890, 512, 896, 800), line(K, 14, 590, 524, 762, 372, 940, 516, 590, 524), fill(762, 450, RED), fill(840, 620, YELLOW), line(K, 12, 730, 798, 732, 660, 802, 658, 806, 798), fill(770, 730, BLUE), line(K, 10, 676, 560, 716, 560, 716, 606, 676, 604, 676, 560),
  ring(300, 300, 120, K, 16, 1.12), line(K, 14, 190, 250, 168, 120, 262, 190), line(K, 14, 345, 188, 440, 122, 416, 252), ring(255, 290, 16), ring(352, 282, 24), line(K, 14, 240, 360, 300, 384, 372, 350),
  line(K, 16, 300, 424, 306, 660), line(K, 16, 304, 480, 180, 560, 120, 500), line(K, 16, 304, 480, 440, 520, 560, 470), line(K, 16, 306, 660, 220, 796), line(K, 16, 306, 660, 400, 796), line(RED, 30, 302, 440, 306, 590), line(RED, 30, 280, 436, 326, 436),
  line(K, 10, 540, 440, 600, 430, 606, 486, 548, 492, 540, 440), line(ORANGE, 14, 220, 700, 90, 690, 70, 600), ring(90, 130, 50, ORANGE),
];
