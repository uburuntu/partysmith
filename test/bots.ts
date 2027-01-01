// One move per game, played roughly like a person. Shared by the simulator tests and tools/load.ts.
import type { GameId } from "../engine/shared/types.ts";
type Bot = (v: any, me: string, room: any, rnd: () => number) => unknown | null;
const FAKES = ["Старый носок", "старый носок!", "Кефир ожил", "Бабочка в танке", "Мечта слесаря", "Гора и три осла", "Валера"];
export const BOTS: Record<GameId, Bot> = {
  punchline: (v, _me, _r, rnd) => {
    if (v.kind === "write") return v.d < 0 ? null : rnd() < 0.2 ? { k: "joke", d: v.d } : { k: rnd() < 0.7 ? "send" : "draft", d: v.d, text: "Шутка " + Math.floor(rnd() * 99) };
    if (v.kind === "fwrite") return { k: "send", text: "Финал " + Math.floor(rnd() * 99) };
    if (v.cards) return { v: v.cards[Math.floor(rnd() * v.cards.length)].id };
    return null;
  },
  "bad-art": (v, _me, _r, rnd) => {
    if (v.kind === "join") return { k: "join" };
    if (v.kind === "draw") return { k: rnd() < 0.7 ? "send" : "draft", s: [{ c: "#1d1d2b", w: 16, p: [1, 2, 300, Math.floor(rnd() * 1000)] }] };
    if (v.kind === "guess") return v.mine ? null : { k: rnd() < 0.7 ? "send" : "draft", text: FAKES[Math.floor(rnd() * FAKES.length)] };
    if (v.kind === "vote") return v.mine ? null : { v: Math.floor(rnd() * v.options.length) };
    return null;
  },
  fib: (v, _me, _r, rnd) => {
    if (v.kind === "write") return rnd() < 0.25 ? { k: "lie" } : { k: rnd() < 0.8 ? "send" : "draft", text: "Выдумка " + Math.floor(rnd() * 30) };
    if (v.kind === "vote") return { v: v.cards[Math.floor(rnd() * v.cards.length)].id };
    return null;
  },
  "which-one-of-us": (v, _me, room, rnd) => {
    if (v.kind !== "vote") return null;
    const ids = room.game.players;
    return { v: ids[Math.floor(rnd() * ids.length)] };
  },
  "twelve-strikes": (v, _me, _r, rnd) => (v.kind === "ask" && v.picked === null ? { v: Math.floor(rnd() * 4) } : null),
  "thumb-olympics": (v, _me, room, rnd) => {
    const m = v.mini, r = v.mine, i = r?.a.length ?? 0;
    if (m === "snow") {
      const t = room.game.timer, slot = Math.min(v.seq.length, Math.floor((room.now + t.total - t.endsAt) / 1000));
      return { m, i: slot, v: (v.seq[slot] ?? 0) % 9 };
    }
    if (m === "catch") return { m, i, v: v.flight + Math.floor(rnd() * 600) - 300 };
    if (m === "pairs") {
      const free = v.cards.map((_: unknown, j: number) => j).filter((j: number) => !r?.found.includes(j) && (!(i % 2) || j !== r.a[i - 1]));
      return { m, i, v: free[Math.floor(rnd() * free.length)] };
    }
    if (m === "color" || m === "math") {
      const p = v.prompt;
      const correct = m === "color" ? p.ink : p.options.indexOf(p.terms.reduce((a: number, b: number) => a + b, 0));
      return { m, i, v: rnd() < 0.75 ? correct : Math.floor(rnd() * 4) };
    }
    if (m === "tap") { const t = Math.min((r?.t ?? 0) + 500, 12_000); return { m, n: (r?.n ?? 0) + Math.floor(rnd() * 5), t, done: t >= 12_000 }; }
    if (m === "green") return { m, i, v: rnd() < 0.2 ? 0 : 220 + rnd() * 300 };
    if (m === "five") return { m, i, v: 4000 + rnd() * 2000 };
    if (m === "half") return { m, i, v: 40 + rnd() * 20 };
    if (m === "count") return { m, n: 5 + Math.floor(rnd() * 12), done: rnd() < 0.7 };
    if (m === "memo") return rnd() < 0.2 ? { m, n: r?.n ?? 0, miss: 2, done: true } : { m, n: (r?.n ?? 1) + 1, miss: r?.miss ?? 0 };
    return { m, n: (r?.n ?? 0) + (rnd() < 0.8 ? 1 : 0), t: (r?.t ?? 0) + 900, miss: 1 };
  },
  "same-wavelength": (v, _me, _r, rnd) => {
    if (v.kind === "clue") return { k: rnd() < 0.8 ? "send" : "draft", text: rnd() < 0.5 ? "Чемодан" : "Барабанная дробь" };
    if (v.kind === "guess" && !v.mine) return { k: rnd() < 0.8 ? "lock" : "draft", v: Math.floor(rnd() * 101) };
    return null;
  },
  charades: (v, me, room, rnd) => {
    const others = room.game.players.filter((p: string) => p !== me), pid = others[Math.floor(rnd() * others.length)];
    if (v.words && v.mine && v.rev) {
      const i = v.words.findIndex((w: any) => w.open);
      if (i < 0 && rnd() < 0.6) return { k: "done", rev: v.rev };
      return { k: "fix", rev: v.rev, i: i < 0 ? Math.floor(rnd() * v.words.length) : i, pid: rnd() < 0.3 ? null : pid };
    }
    if (!v.word || rnd() > 0.22) return null;
    return { k: v.skips && rnd() < 0.16 ? "skip" : "hit", rev: v.rev, pid };
  },
  "broken-telephone": (v, _me, _r, rnd) => {
    const say = () => FAKES[Math.floor(rnd() * FAKES.length)];
    if (v.kind === "write") return rnd() < 0.3 ? { k: "idea" } : { k: rnd() < 0.7 ? "send" : "draft", text: say() };
    if (v.kind === "draw") return { k: rnd() < 0.7 ? "send" : "draft", s: [{ c: "#1d1d2b", w: 16, p: [1, 2, 300, Math.floor(rnd() * 1000)] }] };
    if (v.kind === "tell") return { k: rnd() < 0.7 ? "send" : "draft", text: say() };
    if (v.kind === "vote") { const ok = v.pages.filter((p: any) => !p.own && !p.off); return ok.length ? { v: ok[Math.floor(rnd() * ok.length)].i } : null; }
    return null;
  },
  impostor: (v, _me, _r, rnd) => {
    if (v.kind === "clue") return { k: rnd() < 0.8 ? "send" : "draft", text: ["Забавно", "Громко", "Быстро летит", "Бабушкино"][Math.floor(rnd() * 4)] };
    if (v.kind === "talk") return rnd() < 0.3 ? { k: "ready" } : null;
    if (v.kind === "vote") return { v: v.who[Math.floor(rnd() * v.who.length)].pid };
    if (v.kind === "steal") return { v: Math.floor(rnd() * 12) };
    return null;
  },
  "great-minds": (v, _me, _r, rnd) => {
    if (v.kind === "hint") return { k: rnd() < 0.8 ? "send" : "draft", text: ["Громко", "Вкусно", "Бабушка", "Дорого", "Красное", "Всегда"][Math.floor(rnd() * 6)] };
    if (v.kind === "guess") return rnd() < 0.1 ? { k: "pass" } : { k: "send", text: ["Слон", "Чайник", "Зима"][Math.floor(rnd() * 3)] };
    return null;
  },
  "top-answers": (v, _me, _r, rnd) => {
    if (v.kind !== "write") return null;
    const pool = ["Телефон", "телефоны", "Ключи", "Старый носок", "Кот", "Кефир", "Зонт", "Сыр", "Гора и три осла"];
    return { k: rnd() < 0.8 ? "send" : "draft", a: [0, 3, 6].map((i) => pool[i + Math.floor(rnd() * 3)]) };
  },
};
