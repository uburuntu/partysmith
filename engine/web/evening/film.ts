// A broken-telephone album as a film: the phrase, the drawing being drawn, the guess, and so on to the end.
import { t } from "../i18n.ts";
import type { Evening, Keep } from "../../shared/types.ts";
import { asset } from "../net.ts";
import { newSheet, paint } from "../ui/common.tsx";
import { encode } from "./gif.ts";
import type { Frame } from "./gif.ts";

const W = 480, H = 560, PAD = 24, SHEET = W - PAD * 2, MINT = "#a9e2bf", INK = "#14323a", RED = "#d93a2c", YELLOW = "#ffd23f", PAPER = "#fffdf6";
const STEPS = 16; // of each drawing: enough to see it grow, few enough to keep the file light

function wrap(g: CanvasRenderingContext2D, text: string, w: number): string[] { const out: string[] = []; let line = ""; for (const x of text.split(" ")) { const next = line ? `${line} ${x}` : x; if (line && g.measureText(next).width > w) { out.push(line); line = x; } else line = next; } out.push(line); return out; }
function words(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, max: number) {
  let size = max, lines: string[] = []; for (; size > 16; size -= 2) { g.font = `400 ${size}px "Dela Gothic One", sans-serif`; lines = wrap(g, text, w); if (lines.length * size * 1.2 <= h && lines.every((l) => g.measureText(l).width <= w)) break; }
  g.textAlign = "center"; g.textBaseline = "middle"; lines.forEach((l, i) => g.fillText(l, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.2));
}
export async function film(album: Extract<Keep, { k: "album" }>, ev: Evening, site: string, progress?: (k: number) => void): Promise<Blob> {
  await Promise.all([document.fonts?.load('400 40px "Dela Gothic One"', "Фраза abc"), document.fonts?.load('800 20px "Nunito"', "Фраза abc")]).catch(() => {});
  // Photos come from the server's own address; the question mark keeps them apart from copies cached without permission to be painted.
  const faces = new Map<string, HTMLImageElement>();
  await Promise.all(ev.players.filter((p) => album.pages.some((q) => q.pid === p.id)).map((p) => new Promise<void>((ok) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { faces.set(p.id, im); ok(); }; im.onerror = () => ok(); setTimeout(ok, 6000); im.src = p.avatar.kind === "char" ? `/art/a${p.avatar.id}.webp` : asset(p.avatar.url) + "?g"; })));
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d", { willReadFrequently: true } as any) as CanvasRenderingContext2D, frames: Frame[] = [];
  const name = (pid: string | null) => ev.players.find((p) => p.id === pid)?.name ?? t("The TV"), shot = (ms: number) => frames.push({ data: g.getImageData(0, 0, W, H).data, ms });
  const base = (pid: string | null, what: string, n: number) => {
    const who = name(pid), face = pid ? faces.get(pid) : undefined;
    g.fillStyle = MINT; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.font = '800 21px "Nunito", sans-serif'; g.fillText(`${who} ${what}`, PAD + (face ? 46 : 0), 38);
    if (face) { const d = Math.min(face.naturalWidth, face.naturalHeight); g.save(); g.beginPath(); g.arc(PAD + 18, 30, 18, 0, 7); g.clip(); g.drawImage(face, (face.naturalWidth - d) / 2, (face.naturalHeight - d) / 2, d, d, PAD, 12, 36, 36); g.restore(); }
    album.pages.forEach((_, i) => { g.fillStyle = i <= n ? RED : "#7fc49b"; g.fillRect(W - PAD - (album.pages.length - i) * 22, 24, 15, 15); });
    g.fillStyle = INK; g.font = '800 17px "Nunito", sans-serif'; g.textAlign = "center"; g.fillText(site, W / 2, H - 15);
  };
  album.pages.forEach((p, n) => {
    if ("t" in p) {
      base(p.pid, n ? t("sees") : t("starts"), n); g.fillStyle = INK; g.fillRect(PAD + 7, 128, SHEET, 290); g.fillStyle = YELLOW; g.fillRect(PAD, 120, SHEET, 290); g.fillStyle = INK; words(g, p.t, PAD + 22, 130, SHEET - 44, 270, 50); shot(n ? 2300 : 2000);
    } else {
      base(p.pid, t("draws"), n); g.fillStyle = INK; g.fillRect(PAD + 7, 65, SHEET, SHEET); g.fillStyle = PAPER; g.fillRect(PAD, 58, SHEET, SHEET);
      if (!p.s.length) { g.fillStyle = "#7a8c86"; words(g, t("This drawing got lost"), PAD, 58, SHEET, SHEET, 34); shot(1500); return; }
      const pts = p.s.reduce((a, s) => a + s.p.length / 2, 0), sheet = newSheet();
      for (let i = 1; i <= STEPS; i++) { g.save(); g.beginPath(); g.rect(PAD, 58, SHEET, SHEET); g.clip(); g.translate(PAD, 58); paint(g, p.s, SHEET, sheet, i === STEPS ? Infinity : Math.ceil((pts * i) / STEPS)); g.restore(); shot(i === STEPS ? 1900 : 130); }
    }
  });
  return encode(W, H, frames, progress);
}
/** The phone's own share sheet where it can send files, a download everywhere else. */
export async function give(b: Blob, name: string): Promise<"shared" | "saved" | "no"> {
  const f = new File([b], name, { type: b.type }), nav = navigator as any;
  if (nav.canShare?.({ files: [f] })) try { await nav.share({ files: [f] }); return "shared"; } catch (e) { if ((e as Error).name === "AbortError") return "no"; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000); return "saved";
}
