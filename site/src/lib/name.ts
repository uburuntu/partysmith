// Who the party is for. Everything on a page marked data-who shows that name instead of the word it had.
// The name stays in this browser and after the # of a link, which browsers never send to a server.
const KEY = "for", MOST = 32, ru = document.documentElement.lang === "ru";
const clean = (s: string) => s.replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trimStart().slice(0, MOST);
export function who(): string {
  const m = /[#&]for=([^&]*)/.exec(location.hash);
  if (m) try { return clean(decodeURIComponent(m[1])).trim(); } catch { /* a broken link */ }
  return sessionStorage.getItem(KEY) ?? "";
}
export function show(name: string) {
  document.querySelectorAll<HTMLElement>("[data-who]").forEach((e) => {
    e.dataset.who ||= e.textContent!; const t = (e.textContent = name ? name + (e.dataset.end ?? "") : e.dataset.who);
    e.style.setProperty("--k", String(Math.min(1, 13 / t.length))); // a long name makes itself smaller where that matters
  });
}
export function boot() {
  const inputs = [...document.querySelectorAll<HTMLInputElement>("input[data-name]")], set = (v: string, from?: HTMLInputElement) => {
    const n = clean(v); sessionStorage.setItem(KEY, n.trim()); show(n.trim());
    for (const i of inputs) if (i !== from) i.value = n;
    dispatchEvent(new CustomEvent("who", { detail: n.trim() }));
  };
  for (const i of inputs) { i.addEventListener("input", () => set(i.value, i)); i.addEventListener("keydown", (e) => { if (e.key === "Enter") i.blur(); }); }
  addEventListener("hashchange", () => /[#&]for=/.test(location.hash) && set(who()));
  const n = who(); if (n) set(n);
  // A picture or a button that comes off the page looks broken. Links in a text can still be dragged to another tab.
  addEventListener("dragstart", (e) => { if ((e.target as Element).closest?.("img, .card, .btn")) e.preventDefault(); });
  document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const t = b.dataset.copy === "link" ? `${location.origin}/#for=${encodeURIComponent(who() || "Anna")}` : b.dataset.copy === "near" ? b.parentElement!.querySelector("code")!.textContent! : b.dataset.copy!;
    const was = (b.dataset.was ??= b.textContent!); try { await navigator.clipboard.writeText(t); b.textContent = ru ? "Скопировано" : "Copied"; } catch { prompt(ru ? "Скопируйте" : "Copy this", t); } setTimeout(() => (b.textContent = was), 1600);
  }));
}
