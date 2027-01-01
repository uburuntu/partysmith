// Pieces shared by the evening page (phones) and the photo screen (TV).
import { useEffect, useState } from "react";
import { t } from "../i18n.ts";
import type { Evening, Keep } from "../../shared/types.ts";
import { api } from "../net.ts";

export type Of<K extends Keep["k"]> = Extract<Keep, { k: K }>;
export const pick = <K extends Keep["k"]>(ev: Evening, k: K) => ev.keeps.map((x) => x.x).filter((x): x is Of<K> => x.k === k);
export const person = (ev: Evening, id: string | null) => ev.players.find((p) => p.id === id);
/** Best first: by how many liked it, then by how unanimous they were. */
export const jokes = (ev: Evening) => pick(ev, "joke").sort((a, b) => b.votes - a.votes || b.votes / b.of - a.votes / a.of);
export const drawings = (ev: Evening) => pick(ev, "drawing").sort((a, b) => b.liked - a.liked);
export const lies = (ev: Evening) => pick(ev, "lie").sort((a, b) => b.fooled - a.fooled);
export const ranking = (ev: Evening) => { const s = [...ev.players].sort((a, b) => (ev.stars[b.id] ?? 0) - (ev.stars[a.id] ?? 0)); return s.map((p) => ({ p, stars: ev.stars[p.id] ?? 0, place: s.findIndex((q) => (ev.stars[q.id] ?? 0) === (ev.stars[p.id] ?? 0)) + 1 })); };
/** One title per person, the latest. */
export const titleOf = (ev: Evening, id: string) => ev.history.flatMap((h) => h.awards).filter((a) => a.pid === id).pop()?.title;
/** The blank of a phrase, filled in. */
export const filled = (q: string, a: string) => (/_{2,}/.test(q) ? q.replace(/_{2,}/, t("“{a}”", { a })) : q);

export function useEvening(secret: string | undefined, fresh: unknown): { ev: Evening | null; err: string } {
  const [ev, set] = useState<Evening | null>(null), [err, setErr] = useState("");
  useEffect(() => { if (!secret) return; let on = true; api<Evening>(`/api/evening/${secret}`).then((e) => { if (on) { set(e); setErr(""); } }).catch((e) => on && setErr((e as Error).message)); return () => { on = false; }; }, [secret, fresh]);
  return { ev, err };
}
