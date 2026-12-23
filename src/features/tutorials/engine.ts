/* Plays a tutorial: the narrator's recordings on one Web Audio clock, which is also the clock of the drawing,
   so voice and picture cannot drift apart. Pausing, restarting or moving the bar re-schedules the recordings
   from that exact point.

   The voice is always the app's default one (Ava, Microsoft neural, through /api/tts), whatever voice each
   person picked in their profile. It never changes to the device's voice: if Ava is not available, the tutorial
   goes on with its captions and says so. Recordings stay in this device's cache after the first time.

   Each phrase is its own recording, said in its own mood, and the silence that the service leaves around it is
   cut: the pauses are the script's, not the recording's. */
import { fetchTtsBlob, presignTts } from '@/lib/tts/edge';
import { defaultPersonaFor } from '@/lib/tts/voices';
import { voiced } from './voiced';
import { MOODS, layout, remap, type Beat, type Layout, type Step } from './timeline';

export const NARRATOR = defaultPersonaFor(null, 'en-US');
/** How long "Play" waits for the recordings before starting with what there is. */
const PATIENCE_MS = 20_000;

export type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'ended';
export interface Snapshot {
  status: Status;
  layout: Layout;
  /** Recordings ready, and how many there are. */
  ready: number;
  count: number;
  /** Some recordings could not be fetched: those sentences are captions only. */
  silent: boolean;
}

type AC = typeof AudioContext;
/** A recording and the part of it with voice. */
interface Clip { buf: AudioBuffer; from: number; dur: number }

export class TutorialEngine {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private clips: (Clip | undefined)[][];
  private nodes: AudioBufferSourceNode[] = [];
  private fns = new Set<() => void>();
  private snap: Snapshot;
  private pending: Promise<void> | null = null;
  /** Position when the clock was last started, and the clock's reading then. */
  private at = 0;
  private mark = 0;
  private audioClock = false;
  private run = 0;
  private resumeAfterScrub = false;

  constructor(readonly steps: readonly Step[]) {
    this.clips = steps.map((s) => s.beats.map(() => undefined));
    this.snap = { status: 'idle', layout: this.measure(), ready: 0, count: this.clips.flat().length, silent: false };
  }

  getSnapshot = () => this.snap;
  subscribe = (f: () => void) => { this.fns.add(f); return () => void this.fns.delete(f); };
  private set(p: Partial<Snapshot>) { this.snap = { ...this.snap, ...p }; this.fns.forEach((f) => f()); }
  private measure() { return layout(this.steps, this.clips.map((row) => row.map((c) => c?.dur))); }
  private missing() { return this.clips.some((row) => row.some((c) => !c)); }

  // ------------------------------------------------------------- recordings
  private context(): AudioContext | null {
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: AC; webkitAudioContext?: AC };
      const C = w.AudioContext ?? w.webkitAudioContext;
      if (!C) return null;
      try {
        const c = new C();
        this.ctx = c;
        this.out = c.createGain();
        this.out.connect(c.destination);
        // A phone call or another app takes the sound: stop there instead of going on mute.
        c.onstatechange = () => { if (this.ctx === c && c.state !== 'running' && this.audioClock && this.snap.status === 'playing') this.pause(); };
      } catch { return null; }
    }
    return this.ctx;
  }
  /** Fetches the recordings that are missing (all of them at once). */
  load(): Promise<void> {
    this.pending ??= this.fetchAll().finally(() => { this.pending = null; });
    return this.pending;
  }
  private async fetchAll() {
    const todo = this.steps.flatMap((s, i) => s.beats.map((b, j) => ({ b, i, j }))).filter(({ i, j }) => !this.clips[i]![j]);
    if (!todo.length) return;
    const how = (b: Beat) => MOODS[b.mood ?? 'say'];
    presignTts(todo.map(({ b }) => ({ text: b.say, voice: NARRATOR.edge, ...how(b) })));
    const one = async ({ b, i, j }: (typeof todo)[number]) => {
      try {
        const blob = await fetchTtsBlob(b.say, NARRATOR.edge, how(b).rate, how(b).pitch);
        const c = this.context();
        if (!c) return;
        const buf = await c.decodeAudioData(await blob.arrayBuffer());
        this.clips[i]![j] = { buf, ...voiced(buf.getChannelData(0), buf.sampleRate) };
        this.relayout();
      } catch { /* this sentence stays as a caption */ }
    };
    // Six at a time, the first phrases first.
    const queue = [...todo];
    await Promise.all(Array.from({ length: 6 }, async () => { for (let x = queue.shift(); x; x = queue.shift()) await one(x); }));
    this.set({ silent: this.missing() });
  }
  /** A real length arrived: stay on the same moment of the same step. */
  private relayout() {
    const from = this.snap.layout, t = this.time(), to = this.measure();
    this.at = remap(from, to, t);
    const playing = this.snap.status === 'playing';
    this.set({ layout: to, ready: this.clips.flat().filter(Boolean).length });
    if (playing) this.start(this.at);
  }

  // ------------------------------------------------------------------ clock
  private read() { return this.audioClock && this.ctx ? this.ctx.currentTime : performance.now() / 1000; }
  /** The second of the timeline now. */
  time(): number {
    const { status, layout: l } = this.snap;
    return status === 'playing' ? Math.max(0, Math.min(l.total, this.at + this.read() - this.mark)) : Math.min(l.total, this.at);
  }
  /** Called on every frame: notices the end. */
  frame(): number {
    const t = this.time();
    if (this.snap.status === 'playing' && t >= this.snap.layout.total - 0.01) {
      this.silence();
      this.at = this.snap.layout.total;
      this.set({ status: 'ended' });
      return this.at;
    }
    return t;
  }
  private silence() {
    for (const n of this.nodes) { try { n.stop(); } catch { /* not started */ } n.disconnect(); }
    this.nodes = [];
  }
  /** Schedules every recording from second `t` on, against one clock. */
  private start(t: number) {
    this.silence();
    const c = this.ctx, l = this.snap.layout;
    this.audioClock = c?.state === 'running';
    this.at = t;
    this.mark = this.read();
    if (!c || !this.out || !this.audioClock) return;
    this.clips.forEach((row, i) => row.forEach((clip, j) => {
      if (!clip) return;
      const { at } = l.beats[i]![j]!, skip = Math.max(0, t - at);
      if (skip >= clip.dur) return;
      const n = c.createBufferSource();
      n.buffer = clip.buf;
      n.connect(this.out!);
      n.start(this.mark + Math.max(0, at - t), clip.from + skip, clip.dur - skip);
      this.nodes.push(n);
    }));
  }

  // --------------------------------------------------------------- controls
  /** Call it inside the tap: browsers only let sound start there. */
  play() {
    const { status, layout: l } = this.snap;
    if (status === 'playing' || status === 'loading') return;
    if (status === 'ended' || this.at >= l.total - 0.05) this.at = 0;
    const run = ++this.run;
    const c = this.context();
    const awake = c && c.state !== 'running' ? Promise.race([c.resume().catch(() => undefined), wait(600)]) : Promise.resolve();
    const missing = this.missing();
    if (missing || (c && c.state !== 'running')) this.set({ status: 'loading' });
    void Promise.all([awake, missing ? Promise.race([this.load(), wait(PATIENCE_MS)]) : undefined]).then(() => {
      if (run !== this.run) return;
      // The browser still refuses sound (it did not count the tap): wait for the big Play button.
      if (c && c.state !== 'running' && this.clips.flat().some(Boolean)) return this.set({ status: 'paused' });
      this.start(this.at);
      this.set({ status: 'playing' });
    });
  }
  pause() {
    const s = this.snap.status;
    if (s !== 'playing' && s !== 'loading') return;
    this.at = this.time();
    this.run++;
    this.silence();
    this.set({ status: 'paused' });
  }
  toggle() { if (this.snap.status === 'playing' || this.snap.status === 'loading') this.pause(); else this.play(); }
  restart() { this.pause(); this.at = 0; this.set({ status: 'paused' }); this.play(); }
  seek(t: number) {
    const to = Math.max(0, Math.min(this.snap.layout.total, t));
    if (this.snap.status === 'playing') { this.start(to); this.set({}); return; }
    this.at = to;
    if (this.snap.status !== 'loading') this.set({ status: to >= this.snap.layout.total ? 'ended' : 'paused' });
    else this.set({});
  }
  /** The bar is being dragged: the drawing follows the finger in silence, and the voice picks up where it is let go. */
  scrubStart() { this.resumeAfterScrub = this.snap.status === 'playing' || this.snap.status === 'loading'; this.pause(); }
  scrubEnd() { if (this.resumeAfterScrub && this.at < this.snap.layout.total) this.play(); this.resumeAfterScrub = false; }
  /** Stops everything. It can be played again afterwards. */
  dispose() {
    this.pause();
    this.run++;
    const c = this.ctx;
    this.ctx = this.out = null;
    this.audioClock = false;
    if (c) void c.close().catch(() => undefined);
  }
}

const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
