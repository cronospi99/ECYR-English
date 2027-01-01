/* The voice of each witness: the platform's own engine, a different person for each one. Where there is no voice (sound off, no
   network, no session) the sentence is on the screen anyway, and the booth stays lit for as long as it takes to read it. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { canSpeak, getSpeechState, speakAs, stopSpeaking, subscribeSpeech, type Speaker } from '@/lib/tts';
import { getSettings } from '../../../ui/settings';
import type { Who } from '../people';

const VOICES: Record<Who, Speaker> = {
  X1: { voice: 'female', accent: 'uk', persona: 'sonia' }, X2: { voice: 'female', accent: 'us', persona: 'jenny' },
  Y1: { voice: 'male', accent: 'us', persona: 'brian' }, Y2: { voice: 'male', accent: 'uk', persona: 'ryan' },
  Z1: { voice: 'male', accent: 'us', persona: 'christopher' }, Z2: { voice: 'male', accent: 'us', persona: 'andrew' },
};
export const voiceOf = (w: Who) => VOICES[w];
/** Time to read a sentence on the screen, in ms. */
export const readingTime = (text: string) => 900 + text.split(/\s+/).length * 300;
export interface Speaking { line: string; by: Who }
export function useVoice() {
  const [now, setNow] = useState<Speaking | null>(null), turn = useRef(0), mine = useRef(-1), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hush = useCallback(() => { turn.current++; clearTimeout(timer.current); if (mine.current >= 0 && getSpeechState().id === mine.current) stopSpeaking(); mine.current = -1; setNow(null); }, []);
  const say = useCallback((who: Speaking, text: string) => {
    hush(); const me = turn.current, since = performance.now(), least = readingTime(text); setNow(who);
    const over = () => { if (me !== turn.current) return; clearTimeout(timer.current); timer.current = setTimeout(() => { if (me === turn.current) setNow(null); }, Math.max(0, least - (performance.now() - since))); };
    let heard = false;
    if (getSettings().sfxOn && canSpeak()) { try { mine.current = speakAs(text, VOICES[who.by], { onEnd: () => { heard = true; over(); } }); } catch { mine.current = -1; } }
    // the engine may never answer: nobody waits for it
    if (mine.current < 0) over(); else timer.current = setTimeout(() => { if (!heard) over(); }, Math.max(9000, least * 2.5));
  }, [hush]);
  // another part of the app takes the voice
  useEffect(() => subscribeSpeech(() => { if (mine.current >= 0 && getSpeechState().id !== mine.current) { mine.current = -1; setNow(null); } }), []);
  useEffect(() => hush, [hush]);
  return { now, say, hush };
}
