#!/usr/bin/env python3
"""Kuznya, the display face of Partysmith. Draws every letter and writes them as SVG for Glyphry.

Letters are skeletons: a pen of width V runs along them in a space that is squeezed vertically, so horizontals come out thinner than stems.
Coordinates here have the baseline at 0 and y going up. Capitals are 700 high, small letters 510.
    python3 draw.py > sheet.svg
"""
import sys, unicodedata

K = .72     # how square the curves are: .55 is a circle, 1 a corner
CUT = .19   # the slope of the chisel: every loose end is cut by the same stroke, rising to the right

TIGHT = []   # curves too tight for their pen
class G:
    """One drawing. V: stem, H: crossbar, T: height, W: width of the ink."""
    def __init__(s, T, V, H, W): s.T, s.V, s.H, s.W, s.v, s.h, s.o, s.out = T, V, H, W, V / 2, H / 2, 12, []
    # ink and cuts
    def rect(s, x0, y0, x1, y1, c="#000"): s.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], c); return s
    def poly(s, pts, c="#000"): s.out.append(f'<path fill="{c}" d="M' + "L".join(f"{r(x)} {r(700 - y)}" for x, y in pts) + 'Z"/>'); return s
    def shape(s, *steps):
        """A free outline: ('M'|'L', x, y) or ('C', x1, y1, x2, y2, x, y)."""
        s.out.append('<path fill="#000" d="' + "".join(op + " ".join(f"{r(a)} {r(700 - b)}" for a, b in zip(v[::2], v[1::2])) for op, *v in steps) + 'Z"/>'); return s
    def cut(s, *pts): return s.poly(pts, "#fff")
    def cutr(s, x0, y0, x1, y1): return s.rect(x0, y0, x1, y1, "#fff")
    def dot(s, x, y, d, c="#000"): s.out.append(f'<circle fill="{c}" cx="{r(x)}" cy="{r(700 - y)}" r="{r(d)}"/>'); return s
    def stem(s, x, y0=0, y1=None, chisel=False):
        y1 = s.T if y1 is None else y1; return s.poly([(x, y0), (x + s.V, y0), (x + s.V, y1), (x, y1 - (s.V * CUT if chisel else 0))])
    def bar(s, y, x0=0, x1=None): return s.rect(x0, y - s.h, s.W if x1 is None else x1, y + s.h)
    def diag(s, x0, x1, y0=0, y1=None, w=None):
        """A stroke from (x0, y0) to (x1, y1), its ends cut level. x is the left edge, w its width measured along the line."""
        y1 = s.T if y1 is None else y1; w = w or s.V * 1.12
        return s.poly([(x0, y0), (x0 + w, y0), (x1 + w, y1), (x1, y1)])
    def pen(s, *steps, close=False, V=None, H=None, k=K, cut=True):
        """A stroke of width V, thinner where it runs level. ('m', x, y) start, ('l', x, y) line, ('h', x, y) curve leaving level and arriving upright, ('v', x, y) leaving upright and arriving level, ('c', x1, y1, x2, y2, x, y) any curve.
        Both edges are drawn here as curves of their own, with points where the curve turns. A stroke left to Glyphry gets kinks on tight inner curves."""
        V, H = V or s.V, H or s.H; v, h = V / 2, H / 2; first, last = cut if isinstance(cut, tuple) else (cut, cut); px, py = steps[0][1:]; P = []
        for op, *c6, x, y in steps[1:]:
            if op == "l": P.append([(px, py), (x, y)])
            elif op == "c": P.append([(px, py), (c6[0], c6[1]), (c6[2], c6[3]), (x, y)])
            elif op == "h": P.append([(px, py), (px + k * (x - px), py), (x, y - k * (y - py)), (x, y)])
            else: P.append([(px, py), (px, py + k * (y - py)), (x - k * (x - px), y), (x, y)])
            px, py = x, y
        P = [p for p in P if p[0] != p[-1]]
        def normal(a, b):   # the pen is an ellipse, 2v wide and 2h high
            dx, dy = (b[0] - a[0]) / v, (b[1] - a[1]) / h; n = (dx * dx + dy * dy) ** .5; return -dy / n * v, dx / n * h
        def edge(side):
            out = []
            for p in P:
                a, b = normal(p[0], p[1]), normal(p[-2], p[-1]); A = (p[0][0] + side * a[0], p[0][1] + side * a[1]); B = (p[-1][0] + side * b[0], p[-1][1] + side * b[1])
                if len(p) == 2: out.append([A, B]); continue
                fx = (B[0] - A[0]) / (p[3][0] - p[0][0] or 1); fy = (B[1] - A[1]) / (p[3][1] - p[0][1] or 1)
                if min(fx, fy) < .04: TIGHT.append((round(p[3][0]), round(p[3][1]), round(fx, 2), round(fy, 2)))
                out.append([A, (A[0] + (p[1][0] - p[0][0]) * fx, A[1] + (p[1][1] - p[0][1]) * fy), (B[0] - (p[3][0] - p[2][0]) * fx, B[1] - (p[3][1] - p[2][1]) * fy), B])
            n = len(out)
            for i in range(n if close else n - 1):   # a corner between two lines: both edges meet in a point
                a, b = out[i], out[(i + 1) % n]; (x1, y1), (x2, y2), (x3, y3), (x4, y4) = a[-2], a[-1], b[0], b[1]
                if abs(x2 - x3) + abs(y2 - y3) < .2: b[0] = a[-1]; continue
                d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3); t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d; q = (x1 + t * (x2 - x1), y1 + t * (y2 - y1))
                if len(a) == 2: a[-1] = q
                if len(b) == 2: b[0] = q
            return out
        L, R = edge(1), edge(-1)
        if not close:   # loose ends are cut by one chisel: upright ends rise to the right, level ends stay square
            for end, i, on in (("first", 0, first), ("last", -1, last)):
                if on and len(P[i]) == 4 and abs(normal(*(P[0][:2] if i == 0 else P[-1][-2:]))[0]) > v * .9:
                    
                    for e in (L, R):
                        q = e[i] if i else e[i][::-1]; (x0, y0), (x, y) = q[0], q[-1]; y += (x - (steps[0][1] if i == 0 else px)) * CUT; q[-1] = (x, y); w = x - x0
                        if abs(y - y0) < .4 * abs(w): q[1], q[2] = (x0 + .4 * w, y0), (x - .45 * w, y - .45 * w * CUT * (1 if (y - y0) * w > 0 else -1))   # too flat to turn upright: it runs on into the cut
                        e[i] = q if i else q[::-1]
        f = lambda p: f"{r(p[0])} {r(700 - p[1])}"
        fwd = lambda E: "".join(("L" if len(p) == 2 else "C") + " ".join(map(f, p[1:])) for p in E); back = lambda E: "".join(("L" if len(p) == 2 else "C") + " ".join(map(f, p[-2::-1])) for p in reversed(E))
        d = f"M{f(L[0][0])}{fwd(L)}ZM{f(R[-1][-1])}{back(R)}Z" if close else f"M{f(L[0][0])}{fwd(L)}L{f(R[-1][-1])}{back(R)}Z"
        s.out.append(f'<path fill="#000" d="{d}"/>'); return s
    def fade(s, x0, y0, x1, y1, into):
        """Ink between a flat edge at (x0, y0) and the deepest point of a curve at (x1, y1): the curve leaves the stem without a bend. `into` is a height inside the letter."""
        m = (x0 + x1) / 2; return s.shape(("M", x0, into), ("L", x0, y0), ("C", m, y0, m, y1, x1, y1), ("L", x1, into))
    def ring(s, x0=0, x1=None, y0=None, y1=None, **o):
        x1 = s.W if x1 is None else x1; y0 = -s.o if y0 is None else y0; y1 = s.T + s.o if y1 is None else y1
        V, H = o.get("V", s.V), o.get("H", s.H); l, rt, b, t = x0 + V / 2, x1 - V / 2, y0 + H / 2, y1 - H / 2; cx, cy = (l + rt) / 2, (b + t) / 2
        return s.pen(("m", l, cy), ("v", cx, t), ("h", rt, cy), ("v", cx, b), ("h", l, cy), close=True, **o)
def tangent(px, py, cx, cy, d, side):
    """Where the line from (px, py) touches the circle. Side 1 is the right one, seen from the point."""
    dx, dy = cx - px, cy - py; q = dx * dx + dy * dy; l = q - d * d; w = d * l ** .5; return px + (dx * l + side * dy * w) / q, py + (dy * l - side * dx * w) / q
def r(n): n = round(n, 1); return int(n) if n == int(n) else n

GLYPHS = {}   # key → (drawing, left side, right side)
ALIAS = {}    # key → other characters with the same drawing
def put(chars, g, l=52, rt=52): GLYPHS[chars[0]] = (g, l, rt); ALIAS[chars[0]] = chars[1:]
ST, RD, DG = 52, 34, 10   # sides of a stem, a round and a diagonal

# ── shapes that capitals and small letters share ────────────────────────────────────────────────────────────
def size(cap): return (700, 192, 150) if cap else (510, 170, 122)
def new(cap, W, **o): T, V, H = size(cap); return G(o.get("T", T), o.get("V", V), o.get("H", H), W)
def o_(c, W): return new(c, W).ring()
def c_(c, W):
    g = new(c, W); T = g.T; a, b = (.68, .32); R = W - g.v; t, m = T + 12 - g.h, W / 2 + 6
    return g.pen(("m", R, T * a), ("v", m, t), ("h", g.v, T / 2), ("v", m, -12 + g.h), ("h", R, T * b))
def s_(c, W, flip=False):
    g = new(c, W); H = g.H * (.97 if c else .9); h = H / 2; T = g.T; L, R, m = g.v, W - g.v, W / 2
    X = (lambda x: W - x) if flip else (lambda x: x)
    return g.pen(("m", X(R), T * .69), ("v", X(m), T + 12 - h), ("h", X(L), T * .735), ("v", X(m), T * .5), ("h", X(R), T * .265), ("v", X(m), -12 + h), ("h", X(L), T * .31), H=H)
def n_(c, W): g = new(c, W); return g.stem(0).stem(W - g.V)
def h_(c, W): g = n_(c, W); return g.bar(g.T * .5)
def p_(c, W): g = n_(c, W); return g.bar(g.T - g.h)
def i_(c, W):
    g = n_(c, W); w = g.V * 1.06; return g.poly([(g.V * .5, 0), (g.V * .5 + w * .62, 0), (W - g.V * .5, g.T), (W - g.V * .5 - w * .62, g.T)])
def t_(c, W): g = new(c, W); return g.stem(W / 2 - g.v).bar(g.T - g.h)
def g_(c, W): g = new(c, W); return g.stem(0).bar(g.T - g.h)
def e3(c, W):  # Э
    g = new(c, W); T = g.T; return g.pen(("m", g.v, T * .68), ("v", W / 2 - 6, T + 12 - g.h), ("h", W - g.v, T / 2), ("v", W / 2 - 6, -12 + g.h), ("h", g.v, T * .32)).bar(T / 2, W * .3, W - g.v)
def k_(c, W):
    g = new(c, W); w = g.V * 1.2; T = g.T; m = T * .5
    g.poly([(g.V - 6, m - g.H * .5), (g.V - 6, m + g.H * .5), (W - w, T), (W, T), (g.V + w * .58, m), (W, 0), (W - w, 0)]); return g.stem(0)
def zh(c, W):
    g = new(c, W); w = g.V * 1.14; T = g.T; m = T * .5; a = W / 2
    g.poly([(0, T), (w, T), (a, m + g.H * .55), (W - w, T), (W, T), (a + g.v + w * .5, m), (W, 0), (W - w, 0), (a, m - g.H * .55), (w, 0), (0, 0), (a - g.v - w * .5, m)]); return g.stem(a - g.v)
def l_(c, W):
    g = new(c, W); T = g.T; x = W * .235
    g.stem(W - g.V).bar(T - g.h, x, W); return g.pen(("m", x + g.v, T - g.h), ("l", x + g.v, T * .42), ("v", -6, g.h - 4), k=.55)
def d_(c, W, D):
    g = new(c, W); T = g.T; a = g.V * .62; x = W * (.24 if c else .19); b = W * .2 + g.V * .9 if c else W * .1 + g.V * 1.02   # the small one needs room inside
    g.rect(0, 0, W, g.H); g.bar(T - g.h, x, W - g.V * .62); g.rect(W - a - g.V, 0, W - a, T)
    g.poly([(x, T), (x + g.V * .98, T), (b, g.H - 2), (W * .1, g.H - 2)]); return g.rect(0, -D, g.V * .8, g.H).rect(W - g.V * .8, -D, W, g.H)
def m_(c, W):
    g = n_(c, W); T = g.T; w = g.V * 1.02; y = T * .17
    return g.poly([(0, T), (w, T), (W / 2, T * .44), (W - w, T), (W, T), (W, T * .74), (W / 2 + g.V * .36, y), (W / 2 - g.V * .36, y), (0, T * .74)])
def bowl(g, y0, y1, x1, x0=None, H=None):
    """A bowl on a stem, from y0 to y1, reaching x1."""
    H = H or g.H; h = H / 2; R = x1 - g.v; x0 = g.v if x0 is None else x0; q = max(x0 + 20, R - (y1 - y0) * .46)
    return g.pen(("m", x0, y1 - h), ("l", q, y1 - h), ("h", R, (y0 + y1) / 2), ("v", q, y0 + h), ("l", x0, y0 + h), H=H)
def b6(c, W): g = new(c, W); g.stem(0); g.bar(g.T - g.h, 0, W * .93); return bowl(g, 0, g.T * .6, W)            # Б
def ve(c, W): g = new(c, W); g.stem(0); H = g.H * (.94 if c else .9); bowl(g, g.T * .46, g.T, W * .955, H=H); return bowl(g, 0, g.T * .46 + H, W, H=H)
def sf(c, W): g = new(c, W); g.stem(0); return bowl(g, 0, g.T * .6, W)                                            # Ь
def hs(c, W): g = new(c, W); g.rect(0, g.T - g.H, W * .4, g.T); g.stem(W * .2); return bowl(g, 0, g.T * .6, W, W * .2 + g.v)
def yy(c, W): g = new(c, W); g.stem(0); bowl(g, 0, g.T * .6, W - g.V * 1.26); return g.stem(W - g.V)              # Ы
def ya(c, W):
    g = new(c, W); g.stem(W - g.V); w = g.V * 1.14; g.poly([(0, 0), (w, 0), (W - g.V + 8, g.T * .44), (W - g.V - w * .9, g.T * .44)]); y0 = g.T * .33; h = g.h; L = g.v; q = min(W - g.v - 20, L + (g.T - y0) * .46)
    return g.pen(("m", W - g.v, g.T - h), ("l", q, g.T - h), ("h", L, (y0 + g.T) / 2), ("v", q, y0 + h), ("l", W - g.v, y0 + h))
def yu(c, W): g = new(c, W); g.stem(0); x = g.V * 1.34; g.bar(g.T / 2, g.v, x + g.v); return g.ring(x, W)
def ch(c, W): g = new(c, W); g.stem(W - g.V); y = g.T * .34 + g.h; g.stem(0, g.T * .7, chisel=not c); return g.pen(("m", g.v, g.T * .8), ("l", g.v, g.T * .7), ("v", W * .6, y), ("l", W - g.v, y), cut=False)
def sh(c, W, tail=0):
    g = new(c, W); g.stem(0).stem(W / 2 - g.v).stem(W - g.V); g.bar(g.h)
    if tail: g.rect(W - 20, -tail, W + g.V * .56, g.H)
    return g
def ts(c, W, tail):
    g = n_(c, W); g.bar(g.h); return g.rect(W - 20, -tail, W + g.V * .56, g.H)
def f_(c, W): g = new(c, W); T = g.T; g.ring(0, W, T * .08, T * .92); return g.stem(W / 2 - g.v, -6 if c else -170, T + 6 if c else 690)
def z3(c, W):  # З
    g = new(c, W); H = g.H * (.95 if c else .9); h = H / 2; T = g.T; R = W - g.v; m = W * .46
    g.pen(("m", g.v * .9, T * .71), ("v", m, T + 12 - h), ("h", R - 10, T * .745), ("v", m, T * .515), H=H)
    g.pen(("m", m, T * .515), ("h", R, T * .26), ("v", m, -12 + h), ("h", g.v * .9, T * .29), H=H); return g.rect(W * .3, T * .515 - h, m + 4, T * .515 + h)
def x_(c, W):
    g = new(c, W); w = g.V * 1.2; T = g.T; return g.diag(0, W - w, w=w).diag(W - w, 0, w=w)
def v_(c, W):
    g = new(c, W); w = g.V * 1.1; a = W / 2; e = g.V * .56; return g.poly([(0, g.T), (w, g.T), (a + 2, g.T * .26), (W - w, g.T), (W, g.T), (a + e, 0), (a - e, 0)])
def e_bar(g, *ys):
    for y, x in ys: g.bar(y, 0, x)
    return g.stem(0)
def w_(c, W):
    g = new(c, W); w = g.V * 1.04; T = g.T; e = g.V * .5; a, b, m = W * .28, W * .72, W / 2
    return g.poly([(0, T), (w, T), (a + 6, T * .34), (m - e * .8, T), (m + e * .8, T), (b - 6, T * .34), (W - w, T), (W, T), (b + e, 0), (b - e, 0), (m, T * .6), (a + e, 0), (a - e, 0)])
def z_(c, W):
    g = new(c, W); w = g.V * 1.22; H = g.H; T = g.T; return g.poly([(0, 0), (W, 0), (W, H), (w + 14, H), (W - 6, T - H * .9), (W - 6, T), (8, T), (8, T - H), (W - w - 20, T - H), (0, H * .9)])

# ── capitals ────────────────────────────────────────────────────────────────────────────────────────────────
C = True
g = new(C, 700); w = g.V * 1.1; e = g.V * .58; g.poly([(0, 0), (w, 0), (350 - 2, 520), (700 - w, 0), (700, 0), (350 + e, 700), (350 - e, 700)]); g.rect(170, 118, 530, 118 + 128); put("AАΑ", g, DG, DG)
put("BВ", ve(C, 590), ST, RD); put("CСϹ", c_(C, 640), RD, 26)
g = new(C, 660); g.stem(0); h = g.h; R = 660 - g.v; g.pen(("m", g.v, 700 - h), ("l", 330, 700 - h), ("h", R, 350), ("v", 330, h), ("l", g.v, h)); put("D", g, ST, RD)
put("EЕ", e_bar(new(C, 530), (700 - 75, 524), (352, 486), (75, 530)), ST, 26); put("F", e_bar(new(C, 510), (700 - 75, 510), (330, 470)), ST, 14)
g = new(C, 680); T = 700; R = 680 - g.v; m = 346; g.pen(("m", R, T * .7), ("v", m, 712 - g.h), ("h", g.v, 350), ("v", m, -12 + g.h), ("h", R, 250), cut=(True, False)); g.rect(680 - g.V, 250, 680, 386).rect(372, 256, 680, 386); put("G", g, RD, 44)
put("HН", h_(C, 630)); put("IІӀ", new(C, 178).stem(0))
g = new(C, 500); g.pen(("m", 500 - g.v, 700), ("l", 500 - g.v, 260), ("v", 236, -12 + g.h), ("h", g.v * .94, 196), k=.66); put("JЈ", g, 18, 48)
put("KК", k_(C, 660), ST, 6); put("L", e_bar(new(C, 500), (75, 500)), ST, 12); put("MМ", m_(C, 780)); g = n_(C, 650); w = g.V; g.poly([(0, 700), (w * 1.02, 700), (650 - 4, 0), (650 - 4 - w * 1.02, 0)]); put("N", g)
put("OО", o_(C, 710), RD, RD); g = new(C, 590); g.stem(0); bowl(g, 226, 700, 590); put("PР", g, ST, 20)
g = new(C, 710); g.ring(); g.poly([(424, 142), (610, 142), (742, -76), (540, -76)]); g.W = 742; put("Q", g, RD, 4)
g = new(C, 650); g.stem(0); g.poly([(220, 290), (438, 290), (650, 0), (428, 0)]); bowl(g, 246, 700, 612); put("R", g, ST, 6)
put("SЅ", s_(C, 600), 28, 28); put("TТ", t_(C, 590), 12, 12)
g = new(C, 640); g.pen(("m", g.v, 700), ("l", g.v, 300), ("v", 320, -12 + g.h), ("h", 640 - g.v, 300), ("l", 640 - g.v, 700)); put("U", g, 48, 48)
put("V", v_(C, 690), DG, DG); put("W", w_(C, 1010), DG, DG); put("XХ", x_(C, 680), 8, 8)
g = new(C, 670); w = g.V * 1.14; g.poly([(0, 700), (w, 700), (335, 418), (670 - w, 700), (670, 700), (335 + g.v, 252), (335 + g.v, 0), (335 - g.v, 0), (335 - g.v, 252)]); put("YҮ", g, 4, 4)
put("Z", z_(C, 580), 24, 24)
put("Б", b6(C, 590), ST, RD); put("Г", g_(C, 490), ST, 8); put("Д", d_(C, 740, 128), 12, 12); put("Ж", zh(C, 1000), 6, 6); put("З", z3(C, 580), 22, RD)
put("И", i_(C, 650)); put("Л", l_(C, 690), 10, ST); put("П", p_(C, 630))
def u_(c, W):
    """У: a short left stroke leaning on a long right one, whose tail bends to the left in the same outline."""
    g = new(c, W); w = g.V * 1.1; T = g.T; lo = -4 if c else -186; y = 236 if c else 40; H = g.H
    L = lambda t: W - w - (W * .5 - w * .5) * (T - t) / (T - (20 if c else -110))      # left edge of the long stroke at height t
    e = y - 34; B = lambda t, d: (L(t) + w - d * .34, t - d)                             # keeps going the same way for a while, then bends
    g.shape(("M", W - w, T), ("L", W, T), ("L", L(y) + w, y), ("C", *B(y, (y - lo) * .7), L(y) + w * .3, lo, L(y) - w * .5, lo), ("L", W * .09, lo), ("L", W * .09, lo + H), ("L", L(y) - w * .62, lo + H), ("C", L(y) - w * .2, lo + H, L(e) - 8, e - (e - lo - H) * .6, L(e), e))
    m = T * .33; return g.poly([(0, T), (w, T), (L(m) + w * .3, m + 20), (L(m) + w * .5, m - T * .16), (L(m), m - T * .16)])
put("У", u_(C, 650), 4, 4); put("Ф", f_(C, 850), RD, RD); put("Ц", ts(C, 620, 128), ST, 110); put("Ч", ch(C, 600), 46, ST); put("Ш", sh(C, 900)); put("Щ", sh(C, 900, 128), ST, 110)
put("Ъ", hs(C, 740), 10, RD); put("Ы", yy(C, 810), ST, ST); put("Ь", sf(C, 580), ST, RD); put("Э", e3(C, 640), 26, RD); put("Ю", yu(C, 960), ST, RD); put("Я", ya(C, 630), 6, ST)
g = c_(C, 640); g.bar(350, g.v, 440); put("Є", g, RD, 26)
def upturn(chars, c, W, rt): g = g_(c, W); g.rect(W - g.V * .9, g.T - 20, W, g.T + (118 if c else 96)); put(chars, g, ST, rt)
upturn("Ґ", C, 490, 12)
def desc(chars, g, l, rt, x=None, D=128): x = g.W if x is None else x; g.rect(x - 24, -D, x + g.V * .54, g.H if x >= g.W - 30 else g.H * .8); put(chars, g, l, rt)
g = h_(C, 630); g.rect(610, -128, 630 + 96, 130); put("Ң", g, ST, 104); g = k_(C, 660); g.rect(480, 0, 750, 132).rect(750 - 150, -128, 750, 132); g.W = 750; put("Қ", g, ST, 8)
g = g_(C, 490); g.bar(330, -74, 380); put("Ғ", g, 82, 8); g = o_(C, 710); g.rect(100, 290, 610, 410); put("Ө", g, RD, RD)
g = new(C, 670); w = g.V * 1.14; g.poly([(0, 700), (w, 700), (335, 418), (670 - w, 700), (670, 700), (335 + g.v, 252), (335 + g.v, 0), (335 - g.v, 0), (335 - g.v, 252)]); g.rect(112, 130, 558, 244); put("Ұ", g, 4, 4)
g = new(C, 620); g.stem(0); g.pen(("m", g.v, 200), ("v", 340, 470 - 10), ("h", 620 - g.v, 230), ("l", 620 - g.v, 0), k=.66, cut=False); put("Һ", g, ST, 46)
g = new(C, 680); R = 680 - g.v; g.pen(("m", g.v, 522), ("v", 330, 712 - g.h), ("h", R, 350), ("v", 340, -12 + g.h), ("h", g.v, 280), ("l", g.v, 330), ("l", R, 330)); put("Ә", g, 26, RD)
g = p_(C, 620); g.out.clear(); g.stem(0).stem(620 - g.V).bar(g.h); g.rect(310 - 84, -128, 310 + 84, 100); put("Џ", g)
def dj(c, W, chars, l, rt, hook=True):
    g = new(c, W); T = g.T; x = W * .2; g.stem(x, 0, T if c else 700); R = W - g.v; top = T * .66 if c else T + 12
    if c: g.bar(T - g.h, 0, W * .8)
    else: g.rect(0, 560, x + g.V + 110, 560 + 100)
    st = [("m", x + g.v, top - g.h), ("l", (x + W) / 2 + 20, top - g.h)] if c else [("m", x + g.v, 290), ("v", (x + W) / 2 - 6, top - g.h)]; st += [("h", R, top * .55)]; 
    if hook: lo = (0 if c else -186) + g.h; st += [("l", R, lo + 130), ("v", R - 150, lo), ("l", R - 210, lo)]
    else: st += [("l", R, 0)]
    g.pen(*st, k=.66, cut=False); put(chars, g, l, rt)
dj(C, 760, "Ђ", 12, 46); dj(C, 740, "Ћ", 12, 46, False)
def lj(c, W, chars, left):
    g = new(c, W); T = g.T; x = W * .5
    if left == "l": g2 = l_(c, x + g.V * .5); g.out += g2.out; s0 = x + g.V * .5 - g.V
    else: g.stem(0); s0 = x - g.V * .4; g.stem(s0); g.bar(T * .5 if c else T * .5, 0, s0 + g.v)
    bowl(g, 0, T * .6, W, s0 + g.v); put(chars, g, 10 if left == "l" else ST, RD)
lj(C, 980, "Љ", "l"); lj(C, 950, "Њ", "n")
g = new(C, 960); g.poly([(-4, 0), (192, 0), (410, 560), (410, 700), (300, 700)]); g.rect(160, 124, 480, 246); g.rect(400, 0, 400 + g.V, 700); [g.bar(y, 400 + g.v, x) for y, x in ((625, 954), (352, 916), (75, 960))]; put("ÆӔ", g, DG, 26)
g = new(C, 1030); g.ring(0, 700, 0, 700); g.cutr(560, -40, 760, 740); g.rect(520, 0, 520 + g.V, 700); [g.bar(y, 520 + g.v, x) for y, x in ((625, 1024), (352, 986), (75, 1030))]; g.rect(350, 600, 616, 700).rect(350, 0, 616, 100); put("Œ", g, RD, 26)
def dbar(c, chars, base, x0, x1, y, hh, l, rt): g = base; g.rect(x0, y, x1, y + hh); put(chars, g, l, rt)
g = new(C, 660); g.stem(0); h = g.h; R = 660 - g.v; g.pen(("m", g.v, 700 - h), ("l", 330, 700 - h), ("h", R, 350), ("v", 330, h), ("l", g.v, h)); dbar(C, "ĐÐ", g, -70, 320, 296, 112, 80, RD)
g = e_bar(new(C, 500), (75, 500)); g.poly([(-74, 226), (-74, 346), (340, 506), (340, 386)]); put("Ł", g, 78, 12)
g = o_(C, 710); g.poly([(20, -50), (150, -50), (690, 750), (560, 750)]); put("Ø", g, RD, RD)
g = new(C, 590); g.stem(0); bowl(g, 120, 594, 590); put("Þ", g, ST, 22)

# ── small letters ───────────────────────────────────────────────────────────────────────────────────────────
c = False
def a_():
    g = new(c, 470); H = 112; h = H / 2; R = 470 - g.v; g.pen(("m", 44, 522 - h), ("l", 214, 522 - h), ("h", R, 330), ("l", R, 0), H=H, k=.66)
    return g.pen(("m", R, 266), ("l", 226, 266), ("h", g.v, (266 + h) / 2), ("v", 226, h), ("l", R, h), H=H, k=.66)   # the bowl runs level into the stem, above and below
put("aа", a_(), 30, 46)
def shoulder(g, x):
    """The cut top of a stem runs on into an arch whose top is at x. Ink above that line goes, ink below it stays."""
    a = (x - g.V) * .45; y = lambda x: 510 - (g.V - x) * CUT; line = ("L", g.V, 510), ("C", g.V + a, 510 + a * CUT, x - a, 522, x, 522)
    g.out.append(G(0, 2, 2, 0).shape(("M", -6, 560), ("L", -6, y(-6)), *line, ("L", x, 560)).out[0].replace("#000", "#fff")); return g.shape(("M", 0, 440), ("L", 0, y(0)), *line, ("L", x, 440))
def bd(flip, desc=False):
    """b, d, p, q. Where the bowl runs into a stem, its edge is straight and on the line, without the extra depth of an o."""
    W = 550; g = new(c, W); g.ring(0, W, -12 if desc else 0, 510 if desc and flip else 522); x = W - g.V if flip else 0; g.stem(x, -184 if desc else 0, 510 if desc else 722, not (desc and flip))
    if not desc: g.rect(W / 2, 0, W - 20, 100) if flip else g.rect(20, 0, W / 2, 100)
    elif flip: g.rect(W / 2, 410, W - 20, 510)
    else: shoulder(g, W / 2)
    return g
put("b", bd(False), 46, RD - 4); put("d", bd(True), RD - 4, 46); put("pр", bd(False, True), 46, RD - 4); put("q", bd(True, True), RD - 4, 46)
put("cсϲ", c_(c, 480), 30, 18); put("oо", o_(c, 540), 30, 30)
def e_(flip=False):
    g = new(c, 530); W = 530; H = 112; h = H / 2; X = (lambda x: W - x) if flip else (lambda x: x); L, R = g.v, W - g.v
    return g.pen(("m", X(L + 20), 262), ("l", X(R), 262), ("l", X(R), 282), ("v", X(W / 2), 522 - h), ("h", X(L), 258), ("v", X(W / 2), -12 + h), ("h", X(R - 6), 132), H=H, k=.66)
put("eе", e_(), 30, 24); put("ә", e_(True), 24, 30)
g = new(c, 380); g.pen(("m", 92 + g.v, 0), ("l", 92 + g.v, 560), ("v", 300, 734 - g.h), ("l", 380, 734 - g.h), k=.6); g.rect(0, 510 - 116, 360, 510); put("f", g, 10, 0)
g = new(c, 540); g.ring(0, 540, -12, 510); g.rect(540 - g.V, 100, 540, 510); g.pen(("m", 540 - g.v, 200), ("l", 540 - g.v, -10), ("v", 260, -190 + g.h), ("l", 70, -190 + g.h), k=.6); g.rect(270, 410, 520, 510); put("g", g, RD - 4, 46)
def arch(W, top, hang=False, y=300):
    g = new(c, W); g.stem(0, 0, top, True); g.pen(("m", g.v, y), ("v", W / 2 + 26, 522 - g.h), ("h", W - g.v, 320), ("l", W - g.v, 0), k=.66, cut=False); return g
put("hһ", arch(520, 722), 46, 44); put("n", arch(520, 510), 46, 44)
g = new(c, 170); g.stem(0, chisel=True); put("ı", g, 46, 46)
g = new(c, 240); R = 240 - g.v; g.pen(("m", R, 510), ("l", R, -20), ("v", 40, -190 + g.h), ("l", 0, -190 + g.h), k=.6); put("ȷ", g, 0, 46)
g = k_(c, 540); g.stem(0, 300, 722, True); put("k", g, 46, 4); put("кĸ", k_(c, 530), 46, 4); put("lӏ", new(c, 170).stem(0, 0, 722, True), 46, 46)
g = new(c, 820); g.stem(0, chisel=True); g.pen(("m", g.v, 290), ("v", 236, 522 - g.h), ("h", 410, 320), ("l", 410, 0), k=.66, cut=False); g.pen(("m", 410, 300), ("v", 410 + 190, 522 - g.h), ("h", 820 - g.v, 320), ("l", 820 - g.v, 0), k=.66, cut=False); shoulder(g, 236); put("m", g, 46, 44)
g = new(c, 360); g.stem(0, chisel=True); g.pen(("m", g.v, 300), ("v", 270, 522 - g.h), ("l", 360, 522 - g.h), k=.66, cut=False); shoulder(g, 270); put("r", g, 46, 0)
put("sѕ", s_(c, 460), 24, 24)
g = new(c, 370); g.stem(84, 300, 664, True); g.pen(("m", 84 + g.v, 400), ("l", 84 + g.v, 200), ("v", 290, -8 + g.h), ("l", 370, -8 + g.h), k=.66); g.rect(0, 510 - 116, 352, 510); put("t", g, 8, 12)
g = new(c, 520); g.stem(0, 200, 510, True); g.pen(("m", g.v, 300), ("l", g.v, 210), ("v", 238, g.h), ("h", 520 - g.v, 230), k=.66, cut=False); g.stem(520 - g.V, chisel=True); g.rect(238, 0, 500, 60); put("u", g, 44, 46)
put("vѵ", v_(c, 540), 6, 6); put("w", w_(c, 800), 6, 6); put("xх", x_(c, 540), 6, 6); put("yу", u_(c, 550), 4, 4); put("z", z_(c, 460), 20, 20)
g = new(c, 540); w = g.V * 1.1; g.poly([(0, 510), (w, 510), (270, 240), (540 - w, 510), (540, 510), (270 + g.v, 60), (270 + g.v, -184), (270 - g.v, -184), (270 - g.v, 60)]); put("ү", g, 4, 4)
g = new(c, 540); w = g.V * 1.1; g.poly([(0, 510), (w, 510), (270, 240), (540 - w, 510), (540, 510), (270 + g.v, 60), (270 + g.v, -184), (270 - g.v, -184), (270 - g.v, 60)]); g.rect(84, -62, 456, 36); put("ұ", g, 4, 4)
g = new(c, 540); g.ring(0, 540); g.pen(("m", g.v, 244), ("l", g.v, 380), ("v", 280, 716 - g.h), ("l", 470, 716 - g.h), k=.7); put("б", g, 30, 30)
put("в", ve(c, 490), 46, 26); put("г", g_(c, 400), 46, 4); put("д", d_(c, 620, 110), 8, 8); put("ж", zh(c, 780), 4, 4); put("з", z3(c, 460), 18, 26); put("и", i_(c, 520), 46, 46); put("л", l_(c, 540), 6, 46)
put("м", m_(c, 620), 46, 46); put("н", h_(c, 510), 46, 46); put("п", p_(c, 510), 46, 46); put("т", t_(c, 470), 8, 8); put("ф", f_(c, 760), 30, 30); put("ц", ts(c, 500, 110), 46, 96); put("ч", ch(c, 490), 40, 46)
put("ш", sh(c, 740), 46, 46); put("щ", sh(c, 740, 110), 46, 96); put("ъ", hs(c, 600), 6, 26); put("ы", yy(c, 670), 46, 46); put("ь", sf(c, 480), 46, 26); put("э", e3(c, 480), 18, 30); put("ю", yu(c, 760), 46, 30); put("я", ya(c, 510), 2, 46)
g = c_(c, 480); g.rect(g.v, 200, 340, 310); put("є", g, 30, 18); upturn("ґ", c, 400, 6)
g = h_(c, 510); g.rect(490, -110, 510 + 84, 110); put("ң", g, 46, 88); g = k_(c, 530); g.rect(390, 0, 616, 108).rect(616 - 130, -110, 616, 108); g.W = 616; put("қ", g, 46, 6)
g = g_(c, 400); g.rect(-60, 180, 310, 280); put("ғ", g, 66, 4); g = o_(c, 540); g.rect(80, 206, 460, 304); put("ө", g, 30, 30)
g = new(c, 500); g.stem(0).stem(500 - g.V).bar(g.h); g.rect(250 - 72, -110, 250 + 72, 90); put("џ", g, 46, 46)
dj(c, 560, "ђ", 6, 44); dj(c, 560, "ћ", 6, 44, False); lj(c, 860, "љ", "l"); lj(c, 760, "њ", "n")
g = a_(); g2 = e_(); W = 830; g.W = W; g.out += [f'<g transform="translate(300 0)">{"".join(g2.out)}</g>']; g.fade(300, 0, 555, -12, 60); put("æӕ", g, 30, 24)
g = o_(c, 540); g.out += [f'<g transform="translate(370 0)">{"".join(e_().out)}</g>']; g.W = 900; put("œ", g, 30, 24)
g = new(c, 550); g.stem(0, 0, 560); g.pen(("m", g.v, 480), ("l", g.v, 560), ("v", 262, 734 - g.h), ("h", 450 - 10, 560), ("v", 300, 408), k=.62, H=112); g.pen(("m", 300, 408), ("h", 550 - g.v, 190), ("v", 330, 58), ("l", 250, 58), k=.62, H=116); put("ßẞ", g, 46, 28)
g = bd(True); g.rect(280, 572, 600, 660); g.W = 600; put("đ", g, 26, 4); g = new(c, 158).rect(0, 0, 158, 722); g.poly([(-70, 262), (-70, 372), (228, 490), (228, 380)]); put("ł", g, 74, 74)
g = o_(c, 540); g.poly([(20, -44), (134, -44), (520, 554), (406, 554)]); put("ø", g, 30, 30); g = bd(False, True); g.rect(0, 400, g.V, 722); put("þ", g, 46, 26)
g = new(c, 540); g.ring(0, 540, -12, 500); g.pen(("m", 540 - g.v, 240), ("c", 540 - g.v, 440, 400, 610, 210, 690), cut=False); g.cut((60, 620), (560, 770), (560, 940), (60, 940)); g.poly([(150, 560), (150, 650), (450, 740), (450, 650)]); put("ð", g, 30, 30)

# ── figures: all 640 wide, so that codes, timers and scores stand still ─────────────────────────────────────
FIG = 640
def fig(ch, g): x = (FIG - g.W) / 2; put(ch, g, x, x)
def dg(W): return G(700, 172, 138, W)
g = dg(572); g.ring(); fig("0", g)
g = dg(430); g.rect(170, 0, 342, 700); g.poly([(0, 470), (0, 610), (170, 700), (200, 700), (200, 560)]); g.rect(18, 0, 480, 128); g.W = 480; fig("1", g)
g = dg(556); R = 556 - g.v - 4; g.pen(("m", g.v, 486), ("v", 272, 712 - g.h), ("h", R, 500), k=.62, cut=(True, False)); g.pen(("m", R, 501), ("c", R, 350, 300, 260, 96, 84), cut=False); g.cutr(-60, -140, 620, 0); g.rect(6, 0, 556, 132); g.cutr(-80, 0, 6, 180); fig("2", g)
g = dg(560); h = g.h; g.pen(("m", g.v, 506), ("v", 268, 712 - h), ("h", 560 - g.v - 12, 522), ("v", 262, 364), k=.64); g.pen(("m", 262, 364), ("h", 560 - g.v, 182), ("v", 268, -12 + h), ("h", g.v - 6, 200), k=.64); g.rect(180, 364 - h, 266, 364 + h); fig("3", g)
g = dg(600); g.rect(352, 0, 524, 700); g.poly([(300, 700), (440, 700), (440, 620), (196, 272), (0, 272)]); g.rect(0, 142, 600, 272); fig("4", g)
g = dg(560); h = g.h; g.rect(54, 700 - 2 * h, 524, 700); g.poly([(54, 700), (222, 700), (206, 324), (30, 324)]); g.pen(("m", 90, 462 - h), ("l", 270, 462 - h), ("h", 560 - g.v, 222), ("v", 272, -12 + h), ("h", g.v - 6, 176), k=.62); fig("5", g)
def six(flip):
    g = dg(576); h = g.h; f = (lambda x, y: (576 - x, 700 - y)) if flip else (lambda x, y: (x, y)); L, R = g.v, 576 - g.v
    g.ring(0, 576, 242 if flip else -12, 712 if flip else 458); g.pen(*[(o, *f(x, y)) for o, x, y in (("m", L, 223), ("l", L, 360), ("v", 312, 712 - h), ("h", R - 14, 540))], k=.66, cut=(False, True)); return g
fig("6", six(False)); fig("9", six(True))
g = dg(540); g.rect(0, 700 - 138, 540, 700); g.poly([(540, 700), (540, 562), (286, 0), (92, 0), (340, 562)]); fig("7", g)
g = dg(584); g.ring(22, 562, 340, 712, H=130); g.ring(0, 584, -12, 340 + 126, H=132); fig("8", g)

# ── signs ───────────────────────────────────────────────────────────────────────────────────────────────────
S = lambda W, T=700: G(T, 172, 138, W)
D = 102
put(".", S(204).dot(D, D - 8, D), 34, 34); put("·", S(190).dot(95, 330, 95), 40, 40); put("•", S(300).dot(150, 340, 150), 50, 50)
def comma(x, y): return lambda g: g.dot(x + D, y + D - 8, D).poly([(x + D - 20, y + 20), (x + D, y + D - 8), tangent(x + D + 20, y - 150, x + D, y + D - 8, D, 1), (x + D + 20, y - 150), (x + 20, y - 150)])
put(",", comma(0, 0)(S(204)), 34, 34); put(":", S(204).dot(D, D - 8, D).dot(D, 424, D), 40, 40); g = comma(0, 0)(S(204)); g.dot(D, 424, D); put(";", g, 40, 40); g = S(760); [g.dot(D + i * 278, D - 8, D) for i in range(3)]; put("…", g, 34, 34)
def bang(up): g = S(214); f = (lambda y: y) if up else (lambda y: 510 - y); g.dot(107, f(D - 4), 100); return g.poly([(8, f(700)), (206, f(700)), (176, f(250)), (38, f(250))])
put("!", bang(True), 46, 46); put("¡", bang(False), 46, 46)
def q(up):
    g = S(500); f = (lambda x, y: (x, y)) if up else (lambda x, y: (500 - x, 510 - y)); h = g.h
    g.pen(*[(o, *f(x, y)) for o, x, y in (("m", g.v, 500), ("v", 242, 712 - h), ("h", 500 - g.v, 520), ("v", 262, 316), ("l", 168, 316))], k=.62); return g.dot(*f(250, D - 4), 100)
put("?", q(True), 20, 24); put("¿", q(False), 24, 20)
for ch, W in (("-‑", 300), ("–", 460), ("—", 760), ("−", 480), ("_", 560)): y = -60 if ch == "_" else 340 if ch == "−" else 268; put(ch, S(W).rect(0, y - 66, W, y + 66), 36 if W != 480 else 60, 36 if W != 480 else 60)
g = S(480); g.rect(0, 274, 480, 406).rect(174, 110, 306, 570); put("+", g, 60, 60); g = S(480); g.rect(0, 396, 480, 520).rect(0, 160, 480, 284); put("=", g, 60, 60)
g = S(440); g.poly([(0, 210), (94, 116), (220, 242), (346, 116), (440, 210), (314, 336), (440, 462), (346, 556), (220, 430), (94, 556), (0, 462), (126, 336)]); put("×", g, 60, 60); g = S(480).rect(0, 274, 480, 406); g.dot(240, 548, 86).dot(240, 132, 86); put("÷", g, 60, 60)
put("/", S(440).poly([(0, -60), (150, -60), (440, 760), (290, 760)]), 10, 10); put("|", S(132).rect(0, -120, 132, 800), 70, 70); put("\\", S(440).poly([(290, -60), (440, -60), (150, 760), (0, 760)]), 10, 10)
def par(flip):
    g = S(290); X = (lambda x: 290 - x) if flip else (lambda x: x); g.pen(("m", X(290), 770), ("h", X(g.v), 335), ("v", X(290), -100), k=.5); return g.cutr(-40 if flip else 290, -260, 0 if flip else 400, 900)
put("(", par(False), 40, 6); put(")", par(True), 6, 40); put("[", S(290).rect(0, -110, 160, 780).rect(0, 660, 290, 780).rect(0, -110, 290, 10), 46, 10); put("]", S(290).rect(130, -110, 290, 780).rect(0, 660, 290, 780).rect(0, -110, 290, 10), 10, 46)
def quo(x, y, low=False): return lambda g: g.dot(x + 86, y, 86).poly([(x + 70, y - 60), (x + 86, y), tangent(x + 106, y - 210, x + 86, y, 86, 1), (x + 106, y - 210), (x + 20, y - 210)])
def quo6(x, y): return lambda g: g.dot(x + 86, y, 86).poly([(x + 102, y + 60), (x + 86, y), tangent(x + 66, y + 210, x + 86, y, 86, 1), (x + 66, y + 210), (x + 152, y + 210)])
for ch, fs, W in (("’ʼ", [quo(0, 630)], 172), ("”", [quo(0, 630), quo(214, 630)], 386), ("‚", [quo(0, 78)], 172), ("„", [quo(0, 78), quo(214, 78)], 386), ("‘ʻ", [quo6(0, 510)], 172), ("“", [quo6(0, 510), quo6(214, 510)], 386)):
    g = S(W); [f(g) for f in fs]; put(ch, g, 30, 30)
tick = lambda x: [(x, 712), (x + 150, 712), (x + 124, 430), (x + 26, 430)]
put("'", S(150).poly(tick(0)), 40, 40); put('"', S(350).poly(tick(0)).poly(tick(200)), 40, 40)
chev = lambda x, d: [(x + (0 if d else 200), 262)] and ([(x, 262), (x + 150, 478), (x + 290, 478), (x + 156, 262), (x + 290, 46), (x + 150, 46)] if d else [(x + 290, 262), (x + 140, 478), (x, 478), (x + 134, 262), (x, 46), (x + 140, 46)])
put("«", S(530).poly(chev(0, 1)).poly(chev(240, 1)), 26, 26); put("»", S(530).poly(chev(0, 0)).poly(chev(240, 0)), 26, 26); put("‹", S(290).poly(chev(0, 1)), 26, 26); put("›", S(290).poly(chev(0, 0)), 26, 26)
put("<", S(460).poly([(0, 276), (0, 404), (460, 590), (460, 446), (180, 340), (460, 234), (460, 90)]), 60, 60); put(">", S(460).poly([(460, 276), (460, 404), (0, 590), (0, 446), (280, 340), (0, 234), (0, 90)]), 60, 60)
g = S(640); g.poly([(84, 0), (212, 0), (326, 700), (198, 700)]).poly([(322, 0), (450, 0), (564, 700), (436, 700)]).rect(30, 410, 640, 526).rect(0, 174, 610, 290); put("#", g, 24, 24)
g = S(900); [g.ring(x, x + 390, y, y + 372, V=124, H=104) for x, y in ((0, 340), (510, -12))]; g.poly([(210, 0), (350, 0), (690, 700), (550, 700)]); put("%", g, 26, 26)
g = S(720); g.ring(0, 560, -12, 440, V=166, H=130); g.cutr(400, 196, 760, 460); g.ring(50, 510, 352, 712, V=150, H=118); g.poly([(150, 470), (344, 470), (720, 0), (510, 0)]); g.poly([(560, 300), (716, 330), (590, 90), (470, 60)]); put("&", g, 26, 8)
g = S(880); g.ring(216, 620, 112, 500, V=118, H=96); g.pen(("m", 561, 500), ("l", 561, 250), ("v", 676, 160), ("h", 821, 320), ("v", 440, 712 - 50), ("h", 59, 300), ("v", 440, -120 + 50), ("l", 660, -70), V=118, H=100, k=.66, cut=False); g.fade(620, 500, 418, 500, 460); put("@", g, 30, 30)
import math
def star(cx, cy, R, q, n=5): return [(cx + (R if i % 2 == 0 else q) * math.sin(math.pi * i / n), cy + (R if i % 2 == 0 else q) * math.cos(math.pi * i / n)) for i in range(2 * n)]
put("*", S(400).poly(star(200, 500, 215, 92)), 30, 30); put("★", S(720).poly(star(360, 330, 390, 176)), 30, 30); g = S(720).poly(star(360, 330, 390, 176)); g.poly(star(360, 330, 218, 92), "#fff"); put("☆", g, 30, 30)
put("°", G(700, 104, 92, 320).ring(0, 320, 400, 712), 30, 30)
arrow = lambda p: [p(*a) for a in ((0, 274), (0, 406), (360, 406), (262, 504), (356, 598), (620, 340), (356, 82), (262, 176), (360, 274))]
put("→", S(620).poly(arrow(lambda x, y: (x, y))), 50, 50); put("←", S(620).poly(arrow(lambda x, y: (620 - x, y))), 50, 50); put("↑", S(516).poly(arrow(lambda x, y: (y - 82, x + 30))), 50, 50); put("↓", S(516).poly(arrow(lambda x, y: (y - 82, 650 - x))), 50, 50)
g = S(620); g.rect(70, 0, 242, 700); bowl(g, 226, 700, 620, 156); g.rect(0, 226, 200, 344).rect(0, 76, 430, 176); put("₽", g, 20, 20); g = S(590); g.rect(0, 580, 590, 700).rect(0, 404, 590, 524).rect(209, 0, 381, 420); put("₸", g, 20, 20)
g = S(640); T = 700; g.pen(("m", 640 - g.v, 500), ("v", 370, 712 - g.h), ("h", 70 + g.v, 350), ("v", 370, -12 + g.h), ("h", 640 - g.v, 200)); g.rect(0, 382, 440, 482).rect(0, 222, 440, 322); put("€", g, 14, 20)
g = s_(True, 600); g.rect(236, -90, 364, 60).rect(236, 640, 364, 790); put("$", g, 20, 20); g = S(600); g.pen(("m", 530, 510), ("v", 350, 712 - g.h), ("h", 90 + g.v, 500), ("l", 90 + g.v, 60)); g.rect(0, 0, 600, 132).rect(0, 290, 440, 404); put("£", g, 20, 20)
g = S(1120); g.out += n_(True, 620).out; g.poly([(0, 700), (196, 700), (616, 0), (420, 0)]); g.ring(690, 1110, 250, 712, V=128, H=108); g.rect(700, 60, 1100, 170); put("№", g, ST, 24)
g = S(680); g.dot(182, 470, 182).dot(498, 470, 182); g.poly([tangent(340, 20, 182, 470, 182, -1), (340, 20), tangent(340, 20, 498, 470, 182, 1), (498, 560), (340, 520), (182, 560)]); put("♥", g, 30, 30)

def horn(k, x, y, n, top, x0):
    """Vietnamese ơ and ư: a short hook that leaves the right side and turns up. Its upper edge starts at `top`, its tip is at x, y."""
    b, l, rt = GLYPHS[k]; g = G(b.T, b.V, b.H, b.W); g.out = list(b.out); g.pen(("m", b.W - x0, top - 48), ("l", min(b.W - x0 + 40, x - 82), top - 48), ("h", x, y), V=108, H=96, k=.66, cut=(False, True)); put(n, g, l, max(10, rt + x + 62 - b.W - 16))
horn("o", 592, 650, "ơ", 478, 130); horn("u", 606, 660, "ư", 510, 0); horn("O", 764, 840, "Ơ", 640, 170); horn("U", 712, 850, "Ư", 700, 40)

# ── letters with marks ──────────────────────────────────────────────────────────────────────────────────────
def mk(f): g = G(700, 172, 138, 0); f(g); return "".join(g.out)
RV = 82  # the rivet: dots of i, j, ё, ї and ö
MARKS = {   # drawn around x = 0 above small letters. Capitals get them 190 higher.
    "dot": lambda g: g.dot(0, 676, RV + 8), "dia": lambda g: g.dot(-114, 672, RV).dot(114, 672, RV), "acute": lambda g: g.poly([(-92, 582), (38, 582), (146, 748), (-30, 748)]), "grave": lambda g: g.poly([(92, 582), (-38, 582), (-146, 748), (30, 748)]),
    "circ": lambda g: g.poly([(-186, 582), (-62, 748), (62, 748), (186, 582), (56, 582), (0, 656), (-56, 582)]), "caron": lambda g: g.poly([(-186, 748), (-62, 582), (62, 582), (186, 748), (56, 748), (0, 674), (-56, 748)]),
    "breve": lambda g: g.pen(("m", -132, 760), ("v", 0, 632), ("h", 132, 760), V=124, H=104, k=.66), "ring": lambda g: g.ring(-122, 122, 566, 788, V=84, H=74), "macron": lambda g: g.rect(-160, 606, 160, 708),
    "tilde": lambda g: g.shape(("M", -196, 598), ("C", -190, 700, -120, 752, -40, 716), ("C", 20, 690, 60, 676, 84, 738), ("L", 196, 738), ("C", 190, 630, 120, 580, 40, 616), ("C", -20, 642, -60, 660, -84, 598)), "dacute": lambda g: g.poly([(-190, 582), (-80, 582), (0, 748), (-150, 748)]).poly([(20, 582), (130, 582), (230, 748), (80, 748)]),
    "cedilla": lambda g: g.rect(-62, -72, 30, 20).pen(("m", -62, -72), ("l", -30, -72), ("h", 74, -135), ("v", -40, -198), ("l", -110, -198), V=92, H=72, k=.6), "ogonek": lambda g: g.pen(("m", 40, 20), ("l", 40, -4), ("c", 40, -64, -44, -60, -44, -122), ("v", 28, -190), ("l", 84, -190), V=104, H=80, k=.6),
    "comma": lambda g: g.poly([(-60, -66), (82, -66), (20, -214), (-96, -214)]), "side": lambda g: g.poly([(0, 540), (0, 722), (140, 722), (84, 540)]),
}
MARKS["hook"] = lambda g: g.pen(("m", -62, 748), ("l", -20, 748), ("h", 56, 687), ("v", 0, 626), ("l", -34, 626), V=92, H=74, k=.6, cut=False)
TONES = {"\u0300": "grave", "\u0301": "acute", "\u0303": "tilde", "\u0309": "hook", "\u0323": "under"}
VIET = [(unicodedata.normalize("NFC", v + t), v, TONES[t]) for v in "aăâeêioôơuưyAĂÂEÊIOÔƠUƯY" for t in TONES]
UP = 190
TOP, BOT = -290, 945   # the page, with the baseline at 700
WIDE = {"dia": 196, "acute": 146, "grave": 146, "circ": 186, "caron": 186, "breve": 200, "macron": 160, "tilde": 196}   # half the width of a mark
COMBOS = """
dia AÄӒ OÖӦ UÜ EËЁ IÏЇ YŸ aäӓ oöӧ uü eëё ıïї yÿӱ УӰ ИӤ иӥ ЖӜ жӝ ЗӞ зӟ ЭӬ эӭ ЧӴ чӵ ЫӸ ыӹ
acute AÁ EÉ IÍ OÓ UÚ YÝ CĆ NŃ SŚ ZŹ LĹ RŔ KЌ ГЃ aá eé ıí oó uú yý cć nń sś zź rŕ кќ гѓ
grave AÀ EÈЀ IÌ OÒ UÙ ИЍ NǸ aà eèѐ ıì oò uù иѝ nǹ
circ AÂ EÊ IÎ OÔ UÛ WŴ YŶ aâ eê ıî oô uû wŵ yŷ
caron CČ SŠ ZŽ RŘ EĚ NŇ DĎ TŤ GǦ cč sš zž rř eě nň gǧ
breve AĂӐ GĞ UŬ ИЙ УЎ ЖӁ EӖ aăӑ gğ uŭ ий уў жӂ eӗ
ring AÅ UŮ aå uů
macron AĀ EĒ IĪ OŌ UŪ ИӢ УӮ aā eē ıī oō uū иӣ уӯ
tilde AÃ NÑ OÕ IĨ aã nñ oõ ıĩ
dacute OŐ UŰ УӲ oő uű уӳ
dot ZŻ EĖ Iİ CĊ GĠ zż eė cċ gġ
cedilla CÇ SŞ cç sş
ogonek AĄ EĘ IĮ UŲ aą eę uų
comma SȘ TȚ KĶ LĻ NŅ GĢ sș tț kķ lļ nņ rŗ RŖ
side Lľ
"""
OG = {"A": 578, "E": 438, "I": 100, "U": 380, "a": 378, "e": 330, "u": 428}
def build():
    """The sheet: every letter is a base and its marks, by reference, so a change to `a` reaches every á."""
    defs, groups, at = [], [], 0
    for m, f in MARKS.items(): defs.append(f'<g id="m-{m}">{mk(f)}</g>')
    def name(k): return f"g{ord(k):04x}"
    for k, (g, l, rt) in GLYPHS.items(): defs.append(f'<g id="{name(k)}">{"".join(g.out)}</g>')
    extra = {}
    for line in COMBOS.strip().splitlines():
        m, *items = line.split()
        for it in items:
            if m == "side": continue
            b, chars = it[0], it[1:]
            extra[chars[0]] = (b, m, chars)
    extra["i"] = ("ı", "dot", "iі"); extra["j"] = ("ȷ", "dot", "jј")
    for b, n in (("l", "ľ"), ("d", "ď"), ("t", "ť"), ("L", "Ľ")): extra[n] = (b, "side", n)
    def group(chars, W, body):
        nonlocal at; groups.append(f'<g data-chars="{chars.replace("&", "&amp;").replace("<", "&lt;").replace(chr(34), "&quot;")}" data-width="{r(round(W))}" transform="translate({at % 24000} {at // 24000 * 1400})">{body}</g>'); at += 1200
    for k, (g, l, rt) in GLYPHS.items():
        if k == "ȷ": continue
        group(k + ALIAS[k], l + g.W + rt, f'<use href="#{name(k)}" x="{r(l)}"/>')
    own = {c: k for k in GLYPHS for c in k + ALIAS[k]}
    for k, (b, m, chars) in extra.items():
        b = own[b]
        g, l, rt = GLYPHS[b]; cap = b.isupper(); cx = l + g.W / 2; dy = 0; W = l + g.W + rt
        if m in ("cedilla", "comma"): pass
        elif m == "ogonek": cx = l + OG.get(b, g.W * .7)
        elif m == "side": cx = l + g.W + (14 if b != "L" else -190); W += 146 if b != "L" else 0; dy = 0
        elif cap: dy = -UP
        if b == "r": cx -= 24
        if b == "ȷ": cx = l + g.W - g.v
        pad = WIDE.get(m, 0) + 6 - min(cx, W - cx)     # a mark wider than its letter makes the letter wider
        if b in "ıI" and pad > 0: l += pad; W += 2 * pad; cx += pad
        group(chars, W, f'<use href="#{name(b)}" x="{r(l)}"/><use href="#m-{m}" x="{r(cx)}" y="{dy}"/>')
    have = set(own) | {c for _, _, cs in extra.values() for c in cs}
    for c, v, t in VIET:
        if c in have: continue
        d = unicodedata.normalize("NFD", v); k, hat = (d[0], {"\u0302": "circ", "\u0306": "breve"}.get(d[1:])) if d[1:] != "\u031b" else (v, None)   # ơ and ư are letters of their own
        cap = v.isupper(); k = {"i": "i" if t == "under" else "ı"}.get(k, k); stem = own.get(k, "ı"); g, l, rt = GLYPHS[stem]; W = l + g.W + rt; cx = l + g.W / 2; up = UP if cap else 0
        put_ = lambda m, y, sx=1, sy=1, x=0: f'<g transform="translate({r(cx + x)} {r(700 - 582 * (1 - sy) - y - 700 * sy)})"><g transform="scale({sx} {sy})"><use href="#m-{m}" x="0" y="0"/></g></g>' if (sx, sy) != (1, 1) else f'<use href="#m-{m}" x="{r(cx + x)}" y="{r(-y)}"/>'
        body = ""
        if k == "i": body += put_("dot", 0)
        flat = .6 if cap and hat and t != "under" else 1     # two marks on a capital share the room of one
        if hat: body += put_(hat, up - (14 if flat < 1 else 0), 1, flat)
        if t == "under": body += f'<circle cx="{r(l + g.W - 78 if k == "y" else cx)}" cy="{846 if k == "y" else 862}" r="{RV}"/>'
        elif hat and cap: body += put_(t, up + (112 if hat == "circ" else 116), .8, .49 if t == "hook" else .6)
        elif hat: body += put_(t, 196 if hat == "circ" else 236, .9, .84 if t == "hook" or hat == "breve" else 1)
        else: body += put_(t, up, x=-24 if v in "ơưƠƯ" else 0)
        pad = WIDE.get(t, 0) + 6 - min(cx, W - cx)
        x0 = l
        if stem in "ıI" and pad > 0: body = f'<g transform="translate({r(pad)} 0)">{body}</g>'; x0 += pad; W += 2 * pad
        group(c, W, f'<use href="#{name(stem)}" x="{r(x0)}"/>{body}')
    return '<svg xmlns="http://www.w3.org/2000/svg">\n<defs>\n' + "\n".join(defs) + '\n</defs>\n' + "\n".join(groups) + "\n</svg>\n"
if __name__ == "__main__": sys.stdout.write(build())
