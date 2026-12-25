/**
 * Taxi Rush — the phone's own voice (ECYR, Dec 2026): it reads what no recording can say, because a
 * place name changes every time — the passenger's clue, where they are going, and the GPS.
 * voices.ts gives it its turn; here it only speaks, with a voice as near to the passenger's as the
 * device has. Without speechSynthesis, or without English voices, it simply says nothing.
 */
import type { VoicePersona } from './voiceLines';

const FEMALE = /female|samantha|karen|moira|tessa|victoria|zira|susan|hazel|jenny|aria|libby|sonia|catherine|allison|\bava\b|serena|fiona|joelle|nicky|google us english/i;
const MALE = /(^|[^e])male|daniel|\balex\b|fred|david|\bmark\b|george|ryan|\bguy\b|aaron|arthur|gordon|rishi|james|oliver|\btom\b|\beddy\b|\breed\b|rocko/i;

/** The GPS speaks with the device's voice as it is; people, with their sex and their age. */
const HOW: Partial<Record<VoicePersona, { man: boolean; pitch: number; rate: number }>> = {
  elegant: { man: false, pitch: 0.95, rate: 0.92 }, tourist: { man: false, pitch: 1.1, rate: 0.95 },
  eager: { man: true, pitch: 1.2, rate: 1 }, business: { man: true, pitch: 0.95, rate: 1 }, grandpa: { man: true, pitch: 0.8, rate: 0.88 },
};

export class Reader {
  private now: SpeechSynthesisUtterance | null = null; // (kept: Chrome forgets the end of one nobody holds)
  private readonly syn = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

  /** Read it at this volume (0..1). */
  speak(text: string, who: VoicePersona | null, volume: number): void {
    const syn = this.syn;
    if (!syn || volume <= 0 || !text) return;
    try {
      syn.cancel();
      const u = new SpeechSynthesisUtterance(text), h = who ? HOW[who] : undefined, v = this.voice(h?.man);
      u.lang = v?.lang ?? 'en-US'; if (v) u.voice = v;
      u.rate = h?.rate ?? 0.95; u.pitch = h?.pitch ?? 1; u.volume = Math.min(1, volume);
      u.onend = u.onerror = () => { if (this.now === u) this.now = null; };
      this.now = u;
      syn.speak(u);
    } catch { this.now = null; }
  }

  get reading(): boolean { return !!this.now && !!this.syn && (this.syn.speaking || this.syn.pending); }
  cancel(): void { this.now = null; try { this.syn?.cancel(); } catch { /* ignore */ } }

  private voice(man: boolean | undefined): SpeechSynthesisVoice | null {
    const all = (this.syn?.getVoices() ?? []).filter((v) => /^en/i.test(v.lang));
    if (man !== undefined) { const like = all.find((v) => (man ? MALE : FEMALE).test(v.name) && !(man && /female/i.test(v.name))); if (like) return like; }
    for (const tag of ['en-GB', 'en-US', 'en']) { const v = all.find((x) => x.lang.replace('_', '-').startsWith(tag)); if (v) return v; }
    return all[0] ?? null;
  }
}
