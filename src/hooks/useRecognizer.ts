import { useCallback, useEffect, useRef, useState } from 'react';
import { getRecognition } from '@/lib/speech';

export type MicError = 'unsupported' | 'denied' | 'no-speech' | 'network' | 'other';

export interface Heard {
  transcript: string;
  confidence: number;
}

/**
 * One-shot English speech recognition (Web Speech API, free, in the browser).
 * `start()` listens until the learner stops talking and returns every
 * alternative the recogniser offers, so callers can pick the best match.
 */
export function useRecognizer(lang: 'en-US' | 'en-GB' = 'en-US') {
  const Rec = getRecognition();
  const rec = useRef<InstanceType<NonNullable<typeof Rec>> | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<MicError | null>(null);
  useEffect(() => () => rec.current?.abort?.(), []);

  const start = useCallback(
    (onResult: (alts: Heard[]) => void) => {
      if (!Rec) {
        setError('unsupported');
        return;
      }
      setError(null);
      rec.current?.abort?.();
      const r = new Rec();
      r.lang = lang;
      r.interimResults = false;
      r.maxAlternatives = 5;
      let got = false;
      r.onresult = (e) => {
        const alts: Heard[] = [];
        for (let k = 0; k < e.results.length; k++) {
          const res = e.results[k]!;
          for (let a = 0; a < res.length; a++) alts.push({ transcript: res[a]!.transcript, confidence: res[a]!.confidence });
        }
        got = alts.length > 0;
        if (got) onResult(alts);
      };
      r.onerror = (e) => {
        setListening(false);
        setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'denied' : e.error === 'no-speech' ? 'no-speech' : e.error === 'network' ? 'network' : e.error === 'aborted' ? null : 'other');
      };
      r.onend = () => {
        setListening(false);
        if (!got) setError((cur) => cur ?? 'no-speech');
      };
      rec.current = r;
      try {
        r.start();
        setListening(true);
      } catch {
        setListening(false);
        setError('other');
      }
    },
    [Rec, lang],
  );

  const stop = useCallback(() => rec.current?.stop(), []);
  return { supported: !!Rec, listening, error, start, stop, clearError: () => setError(null) };
}

export const MIC_HELP: Record<MicError, string> = {
  unsupported: 'Este navegador no reconoce voz. Usa Chrome, Edge o Safari actualizados.',
  denied: 'El micrófono está bloqueado. Permítelo en el candado de la barra de direcciones y vuelve a intentar.',
  'no-speech': 'No te escuché. Acércate al micrófono y habla después de tocar el botón.',
  network: 'El reconocimiento de voz necesita internet. Revisa tu conexión.',
  other: 'No se pudo usar el micrófono. Intenta otra vez.',
};
