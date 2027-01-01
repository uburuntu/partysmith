// Drawings travel over HTTP, not in the room state.
import { useEffect, useState } from "react";
import { api } from "../../engine/web/net.ts";
import type { Stroke } from "../../engine/web/ui/common.tsx";

/** The strokes of a drawing, null while they load. Keeps trying: Wi-Fi hiccups must not leave a blank sheet. */
export function usePic(code: string, id?: string): Stroke[] | null {
  const [got, set] = useState<{ id: string; s: Stroke[] } | null>(null);
  useEffect(() => {
    if (!id) return;
    let on = true, t: ReturnType<typeof setTimeout> | undefined;
    const go = () => { api<Stroke[]>(`/api/rooms/${code}/blob/${id}`).then((s) => { if (on) set({ id, s }); }).catch(() => { if (on) t = setTimeout(go, 1500); }); };
    go();
    return () => { on = false; clearTimeout(t); };
  }, [code, id]);
  return got && got.id === id ? got.s : null;
}
