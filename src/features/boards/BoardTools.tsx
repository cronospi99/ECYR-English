import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { FlaskConical, Languages } from 'lucide-react';
import { PageLoader } from '@/components/ui/Misc';
import { Sheet } from '@/features/portfolio/Sheet';
import { TranslatorHost, useTranslator } from '@/components/learning/Translator';
import { cn } from '@/lib/cn';

// Loaded only when first opened, as in the app's tool dock.
const QuickVerbLab = lazy(() => import('@/features/verblab/QuickVerbLab'));

/**
 * The live board's own tool dock: the app's side bar reduced to the two tools a class needs
 * while writing on the board — the translator and the quick Verb Lab. Notes and the other dock
 * buttons stay out: the board already is the place where the class writes.
 * A vertical pill on the right edge (the Add button and the zoom live at the bottom corners).
 * Alt+V opens the Verb Lab and Alt+T the translator, as long as no text box has the focus.
 */
export function BoardTools({ presenting, extra }: { presenting?: boolean; /** The teacher's classroom tools, as a second pill under this one. */ extra?: ReactNode }) {
  const [verbs, setVerbs] = useState(false);
  const tOpen = useTranslator((s) => s.open);
  const toggleT = useTranslator((s) => s.toggle);
  const closeT = useTranslator((s) => s.close);

  // Leaving the board closes the translator (it is shared with the rest of the app).
  useEffect(() => () => closeT(), [closeT]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      // Writing a card (Option+V/T type characters on a Mac): leave the keys to the text box.
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.code === 'KeyV') {
        e.preventDefault();
        closeT();
        setVerbs((v) => !v);
      } else if (e.code === 'KeyT') {
        e.preventDefault();
        setVerbs(false);
        toggleT();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeT, toggleT]);

  const btn =
    'relative inline-flex items-center justify-center rounded-full transition-[transform,background-color] active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)] hover:bg-fill-2';
  const size = presenting ? 'h-12 w-12' : 'h-10 w-10 sm:h-11 sm:w-11';
  const icon = presenting ? 24 : 21;

  return (
    <>
      <div className="fixed top-1/2 right-1.5 z-[25] flex -translate-y-1/2 flex-col items-center gap-2 sm:right-2.5">
      <motion.div
        initial={{ opacity: 0, x: 16 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        role="toolbar"
        aria-label="Board tools"
        className="material-strong shadow-float border-separator flex flex-col gap-1 rounded-full border p-1"
      >
        <button
          type="button"
          className={cn(btn, size, 'text-ink-indigo', tOpen && 'bg-[color-mix(in_srgb,var(--indigo)_16%,transparent)]')}
          // Keep a selected word on the board selected: the translator reads it before focus moves.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setVerbs(false);
            toggleT();
          }}
          aria-label="Translator (Alt+T)"
          title="English ↔ Spanish translator (Alt+T)"
          aria-expanded={tOpen}
          aria-haspopup="dialog"
        >
          <Languages size={icon} strokeWidth={2.1} />
        </button>
        <span className="bg-separator mx-auto h-px w-5" aria-hidden />
        <button
          type="button"
          className={cn(btn, size, 'text-ink-orange', verbs && 'bg-fill-2')}
          onClick={() => {
            closeT();
            setVerbs(true);
          }}
          aria-label="Verb Lab: conjugation and phrasal verbs (Alt+V)"
          title="Verb Lab: conjugation and phrasal verbs (Alt+V)"
          aria-haspopup="dialog"
        >
          <FlaskConical size={icon} strokeWidth={2.1} />
        </button>
      </motion.div>
      {extra}
      </div>

      <TranslatorHost />

      <Sheet open={verbs} onClose={() => setVerbs(false)} title="Verb Lab" className="h-[90dvh] sm:h-[min(84vh,780px)]">
        <Suspense fallback={<PageLoader />}>
          {/* The full Verb Lab opens in a new tab so the live board stays open. */}
          <QuickVerbLab newTab />
        </Suspense>
      </Sheet>
    </>
  );
}
