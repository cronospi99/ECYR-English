import './boot';
import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { router } from './router';
import { GraphicsNotice } from './components/game/GraphicsNotice';
import { useAuth } from './store/auth';
import { useSettings, applyTheme, applyAccessibility } from './store/settings';
import { startSync } from './lib/sync';
import { startGameBridge } from './lib/gameBridge';
import { armReload } from './lib/chunks';
import { initUsage } from './lib/usage';
import { registerOfflineSupport } from './lib/sw-register';
import { initErrorLog } from './lib/errorLog';
import { startVersionWatch } from './lib/versionWatch';
import { loadMeter, meterOn } from './lib/gfx/meter';
import './styles/index.css';

/** Animations stay on unless the learner turns on "Reduce motion" in Profile (opt-in). */
function Motion({ children }: { children: ReactNode }) {
  const reduce = useSettings((s) => s.reduceMotion);
  return <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>{children}</MotionConfig>;
}

applyTheme(useSettings.getState().theme);
applyAccessibility(useSettings.getState());
useSettings.subscribe((s, prev) => {
  if (s.reduceMotion !== prev.reduceMotion || s.moreContrast !== prev.moreContrast) applyAccessibility(s);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (useSettings.getState().theme === 'system') applyTheme('system');
});

initErrorLog();
startGameBridge();
armReload();
initUsage(router);
startVersionWatch(router);
registerOfflineSupport();
void useAuth.getState().init().then(startSync);

const show = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Motion>
      <RouterProvider router={router} />
      <GraphicsNotice router={router} />
    </Motion>
  </StrictMode>,
);
if (meterOn()) void loadMeter().then(show); else show();
