/* «Show tutorial» for the title screen: one button that brings its own tutorial. It loads
   nothing until somebody wants it, and the music of the game stays low while it is open, as in the pause. */
import { lazy, Suspense, useEffect, useState } from 'react';
import { t } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { Btn } from '../ui/bits';
import { Icon } from '../ui/Deco';

const load = () => import('./index');
const Tutorial = lazy(load);

function Open({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    feedback.emit('pause');
    return () => feedback.emit('resume');
  }, []);
  return <Suspense fallback={null}><Tutorial onClose={onClose} /></Suspense>;
}

export default function TutorialButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn className={className} data-testid="show-tutorial" onPointerEnter={() => void load()} onClick={() => setOpen(true)}><Icon name="film" />{t('Show tutorial', 'Ver tutorial')}</Btn>
      {open && <Open onClose={() => setOpen(false)} />}
    </>
  );
}
