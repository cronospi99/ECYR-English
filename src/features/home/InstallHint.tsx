import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/lib/motion';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

/**
 * A quiet card on Home that helps people put ECYR on their home screen.
 * - iPhone/iPad: Safari has no install button, so it shows the two taps (Share → Add to Home Screen).
 * - Android/Chrome/Edge: uses the browser's own install offer (captured early in index.html).
 * It never shows inside the installed app, waits until the second visit, and a dismissal
 * keeps it away for three weeks. Nothing here touches the service worker.
 */

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Mode = 'ios' | 'ios-inapp' | 'android' | null;

declare global {
  interface Window {
    __ecyrInstall?: InstallEvent;
  }
  interface Navigator {
    standalone?: boolean;
  }
}

const VISITS = 'ecyr:visits';
const SESSION = 'ecyr:visit-counted';
const SNOOZE = 'ecyr:install-hint-until';
const INSTALLED = 'ecyr:pwa-installed';
const SNOOZE_DAYS = 21;

function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Instagram, Facebook, TikTok… open links in their own browser, which can't add to the home screen. */
function isInAppBrowser() {
  return /FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|Snapchat/i.test(navigator.userAgent);
}

function read(key: string, store: Storage = localStorage) {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string, store: Storage = localStorage) {
  try {
    store.setItem(key, value);
  } catch {
    /* private mode: the card simply shows again next time */
  }
}

/** Counts one visit per browser tab session and returns the total. */
function countVisit() {
  let visits = Number(read(VISITS)) || 0;
  if (read(SESSION, sessionStorage) !== '1') {
    visits += 1;
    write(VISITS, String(visits));
    write(SESSION, '1', sessionStorage);
  }
  return visits;
}

function useInstallMode(): [Mode, () => void, (() => Promise<void>) | null] {
  const [mode, setMode] = useState<Mode>(null);
  const [event, setEvent] = useState<InstallEvent | null>(() => window.__ecyrInstall ?? null);

  useEffect(() => {
    const visits = countVisit();
    if (isStandalone() || read(INSTALLED) === '1') return;
    if (Number(read(SNOOZE)) > Date.now() || visits < 2) return;

    if (isIOS()) {
      setMode(isInAppBrowser() ? 'ios-inapp' : 'ios');
      return;
    }
    const sync = () => {
      const e = window.__ecyrInstall ?? null;
      setEvent(e);
      setMode(e ? 'android' : null);
    };
    sync();
    const installed = () => {
      write(INSTALLED, '1');
      setMode(null);
    };
    window.addEventListener('ecyr:installable', sync);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('ecyr:installable', sync);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  const dismiss = () => {
    write(SNOOZE, String(Date.now() + SNOOZE_DAYS * 86_400_000));
    setMode(null);
  };

  const install = event
    ? async () => {
        await event.prompt();
        const { outcome } = await event.userChoice;
        window.__ecyrInstall = undefined; // the browser's offer can be used only once
        setEvent(null);
        if (outcome === 'accepted') write(INSTALLED, '1');
        else dismiss();
        setMode(null);
      }
    : null;

  return [mode, dismiss, install];
}

/** A small rounded chip that looks like the iOS control the step refers to. */
function Glyph({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-fill text-ink-blue mx-0.5 inline-flex size-[26px] translate-y-[-1px] items-center justify-center rounded-[8px] align-middle">
      {children}
    </span>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="border-separator text-label-2 flex size-6 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold tabular-nums">
        {n}
      </span>
      <span className="text-[15px] leading-snug">{children}</span>
    </li>
  );
}

export function InstallHint() {
  const [mode, dismiss, install] = useInstallMode();
  const reduce = useReducedMotion();
  const device = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'iPad' : 'iPhone';

  return (
    <AnimatePresence initial={!reduce}>
      {mode && (
        <motion.div
          key="install-hint"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
          transition={{ duration: reduce ? 0.15 : 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card className="relative overflow-hidden p-4 sm:p-5" role="region" aria-label="Instalar ECYR como app">
            <button
              type="button"
              onClick={dismiss}
              aria-label="Ocultar por ahora"
              className="text-label-2 hover:bg-fill absolute top-2.5 right-2.5 flex size-8 items-center justify-center rounded-full transition-colors"
            >
              <X size={17} strokeWidth={2.25} />
            </button>

            <div className="flex items-start gap-3.5 pr-8">
              <img
                src="/apple-touch-icon.png"
                alt=""
                width={52}
                height={52}
                className="size-[52px] shrink-0 rounded-[12px] shadow-[0_6px_16px_-6px_rgb(11_16_38/0.55),inset_0_0_0_0.5px_rgb(0_0_0/0.08)]"
              />
              <div className="min-w-0">
                <h3 className="text-headline">
                  {mode === 'android' ? 'Instala ECYR en tu celular' : `Instala ECYR en tu ${device}`}
                </h3>
                <p className="text-subhead text-label-2 mt-0.5">
                  {mode === 'ios-inapp'
                    ? 'Esta app no permite instalarla. Abre esta página en Safari y desde ahí agrégala a tu pantalla de inicio.'
                    : 'Se abre a pantalla completa, como una app, con un toque desde tu pantalla de inicio.'}
                </p>
              </div>
            </div>

            {mode === 'ios' && (
              <ol className="mt-4 space-y-2.5 pl-0.5">
                <Step n={1}>
                  Toca{' '}
                  <Glyph>
                    <Share size={15} strokeWidth={2.25} aria-hidden />
                  </Glyph>{' '}
                  <b className="font-semibold">Compartir</b> en la barra de Safari.
                </Step>
                <Step n={2}>
                  Elige{' '}
                  <Glyph>
                    <SquarePlus size={15} strokeWidth={2.25} aria-hidden />
                  </Glyph>{' '}
                  <b className="font-semibold">Agregar a inicio</b>{' '}
                  <span className="text-label-2">(Add to Home Screen)</span>.
                </Step>
              </ol>
            )}

            {mode === 'android' && install && (
              <div className="mt-4 flex gap-2.5">
                <Button variant="brand" size="md" onClick={() => void install()}>
                  <Download size={17} strokeWidth={2.25} aria-hidden />
                  Instalar
                </Button>
                <Button variant="gray" size="md" onClick={dismiss}>
                  Ahora no
                </Button>
              </div>
            )}
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
