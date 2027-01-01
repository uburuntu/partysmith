// The address on the big screen. Opened as "localhost", it asks the server where phones in the same network can find it.
import { useEffect, useState } from "react";
import { API } from "../net.ts";

const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
let list: string[] = local ? [] : [location.origin], at = 0;
const subs = new Set<() => void>();
async function ask() {
  try { const r = await (await fetch(API + "/api/address")).json(); if (JSON.stringify(r.list) !== JSON.stringify(list)) { list = r.list; at = 0; subs.forEach((f) => f()); } } catch { /* asked again soon */ }
}
if (local) { void ask(); setInterval(ask, 15_000); }
/** A computer may sit in two networks at once: a click on the address shows the next one. */
export const another = () => { at++; subs.forEach((f) => f()); };
export function useAddress(): { origin: string; host: string; more: boolean; lost: boolean } {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  const origin = list.length ? list[at % list.length] : location.origin;
  return { origin, host: origin.replace(/^https?:\/\/(www\.)?/, ""), more: list.length > 1, lost: local && !list.length };
}
