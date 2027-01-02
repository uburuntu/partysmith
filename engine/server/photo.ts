// What the server takes as somebody's picture: the small square JPEG that the phone cuts out, and nothing larger, so that a room is no place to keep or pass on other images.
import { PHOTO } from "../shared/types.ts";

/** The most a phone can make: a square of pure noise is 303 KB in Safari. A face is under 100. */
export const PHOTO_BYTES = 350_000;

/** Width and height from the header of a JPEG, or undefined if it isn't one. */
export function jpegSize(b: Uint8Array): { w: number; h: number } | undefined {
  if (b[0] !== 0xff || b[1] !== 0xd8) return;
  for (let i = 2; i + 8 < b.length && b[i] === 0xff; ) {
    const kind = b[i + 1];
    if (kind === 0xff) { i++; continue; } // padding
    // Every kind of frame header. C4, C8 and CC are tables that share the range.
    if (kind >= 0xc0 && kind <= 0xcf && kind !== 0xc4 && kind !== 0xc8 && kind !== 0xcc) return { h: b[i + 5] * 256 + b[i + 6], w: b[i + 7] * 256 + b[i + 8] };
    if (kind === 0xda || kind === 0xd9) return; // the picture starts or ends without a frame
    i += 2 + b[i + 2] * 256 + b[i + 3];
  }
}
export function isPhoto(b: Uint8Array): boolean {
  const s = jpegSize(b);
  return !!s && s.w > 0 && s.h > 0 && s.w <= PHOTO && s.h <= PHOTO && b.length <= PHOTO_BYTES;
}
