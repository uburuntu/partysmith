#!/usr/bin/env python3
"""Distances between letters, as rules for groups of similar sides. Prints a recipe for `glyphry … --kern`."""
import json, unicodedata
import draw
ALL = [c for k in draw.GLYPHS if k != "ȷ" for c in k + draw.ALIAS[k]] + [c for m in draw.COMBOS.split("\n") for it in m.split()[1:] for c in it[1:]] + list("іјÄÖ") + [c for c, _, _ in draw.VIET]
def like(s):
    """The letters themselves and everything made from them with a mark. Marks that stick out to the sides stay out."""
    return [c for c in dict.fromkeys(ALL) if c in s or (d := unicodedata.normalize("NFD", c))[0] in s and len(d) > 1 and c not in "ĎŤĽďťľ" and "\u031b" not in d]
T, V, A, O, o = "TТГҒЃ", "VWYҮҰУ", "AА", "OОCСGQЄӨФ", "aаcсdeеoоqgөєфs"
RULES = [(V, "VWYУXХЖ", 24), (T, o, -62), (T, A + "ДЛЉ", -66), (T, "длљя", -58), (T, "uрpnmrптвнкимуyvwыюц", -34), (T, ".,…", -96), (T, "-–—", -60), (V, o, -40), (V, A + "ДЛЉ", -58), (V, ".,…", -84), (V, "-–—", -34), ("PРF", A + "ДЛЉ", -52), ("PРF", ".,…", -104), ("PР", o, -14),
         (A, "TТ" + V + "Ч", -54), (A, "vwyуч", -22), (A, O, -16), ("LŁ", "TТ" + V, -72), ("LŁ", "vwyу", -34), ("ЬЪЉЊ", "TТУЧ", -58), ("ьъљњ", "тучy", -36), ("KКЖXХҚ", O, -28), ("kкжxхқ", o, -14), (O, "TТVYУXХЖ" + A + "ДЛ", -14),
         ("гrт", ".,…", -64), ("гт", "aаoоeеcсдлsө", -24), ("vwyуүұ", ".,…", -52), ("yуvw", "aаoоeеcсдл", -12), ("r", "tvwyf", 22), ("tf", "tf", 18), ("r", "aoe", -4)]
# sides that stick out low or high. Without these "кл", "ку" and "гу" nearly touch. Found with `glyphry clearance --all-pairs`.
# small letters and capitals apart: "ку" is tight, "Ку" is not
leg, tail, foot, arm, cross = "kкĸжxх", "цщңқд", "лљяјj", "vwyуүұѵ", "xхж"
LEG, TAIL, FOOT, ARM, CROSS = "KКЖXХ", "ЦЩҢҚД", "ЛЉЯJ", "VWYУҮҰ", "XХЖ"
RULES += [(tail + TAIL, foot + FOOT, 32), (tail + TAIL, cross + CROSS + "дДAАз", 26), (leg, foot + FOOT, 28), (LEG, "лљя" + FOOT, 28), (leg + LEG, cross + CROSS + "дДAА", 24), (leg, arm + "tтfъ", 24), (LEG, ARM + "TТЪЂЋ", 22), (leg + LEG + tail + TAIL, "ӔÆæӕ", 20),
          ("гґғrт", arm + cross + "ъзtя", 24), ("гґғт", "тғ", 18), ("TТГҐҒ", ARM + CROSS + "ЪЗТ", 22), ("TТГҐҒ", "ђіћ", 16), (arm, arm + cross + "tfтъ", 24), ("УҮҰ", ARM, 24), ("УҮҰ", "ЪТЂЋі", 18),
          ("t", "x", 14), ("f", "YVWTXÐĐ", 26), ("AАдД", "лљя" + FOOT + cross + CROSS + "дДAА", 20), ("сСєЄaаLŁ", "лЛЉxХ", 14), ("ł", "łtfđwvyx", 18), ("иІіIi", "ђћ", 14), ("Q", "jј", 30), ("їіïі", "їіïі", 22)]
def script(c): return next((s for s in ("LATIN", "CYRILLIC", "GREEK") if unicodedata.name(c).startswith(s)), "")
def marked(c): return c.islower() and len(unicodedata.normalize("NFD", c)) > 1
def recipe():
    rules, seen, by_hand = [], {}, {}
    def rule(left, right, v):
        if left and right: rules.append(["".join(left), "".join(right), v])
        for x in left:
            for y in right:
                if seen.setdefault(x + y, v) != v: by_hand[x + y] = seen[x + y]   # two rules meet: the first one wins, and Glyphry wants that said
    for a, b, v in RULES:
        for s in ("LATIN", "CYRILLIC", "GREEK"):   # a pair is of one script
            left, right = [c for c in like(a) if script(c) == s], [c for c in like(b) if script(c) in (s, "")]
            low = [c for c in right if marked(c)] if v < -30 and a in (T, V) else []   # a mark above a low letter meets the arm of Т, Г, У
            rule(left, low, round(v * .45)); rule(left, [c for c in right if c not in low], v)
    return {"version": 1, "rules": rules, "pairs": by_hand}
if __name__ == "__main__": print(json.dumps(recipe(), ensure_ascii=False))
