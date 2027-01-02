import { t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as PE } from "react";
import { cut } from "../../shared/emoji.ts";
import type { JoinInfo } from "../../shared/types.ts";
import { AVATAR_COUNT, MAX_NAME, PHOTO } from "../../shared/types.ts";
import { api, API } from "../net.ts";
import { Avatar, Icon, Specks, spaced } from "../ui/common.tsx";
import { Btn, feel, Sheet } from "./kit.tsx";
import { toast } from "./toast.ts";
import { store } from "./store.ts";
import { setup } from "../setup.ts";

export function AvatarGrid({ value, onPick }: { value: number | null; onPick: (n: number) => void }) {
  return <div className="avgrid">{Array.from({ length: AVATAR_COUNT }, (_, i) => <button type="button" key={i} aria-label={t("Character {n}", { n: i + 1 })} aria-pressed={value === i} className={value === i ? "on" : ""} onClick={() => { feel("tick"); onPick(i); }}><img src={`/art/a${i}.webp`} alt="" loading="lazy" /></button>)}</div>;
}

/** Drag and zoom a photo into a square, then hand back a small JPEG. */
export function Cropper({ file, onDone, onClose }: { file: File; onDone: (b: Blob) => void; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement | null>(null);
  const [z, setZ] = useState(1);
  const [ok, setOk] = useState(false);
  const pos = useRef({ x: 0, y: 0 }), fingers = useRef(new Map<number, { x: number; y: number }>()), zoom = useRef(1);
  zoom.current = z;
  const S = PHOTO;
  const draw = () => {
    const i = img.current, g = ref.current?.getContext("2d");
    if (!i || !g) return;
    const k = (S / Math.min(i.naturalWidth, i.naturalHeight)) * zoom.current, w = i.naturalWidth * k, h = i.naturalHeight * k;
    const mx = (w - S) / 2, my = (h - S) / 2;
    pos.current.x = Math.max(-mx, Math.min(mx, pos.current.x)); pos.current.y = Math.max(-my, Math.min(my, pos.current.y));
    g.fillStyle = "#222"; g.fillRect(0, 0, S, S);
    g.drawImage(i, (S - w) / 2 + pos.current.x, (S - h) / 2 + pos.current.y, w, h);
  };
  useEffect(() => {
    const url = URL.createObjectURL(file), i = new Image();
    i.onload = () => { img.current = i; setOk(true); draw(); };
    i.onerror = () => { toast(t("Couldn't open that photo. Try another one")); onClose(); };
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(draw, [z]);
  const xy = (e: PE) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * S, y: ((e.clientY - r.top) / r.height) * S }; };
  const move = (e: PE) => {
    const f = fingers.current, a = f.get(e.pointerId);
    if (!a) return;
    const b = xy(e), others = [...f].filter(([id]) => id !== e.pointerId);
    if (others.length) { const o = others[0][1]; setZ(Math.max(1, Math.min(5, zoom.current * (Math.hypot(b.x - o.x, b.y - o.y) / Math.max(Math.hypot(a.x - o.x, a.y - o.y), 1))))); }
    else { pos.current.x += b.x - a.x; pos.current.y += b.y - a.y; }
    f.set(e.pointerId, b); draw();
  };
  const lift = (e: PE) => { fingers.current.delete(e.pointerId); };
  return (
    <Sheet kind="crop" name={t("Move your face into the circle")} onClose={onClose}>
      <h2>{t("Move your face into the circle")}</h2>
      <div className="crop-w"><canvas ref={ref} width={S} height={S} onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, xy(e)); }} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} /><i /></div>
      <input type="range" min="1" max="4" step="0.01" value={z} aria-label={t("Zoom")} onChange={(e) => setZ(Number(e.target.value))} />
      <Btn big disabled={!ok} onClick={() => ref.current!.toBlob((b) => b && onDone(b), "image/jpeg", 0.86)}>{t("Done")}</Btn>
      <Btn kind="ghost" onClick={onClose}>{t("Cancel")}</Btn>
    </Sheet>
  );
}

export async function uploadPhoto(code: string, token: string, b: Blob) {
  await api(`/api/rooms/${code}/photo`, { method: "POST", body: b, headers: { authorization: `Bearer ${token}`, "content-type": "image/jpeg" } });
}

export function PhotoButton({ onFile, children }: { onFile: (f: File) => void; children: string }) {
  return <label className="btn b-soft photo"><Icon n="camera" s={26} /> {children}<input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} /></label>;
}

export function JoinForm({ info, onIn, onOther }: { info: JoinInfo; onIn: (id: string, token: string) => void; onOther: () => void }) {
  const [name, setName] = useState(store.name());
  const [char, setChar] = useState<number | null>(() => store.char() ?? Math.floor(Math.random() * AVATAR_COUNT));
  const [file, setFile] = useState<File | null>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const away = info.players.filter((p) => !p.online);
  const [fresh, setFresh] = useState(!away.length);
  useEffect(() => { if (!photo) return setUrl(""); const u = URL.createObjectURL(photo); setUrl(u); return () => URL.revokeObjectURL(u); }, [photo]);
  // Plain text needs no preflight request, and the key makes a repeated join harmless: Safari sometimes sits on a POST for ages.
  const [key] = useState(() => Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 8)).join("").padEnd(12, "0"));
  const post = (what: string, b: object) => api<{ id: string; token: string }>(`/api/rooms/${info.code}/${what}`, { method: "POST", body: JSON.stringify({ ...b, key }) }, true);
  const field = useRef<HTMLInputElement>(null), bar = useRef<HTMLDivElement>(null);
  // The button floats above the on-screen keyboard: on iPhones the keyboard covers the bottom of the page.
  useEffect(() => {
    const v = window.visualViewport; if (!v) return;
    const lift = () => { if (bar.current) bar.current.style.transform = `translateY(${-Math.max(0, Math.round(window.innerHeight - v.height - v.offsetTop))}px)`; };
    lift(); v.addEventListener("resize", lift); v.addEventListener("scroll", lift);
    return () => { v.removeEventListener("resize", lift); v.removeEventListener("scroll", lift); };
  }, [fresh]);
  const go = async () => {
    if (!name.trim()) { toast(t("Write your name")); field.current?.focus(); return; }
    setBusy(true);
    try {
      const r = await post("join", { name, char });
      store.setMe(name.trim(), char);
      if (photo) await uploadPhoto(info.code, r.token, photo).catch(() => toast(t("The photo didn't upload. Add it from the menu")));
      onIn(r.id, r.token);
    } catch (e) { toast((e as Error).message); setBusy(false); }
  };
  if (!fresh) return (
    <main className="join"><Specks n={18} />
      <h1 className="join-t">{t("Welcome back!")}</h1>
      <p className="join-s">{t("Played already? Pick yourself, your points are safe")}</p>
      <div className="back">{away.map((p) => <button type="button" key={p.id} disabled={busy} onClick={async () => { setBusy(true); try { const r = await post("reclaim", { id: p.id }); onIn(r.id, r.token); } catch (e) { toast((e as Error).message); setBusy(false); } }}><Avatar p={{ ...p, online: true }} size={84} /><b>{p.name}</b></button>)}</div>
      <Btn kind="soft" big onClick={() => setFresh(true)}>{t("I'm new here")}</Btn>
    </main>
  );
  return (
    <main className="join is-form"><Specks n={18} />
      <h1 className="join-t">{t("Who are you?")}</h1>
      <div className="join-me"><span className="avatar" style={{ width: 128, height: 128, borderColor: "#ffd166", borderWidth: 6 }}><img src={url || `/art/a${char ?? 0}.webp`} alt="" /></span></div>
      <input ref={field} className="name" value={name} placeholder={t("Your name")} aria-label={t("Your name")} autoComplete="off" autoCapitalize="words" enterKeyHint="done" onChange={(e) => setName(cut(e.target.value, MAX_NAME))} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLElement).blur(); }} />
      <PhotoButton onFile={setFile}>{photo ? t("Another photo") : t("Add your photo")}</PhotoButton>
      <p className="join-or">{t("or pick a character")}</p>
      <AvatarGrid value={photo ? null : char} onPick={(n) => { setPhoto(null); setChar(n); }} />
      <div ref={bar} className="join-go"><Btn big disabled={busy} onClick={go}>{busy ? t("Coming in") : t("Join the game")}</Btn></div>
      <p className="join-f">{t("Room {code}", { code: spaced(info.code) })}. <a href="#" onClick={(e) => { e.preventDefault(); onOther(); }}>{t("Another room")}</a>{setup.privacy && <>. <a href={setup.privacy} target="_blank" rel="noreferrer">{t("Rules, privacy, report")}</a></>}</p>
      {file && <Cropper file={file} onClose={() => setFile(null)} onDone={(b) => { setPhoto(b); setFile(null); }} />}
    </main>
  );
}
export { API };
