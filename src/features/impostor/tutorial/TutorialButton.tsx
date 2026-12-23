/* "Show tutorial" for a mode of Impostor. It never opens by itself, and the player and its drawings are
   only downloaded when somebody presses it. */
import { lazy, Suspense, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { useImpostorMusicHush } from '../shared/music';

const PARTS = {
  classic: lazy(() => import('./ClassicTutorial')),
  video: lazy(() => import('./VideoTutorial')),
};

export function TutorialButton({ mode, className = 'btn btn-s', label }: { mode: keyof typeof PARTS; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  useImpostorMusicHush(open); // while the tutorial is open only its narrator is heard
  const Part = PARTS[mode];
  return (
    <>
      <button type="button" className={className} data-testid={`impostor-tutorial-${mode}`} aria-label={label} onClick={() => setOpen(true)}>
        <GraduationCap size={18} style={{ display: 'inline', verticalAlign: '-4px', marginRight: 8 }} />{t('Show tutorial', 'Mostrar tutorial')}
      </button>
      {open && <Suspense fallback={null}><Part onClose={() => setOpen(false)} /></Suspense>}
    </>
  );
}
