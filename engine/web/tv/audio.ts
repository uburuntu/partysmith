// Everything the TV plays: looped music per game, voice clips (music ducks under them), synthesised effects.
import { MUSIC, SFX as RECORDED } from "virtual:sounds";

type Ctx = AudioContext;
let ac: Ctx | null = null;
let master: GainNode, musicBus: GainNode, voiceBus: GainNode, sfxBus: GainNode;
const cache = new Map<string, Promise<AudioBuffer | null>>();
let wantMusic = "";
let playing: { name: string; src: AudioBufferSourceNode; g: GainNode } | null = null;
let voice: AudioBufferSourceNode | null = null;
let muted = false;
const subs = new Set<() => void>();
export const soundReady = () => ac?.state === "running";
export const onSound = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;
    ac = new AC() as Ctx;
    const bus = (v: number, to: AudioNode) => { const g = ac!.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = ac.createDynamicsCompressor();
    lim.connect(ac.destination);
    master = bus(muted ? 0 : 1, lim);
    musicBus = bus(0.32, master); voiceBus = bus(1.15, master); sfxBus = bus(0.5, master);
    ac.onstatechange = () => { subs.forEach((f) => f()); };
  }
  void ac.resume().then(() => { subs.forEach((f) => f()); if (wantMusic) { const w = wantMusic; wantMusic = ""; void music(w); } void warmUp(); });
}
// webOS and Safari suspend audio in the background.
document.addEventListener("visibilitychange", () => { if (!document.hidden && ac) void ac.resume(); });

export function setMuted(m: boolean) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.1); subs.forEach((f) => f()); }
export const isMuted = () => muted;

function load(url: string): Promise<AudioBuffer | null> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(url)))).then((b) => new Promise<AudioBuffer>((ok, bad) => ac!.decodeAudioData(b, ok, bad))).catch(() => { cache.delete(url); return null; });
    cache.set(url, p);
  }
  return p;
}

/** Long tracks take turns, so a game never sounds like a twenty-second loop. Files: games/<id>/public/music.<n>.mp3. */
const turn = new Map<string, number>();
let nextUp: ReturnType<typeof setTimeout> | undefined;
const FADE = 1.6;
function stopMusic() { clearTimeout(nextUp); if (playing && ac) { const p = playing; p.g.gain.setTargetAtTime(0, ac.currentTime, 0.35); try { p.src.stop(ac.currentTime + FADE + 0.4); } catch { /* already over */ } playing = null; } }

/** Changes the tune; the same name keeps playing. `force` moves on to the next track of the list. */
export async function music(name: string, force = false) {
  if (name === wantMusic && !force) return;
  wantMusic = name;
  if (!ac) return;
  const list = MUSIC[name], k = turn.get(name) ?? Math.floor(Math.random() * 8);
  turn.set(name, k + 1);
  const url = list ? list[k % list.length] : "";
  const buf = url ? await load(url) : null;
  if (wantMusic !== name) return;
  stopMusic();
  // Decoded music is heavy (about 25 MB a track): a TV keeps only what it plays.
  for (const u of [...cache.keys()]) if (/music/.test(u) && u !== url) cache.delete(u);
  if (!buf) return;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf;
  g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime + 0.1, 0.45);
  src.connect(g); g.connect(musicBus);
  src.start();
  const wait = () => { if (wantMusic !== name || playing?.src !== src) return; if (ac!.state !== "running") { nextUp = setTimeout(wait, 1500); return; } void music(name, true); };
  nextUp = setTimeout(wait, Math.max(5, buf.duration - FADE - 0.6) * 1000);
  src.onended = () => { if (playing?.src === src && wantMusic === name) void music(name, true); };
  playing = { name, src, g };
}

// ---------- recorded effects ----------
const VOL: Record<string, number> = { applause: 0.8, cheer: 0.8, laugh: 0.9, coin: 0.55, firework: 0.7 };
const lastTake = new Map<string, number>();
/** Plays a recorded effect if there is one and it has loaded. */
function sample(name: string): boolean {
  const list = RECORDED[name];
  if (!list || !ac) return false;
  const n = ((lastTake.get(name) ?? Math.floor(Math.random() * 9)) + 1) % list.length; lastTake.set(name, n);
  const p = load(list[n]), at = performance.now();
  void p.then((buf) => { if (!buf || !ac || performance.now() - at > 350) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = (VOL[name] ?? 1) * 1.5; s.connect(g); g.connect(sfxBus); s.start(); });
  return true;
}
/** Fetch the short effects ahead of time, a few at a time. */
export async function warmUp() { for (const list of Object.values(RECORDED)) for (const f of list) await load(f); }

let isRead = false, queued = "", job = 0;
async function speak(url: string, reads: boolean) {
  const me = ++job; isRead = reads;
  const buf = await load(url);
  cache.delete(url); // a thousand questions would not fit in a TV's memory
  if (!buf || !ac || me !== job) return next();
  try { voice?.stop(); } catch { /* already over */ }
  const src = (voice = ac.createBufferSource());
  src.buffer = buf; src.connect(voiceBus);
  musicBus.gain.setTargetAtTime(0.1, ac.currentTime, 0.08);
  src.onended = () => { if (voice !== src) return; voice = null; musicBus.gain.setTargetAtTime(0.32, ac!.currentTime, 0.4); next(); };
  src.start(ac.currentTime + 0.12);
}
function next() { if (queued && !voice) { const q = queued; queued = ""; void speak(`/audio/voice/${q}.mp3`, true); } }
let loading = false;
export async function say(name: string) {
  if (!ac) return;
  queued = ""; loading = true;
  await speak(`/audio/voice/${name}.mp3`, false); loading = false; next();
}
/** A question: after the line that announces it, never over it. */
export function read(name: string) { if (!ac) return; queued = name; if (!loading) next(); }
/** The question is over, so is its reading. The host's own lines may finish. */
export function stopReading() { queued = ""; if (isRead) { job++; try { voice?.stop(); } catch { /* already over */ } } }
export function hush() { queued = ""; job++; try { voice?.stop(); } catch { /* already over */ } }

// ---------- synth ----------
function tone(f: number, at: number, len: number, o: { type?: OscillatorType; v?: number; to?: number; a?: number } = {}) {
  const t = ac!.currentTime + at, os = ac!.createOscillator(), g = ac!.createGain();
  os.type = o.type ?? "sine"; os.frequency.setValueAtTime(f, t);
  if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.v ?? 0.4, t + (o.a ?? 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  os.connect(g); g.connect(sfxBus); os.start(t); os.stop(t + len + 0.05);
}
let noiseBuf: AudioBuffer | null = null;
function noise(at: number, len: number, f: number, o: { v?: number; to?: number; q?: number; type?: BiquadFilterType } = {}) {
  if (!noiseBuf) { noiseBuf = ac!.createBuffer(1, ac!.sampleRate * 2, ac!.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac!.currentTime + at, s = ac!.createBufferSource(), b = ac!.createBiquadFilter(), g = ac!.createGain();
  s.buffer = noiseBuf; b.type = o.type ?? "bandpass"; b.Q.value = o.q ?? 1; b.frequency.setValueAtTime(f, t);
  if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + len);
  g.gain.setValueAtTime(o.v ?? 0.4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(b); b.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + len + 0.05);
}
const bell = (f: number, at: number, v = 0.35, len = 1.2) => { tone(f, at, len, { v }); tone(f * 2.76, at, len * 0.5, { v: v * 0.35 }); tone(f * 5.4, at, len * 0.2, { v: v * 0.15 }); };

export const SFX: Record<string, () => void> = {
  burn: () => { noise(0, 0.25, 900, { to: 4200, v: 0.4 }); for (let i = 0; i < 9; i++) noise(0.2 + i * 0.11, 0.04, 5200, { v: 0.22 }); },
  wipe: () => noise(0, 0.6, 300, { to: 3000, v: 0.35 }),
  coin: () => { tone(988, 0, 0.08, { type: "square", v: 0.12 }); tone(1319, 0.07, 0.3, { type: "square", v: 0.12 }); },
  lead: () => { [523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.09, 0.3)); },
  storm: () => { for (let i = 0; i < 8; i++) noise(i * 0.12, 0.08, 3000, { v: 0.35 }); },
  join: () => { bell(660, 0); bell(990, 0.09); },
  pop: () => tone(420, 0, 0.12, { to: 900, v: 0.35 }),
  tick: () => tone(1250, 0, 0.05, { type: "square", v: 0.12 }),
  ding: () => bell(1180, 0, 0.4),
  more: () => { tone(520, 0, 0.15, { type: "triangle" }); tone(780, 0.12, 0.25, { type: "triangle" }); },
  start: () => { noise(0, 0.7, 300, { to: 4000, v: 0.3 }); [392, 523, 659, 784].forEach((f, i) => bell(f, 0.35 + i * 0.09, 0.3)); },
  whoosh: () => noise(0, 0.45, 400, { to: 3500, v: 0.4 }),
  reveal: () => { noise(0, 0.25, 6000, { v: 0.25 }); [523, 659, 784].forEach((f) => bell(f, 0.03, 0.22)); },
  right: () => { [659, 830, 988].forEach((f, i) => bell(f, i * 0.08, 0.3)); },
  wrong: () => { tone(220, 0, 0.35, { type: "sawtooth", to: 150, v: 0.2 }); tone(165, 0.02, 0.4, { type: "sawtooth", to: 110, v: 0.18 }); },
  drum: () => { for (let i = 0; i < 22; i++) noise(i * 0.055, 0.06, 1400, { v: 0.08 + i * 0.013 }); noise(1.25, 0.7, 5000, { v: 0.4, type: "highpass" }); tone(110, 1.25, 0.4, { v: 0.5, to: 60 }); },
  boom: () => { tone(120, 0, 0.7, { v: 0.8, to: 38 }); noise(0, 0.5, 900, { v: 0.45, to: 150, type: "lowpass" }); },
  slide: () => tone(300, 0, 0.35, { to: 720, v: 0.2, type: "triangle" }),
  laugh: () => { for (let i = 0; i < 5; i++) tone(520 - i * 35, i * 0.11, 0.09, { type: "triangle", v: 0.3, to: 420 - i * 35 }); },
  clock: () => { bell(196, 0, 0.7, 3); tone(98, 0, 2.6, { v: 0.4 }); },
  fanfare: () => { const s: [number, number, number][] = [[523, 0, 0.16], [523, 0.17, 0.16], [523, 0.34, 0.16], [659, 0.5, 0.35], [587, 0.86, 0.16], [659, 1.03, 0.16], [784, 1.2, 0.9]]; for (const [f, t, l] of s) { tone(f, t, l, { type: "sawtooth", v: 0.16 }); tone(f / 2, t, l, { type: "square", v: 0.08 }); tone(f * 1.26, t, l, { type: "triangle", v: 0.15 }); } noise(1.2, 1.1, 7000, { v: 0.25, type: "highpass" }); },
  firework: () => { tone(300, 0, 0.7, { to: 1500, v: 0.1 }); noise(0.7, 1.1, 1200, { v: 0.5, to: 200, type: "lowpass" }); for (let i = 0; i < 12; i++) noise(0.85 + Math.random() * 0.7, 0.05, 5000, { v: 0.2 }); },
};
export function sfx(name: string) { if (soundReady() && !sample(name)) (SFX[name] ?? SFX[name.split(".")[0]])?.(); }
/** Answers arrive one by one, each a note higher: the room hears itself getting ready. */
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
export function step(i: number) { if (soundReady()) { bell(SCALE[Math.min(Math.max(i, 0), 9)], 0, 0.3, 0.7); tone(SCALE[Math.min(Math.max(i, 0), 9)] / 2, 0, 0.12, { type: "triangle", v: 0.25 }); } }
