const P: Record<string, string> = {
  check: "M4 12.5l5.2 5.2L20 6.8", close: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", menu: "M5 7h14M5 12h14M5 17h14",
  pause: "M8 5v14M16 5v14", next: "M5 5l9 7-9 7zM18.5 5v14", back: "M15 5l-7 7 7 7", undo: "M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3",
  pencil: "M4 20l1-4L16.5 4.5a2.1 2.1 0 013 3L8 19z", camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.6 3.6 0 100-7.2 3.6 3.6 0 000 7.2z",
  wifi: "M2 9a15 15 0 0120 0M5.5 12.8a10 10 0 0113 0M9 16.4a5 5 0 016 0M12 20h.01", clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.5 2",
  sound: "M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11", mute: "M4 10v4h4l5 4V6L8 10zM17 10l5 5M22 10l-5 5",
  bucket: "M3.500 12.500L11 5l8 8-6.500 6.500a2 2 0 01-2.800 0L3.500 13.800zM11 5L8 2M4 13h15M21 16.500s1.600 2 1.600 3.100a1.600 1.600 0 01-3.200 0c0-1.100 1.600-3.100 1.600-3.100z",
  trash: "M5 7h14M10 4h4M7 7l1 13h8l1-13", exit: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4", bulb: "M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.6.5.9 1.2.9 2.2h5.4c0-1 .3-1.7.9-2.2A6 6 0 0012 3z",
};
const F: Record<string, string> = {
  crown: "M3 8l4.6 3.8L12 5l4.4 6.8L21 8l-1.7 10.5H4.7z", star: "M12 2.6l2.9 6.1 6.7.8-5 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6-5-4.6 6.7-.8z",
  play: "M7 4.5v15l12.5-7.5z", heart: "M12 20.5S3 15 3 8.8A4.8 4.8 0 0112 6.5a4.8 4.8 0 019 2.3C21 15 12 20.5 12 20.5z",
};
export function Icon({ n, s = 24 }: { n: string; s?: number }) {
  return F[n]
    ? <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={F[n]} /></svg>
    : <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
}
