// Pictures of emoji. A TV from 2021 has never heard of the newest ones and shows empty boxes, so every screen gets the same Noto pictures from us.
import { closeSync, openSync, readSync } from "node:fs";
import { find } from "./paths.ts";

type Place = [at: number, length: number];
let pack: { fd: number; start: number; index: Record<string, Place> } | null | undefined;
function open() {
  const path = find("engine/emoji/noto.pack");
  if (!path) return null;
  const fd = openSync(path, "r"), head: Buffer[] = [];
  for (let at = 0; ; ) {
    const b = Buffer.alloc(65_536), n = readSync(fd, b, 0, b.length, at), end = b.subarray(0, n).indexOf(10);
    if (!n) { closeSync(fd); return null; }
    head.push(b.subarray(0, end < 0 ? n : end));
    if (end >= 0) return { fd, start: at + end + 1, index: JSON.parse(Buffer.concat(head).toString()) as Record<string, Place> };
    at += n;
  }
}
/** The picture, or the nearest one: without the skin tone, then the first part of a combination, then a question mark. */
export function emoji(key: string): Buffer | undefined {
  pack ??= open();
  if (!pack) return;
  const plain = key.replace(/-1f3f[b-f]/g, ""), p = [key, plain, plain.split("-200d-")[0], "2753"].map((k) => pack!.index[k]).find(Boolean);
  if (!p) return;
  const b = Buffer.alloc(p[1]); readSync(pack.fd, b, 0, p[1], pack.start + p[0]);
  return b;
}
