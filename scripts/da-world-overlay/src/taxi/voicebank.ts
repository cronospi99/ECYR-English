/**
 * Taxi Rush — the recordings (ECYR, Dec 2026).
 *
 * One mp3 per person (public/voices/, 24 kHz mono, 200–330 KB) and voices.json with where each
 * line begins and how long it lasts. A minute and a quarter of speech decoded the usual way, at
 * the 48 kHz of the sound card in 32-bit floats, is 14 MB a person: 84 MB for the six. Here it is
 * decoded at its own 24 kHz and kept in 16 bits, 3.5 MB a person, and only the last KEEP people
 * who were needed stay (the driver always). A line becomes an AudioBuffer when it is spoken.
 *
 * Nothing here can stop the game: a file that does not come, or is broken, is simply a person who
 * says nothing (their words are still shown), and is asked for again with the next passenger.
 */
import type { VoicePersona } from './voiceLines';

interface Person { file: string; kbps?: number; clips: Record<string, [start: number, seconds: number]> }
type Manifest = Record<string, Person>;

/** A line ready to play: its samples, and how loud it is every `STEP` seconds (0..1), for the mouth. */
export interface Clip { pcm: Int16Array; rate: number; seconds: number; loud: Uint8Array }

/** One value of loudness for this many seconds. */
export const STEP = 0.02;
const RATE = 24000, CHUNK = 1 << 16, TRIES = 3;
/** The driver, whoever is in the cab, whoever is next, and one more, so that two passengers at the same distance do not take turns to load. */
export const KEEP = 4;

const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** The browser's decoder, old Safari included (it only knows callbacks). */
function decode(ac: BaseAudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((ok, no) => { const p = ac.decodeAudioData(data, ok, no) as Promise<AudioBuffer> | undefined; p?.catch?.(no); });
}

interface Voice { pcm: Int16Array; rate: number }

export class VoiceBank {
  private manifest: Promise<Manifest | null> | null = null;
  private index: Manifest | null = null;
  private readonly voices = new Map<string, Voice>();
  private readonly failed = new Map<string, number>();
  /** Who has been needed, the latest first. */
  private recent: string[] = [];
  private busy = false;

  constructor(private readonly base: string, private readonly fallback: () => BaseAudioContext | null) {}

  /** These people are needed, in this order; whoever has not been for longest is forgotten. Never throws. */
  want(people: readonly VoicePersona[]): void {
    this.recent = [...new Set<string>([...people, ...this.recent])].slice(0, KEEP);
    for (const k of [...this.voices.keys()]) if (!this.recent.includes(k)) this.voices.delete(k);
    if (!this.busy) void this.bring();
  }

  /** One at a time, and always whoever is most needed next. */
  private async bring(): Promise<void> {
    this.busy = true;
    const tried = new Set<string>();
    for (;;) {
      const who = this.recent.find((p) => !this.voices.has(p) && !tried.has(p) && (this.failed.get(p) ?? 0) < TRIES);
      if (!who) break;
      tried.add(who);
      const ok = await this.load(who).catch(() => false);
      if (!ok) this.failed.set(who, (this.failed.get(who) ?? 0) + 1); else this.failed.delete(who);
    }
    this.busy = false;
  }

  ready(who: VoicePersona): boolean { return this.voices.has(who); }
  /** Bytes of sound kept. */
  get bytes(): number { let n = 0; for (const v of this.voices.values()) n += v.pcm.byteLength; return n; }
  get people(): string[] { return [...this.voices.keys()]; }

  private async get(url: string): Promise<Response | null> {
    const r = await fetch(url, { priority: 'low' } as RequestInit);
    return r.ok ? r : null;
  }

  private async load(who: string): Promise<boolean> {
    this.manifest ??= this.get(this.base + 'voices.json').then((r) => (r ? (r.json() as Promise<Manifest>) : null)).catch(() => null);
    const m = await this.manifest;
    if (!m) { this.manifest = null; return false; }
    this.index = m;
    const file = m[who]?.file;
    if (!file) return false;
    const res = await this.get(this.base + file);
    if (!res) return false;
    const data = await res.arrayBuffer();
    let buf: AudioBuffer | null = null;
    const O = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
    // (decoding takes the bytes away: a copy, in case it has to be tried another way)
    try { if (O) buf = await decode(new O(1, 1, RATE), data.slice(0)); } catch { buf = null; }
    if (!buf) { const ac = this.fallback(); if (!ac) return false; buf = await decode(ac, data); }
    // down to 16 bits a slice at a time, so that no frame of the game waits for it
    const from = buf.getChannelData(0), pcm = new Int16Array(from.length);
    for (let i = 0; i < from.length; i += CHUNK) {
      const to = Math.min(from.length, i + CHUNK);
      for (let k = i; k < to; k++) { const v = from[k]; pcm[k] = (v > 1 ? 1 : v < -1 ? -1 : v) * 32767; }
      await breathe();
    }
    // (not needed any more by now: nobody to blame)
    if (this.recent.includes(who)) this.voices.set(who, { pcm, rate: buf.sampleRate });
    return true;
  }

  private where(id: string): { who: string; at: [number, number] } | null {
    if (!this.index) return null;
    for (const who of this.voices.keys()) { const at = this.index[who]?.clips[id]; if (at) return { who, at }; }
    return null;
  }

  /** Seconds of a line, or 0 if it cannot be played now. */
  length(id: string): number { return this.where(id)?.at[1] ?? 0; }

  clip(id: string): Clip | null {
    const w = this.where(id);
    if (!w) return null;
    const v = this.voices.get(w.who)!, a = Math.max(0, Math.floor(w.at[0] * v.rate)), b = Math.min(v.pcm.length, Math.ceil((w.at[0] + w.at[1]) * v.rate));
    if (b - a < v.rate * 0.05) return null;
    const pcm = v.pcm.subarray(a, b), win = Math.round(v.rate * STEP), n = Math.ceil(pcm.length / win), loud = new Uint8Array(n);
    let top = 1;
    const rms = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = i * win; k < Math.min(pcm.length, (i + 1) * win); k += 2) { s += pcm[k] * pcm[k]; c++; } rms[i] = Math.sqrt(s / Math.max(1, c)); if (rms[i] > top) top = rms[i]; }
    // the jaw follows the syllables: loud ones open it wide, consonants and breaths close it
    for (let i = 0; i < n; i++) loud[i] = 255 * Math.min(1, Math.max(0, (rms[i] / top - 0.07) * 1.25));
    return { pcm, rate: v.rate, seconds: pcm.length / v.rate, loud };
  }
}
