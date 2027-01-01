// What this phone remembers. Private mode may forbid storage; then it lives until the tab closes.
type Seat = { id: string; token: string; at: number };
type S = { seats: Record<string, Seat>; last?: string; name?: string; char?: number | null };
let mem: S = { seats: {} };
const read = (): S => { try { return { seats: {}, ...JSON.parse(localStorage.getItem("party") ?? "{}") }; } catch { return mem; } };
const write = (s: S) => { mem = s; try { localStorage.setItem("party", JSON.stringify(s)); } catch { /* memory only */ } };
export const store = {
  seat: (code: string): Seat | undefined => read().seats[code],
  setSeat(code: string, id: string, token: string) { const s = read(); s.seats[code] = { id, token, at: Date.now() }; s.last = code; write(s); },
  dropSeat(code: string) { const s = read(); delete s.seats[code]; if (s.last === code) delete s.last; write(s); },
  last: () => read().last ?? "",
  name: () => read().name ?? "",
  char: () => read().char ?? null,
  setMe(name: string, char: number | null) { write({ ...read(), name, char }); },
};
