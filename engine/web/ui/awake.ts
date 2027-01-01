// Keeps a screen on. Wake Lock does it, but browsers give it only to https pages; on a plain address in a home network a tiny silent video does.
let vid: HTMLVideoElement | null = null;
const lock = () => { if (!document.hidden) (navigator as any).wakeLock?.request?.("screen").catch(() => {}); };
/** `video`: play the silent video too. A phone that isn't muted keeps awake only for a video with a sound track, and only after a tap. */
export function keepAwake(video: boolean, sound = false): void {
  lock();
  if (!video) return;
  if (!vid) {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { lock(); void vid?.play().catch(() => {}); } });
    vid = document.createElement("video");
    vid.src = sound ? "/audio/awake-sound.mp4" : "/audio/awake.mp4"; vid.loop = true; vid.muted = !sound; vid.setAttribute("playsinline", ""); vid.setAttribute("title", "Party");
    vid.style.cssText = "position:fixed;right:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none";
    document.body.append(vid);
  }
  if (vid.paused) void vid.play().catch(() => {});
}
