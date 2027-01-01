/* The animated tutorial of Consequence Engine, on the player that every game shares
   (features/tutorials). Load it only when somebody asks for it:
     const Tutorial = lazy(() => import('../tutorial'));
     {open && <Suspense fallback={null}><Tutorial onClose={() => setOpen(false)} /></Suspense>} */
import { useMemo, type CSSProperties } from 'react';
import '@fontsource/poiret-one/latin-400.css';
import '@fontsource/pathway-gothic-one/latin-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-700.css';
import { Tutorial, type TutorialTheme } from '@/features/tutorials/Tutorial';
import { t, useGameLang } from '@/lib/gameLang';
import { art } from '../ui/assets';
import { GAME_TITLE } from '../ui/Menu';
import { makeScene } from './scenes';
import { consequenceSteps } from './script';
import './tutorial.css';

const THEME: TutorialTheme = {
  bg: 'radial-gradient(130% 110% at 50% 0%, #223431 0%, #16201d 45%, #0f130e 100%)',
  panel: '#1a2521', line: '#c5aa7d', ink: '#f4eedb', dim: '#c6cdbd', accent: '#d2a971', onAccent: '#1c1105', font: "'Alegreya Sans', system-ui, sans-serif",
};

export default function ConsequenceTutorial({ onClose }: { onClose: () => void }) {
  useGameLang();
  const { steps, Scene } = useMemo(() => {
    const steps = consequenceSteps(), titles = Object.fromEntries(steps.map((s) => [s.id, s.title]));
    const Inner = makeScene(titles);
    const vars = { '--marble': `url(${art('marble')})`, '--copper': `url(${art('copper')})` } as CSSProperties;
    return { steps, Scene: (p: Parameters<typeof Inner>[0]) => <div className="absolute inset-0" style={vars}><Inner {...p} /></div> };
  }, []);
  return <Tutorial steps={steps} Scene={Scene} theme={THEME} className="cet-tu" label={t(`${GAME_TITLE} tutorial`, `Tutorial de ${GAME_TITLE}`)} title={<span className="cet-title">{GAME_TITLE}</span>} onClose={onClose} />;
}
