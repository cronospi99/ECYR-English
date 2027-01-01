/* The music switch of the party games that play on the host's screen (Pass the Doodle and You Draw), kept
   on this device, and the credit line. The music itself: components/doodlelab/music. */
import { useEffect, useState } from 'react';
import { Music } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t } from '@/features/classwars/i18n';

const KEY = 'game:music';
let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
const subs = new Set<(on: boolean) => void>();

export const musicOn = () => on;
export function setMusicOn(v: boolean) {
  on = v;
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ }
  subs.forEach((f) => f(v));
}
export function onMusic(f: (on: boolean) => void) { subs.add(f); return () => { subs.delete(f); }; }

export function MusicBtn({ className }: { className?: string }) {
  const [m, setM] = useState(on);
  useEffect(() => onMusic(setM), []);
  return (
    <button type="button" onClick={() => setMusicOn(!m)} aria-pressed={m} aria-label={m ? t('Music off', 'Quitar música') : t('Music on', 'Poner música')}
      className={cn('relative grid h-10 w-10 place-items-center rounded-full bg-white/12 hover:bg-white/20', !m && 'opacity-60', className)}>
      <Music size={18} />
      {!m && <span className="absolute h-[2.5px] w-6 rotate-45 rounded bg-current" />}
    </button>
  );
}

/** Credit line for the tune of each game. */
export function MusicCredit({ title, className }: { title: string; className?: string }) {
  return <p className={cn('text-center text-[12.5px] font-bold opacity-70', className)}>♪ {t('Music', 'Música')}: “{title}”. {t('Original music for ECYR English.', 'Música original para ECYR English.')}</p>;
}
