// partysmith forget: deletes one room at once, for a report of something that must not stay until the room expires.
// The running server does it, because it also holds the room in memory.
import { PORT } from "../server/config.ts";

export async function forget(what: string): Promise<boolean> {
  const page = /(?:#|^)([\w-]{22})$/.exec(what)?.[1], code = what.replace(/\D/g, "");
  if (!page && !/^(\d{4}|\d{6})$/.test(code)) throw new Error(`"${what}" is neither a room code like 123 456 nor the link of an evening page`);
  const r = await fetch(`http://127.0.0.1:${PORT}/api/forget`, { method: "POST", headers: { "x-partysmith": "1" }, body: JSON.stringify(page ? { page } : { code }) }).catch(() => { throw new Error(`No party is running on port ${PORT} of this computer. Another port: --port 8790`); });
  const { gone } = (await r.json()) as { gone?: boolean };
  console.log(gone ? "The room, its photos and its evening page are deleted." : "There is no such room. It may have been deleted already.");
  return !!gone;
}
