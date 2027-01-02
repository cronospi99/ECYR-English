import { useEffect, useState } from 'react';
import { MusicBtn, musicOn, onMusic } from '@/features/games/music';
import { t } from '@/features/classwars/i18n';
import { useWide } from '../hooks';
import { band } from '../music/band';

/** Music button of the cover. On a computer or projector where the browser still holds the sound, it says how to start it. */
export function CoverSound() {
  const wide = useWide(), [held, setHeld] = useState(false);
  useEffect(() => {
    const f = () => setHeld(musicOn() && !band.running);
    const tm = setTimeout(f, 900), a = band.watch(f), b = onMusic(f); // coming from the games page it is allowed at once
    return () => { clearTimeout(tm); a(); b(); };
  }, []);
  return (
    <span className="flex items-center gap-2.5">
      {wide && held && <span role="status" data-testid="music-hint" className="dd-rise rounded-full bg-[#061c2c]/80 px-4 py-2 text-[15px] font-bold whitespace-nowrap text-[#f4e9d3]">{t('Click anywhere for the music', 'Haz clic en cualquier parte y suena la música')}</span>}
      <MusicBtn player={band} className="dd-round !h-[46px] !w-[46px] !bg-[#061c2c]/80" />
    </span>
  );
}
