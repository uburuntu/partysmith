import { lang, t } from "../i18n.ts";
// "Save everything": the page as one file that opens without the internet. Pictures, drawings and fonts go inside it.
const data = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await r.blob(); return new Promise<string>((ok, bad) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = bad; f.readAsDataURL(b); }); };
const inside = (url: string) => data(url + (url.includes("/photo/") ? "?s" : "")).catch(() => "");
export async function bundle(title: string): Promise<Blob> {
  const page = document.querySelector(".ev")!, copy = page.cloneNode(true) as HTMLElement, from = [...page.querySelectorAll("canvas")];
  copy.querySelectorAll("canvas").forEach((c, i) => { const im = document.createElement("img"); im.src = from[i].toDataURL("image/png"); im.className = c.className; im.setAttribute("style", c.getAttribute("style") ?? ""); c.replaceWith(im); });
  copy.querySelectorAll(".no-save").forEach((x) => x.remove());
  const cache = new Map<string, string>(); for (const im of copy.querySelectorAll("img")) { const s = im.src; if (s.startsWith("data:")) continue; if (!cache.has(s)) cache.set(s, await inside(s)); im.src = cache.get(s)!; }
  let css = ""; for (const l of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) css += await (await fetch(l.href)).text();
  // Only the fonts this page speaks with.
  const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? []; css = css.replace(/@font-face\s*\{[^}]*\}/g, ""); let fonts = "";
  for (const f of faces) { if (!/Nunito|Yeseva/.test(f)) continue; const u = /url\(["']?([^"')]+)["']?\)/.exec(f)?.[1]; if (!u) continue; const d = await inside(new URL(u, location.href).href); if (d) fonts += f.replace(/url\([^)]*\)/, `url(${d})`); }
  css = css.replace(/url\((?!data:)[^)]*\)/g, "none");
  const html = `<!doctype html><html lang="${lang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t("Our night")}, ${title}</title><style>${fonts}${css}</style></head><body>${copy.outerHTML}</body></html>`;
  return new Blob([html], { type: "text/html" });
}
