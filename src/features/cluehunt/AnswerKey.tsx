import { useEffect, useState } from 'react';
import type { HuntCard, HuntPack } from '@/lib/clueHunt/types';
import { cardsOf } from '@/lib/clueHunt/progress';
import { B } from './ui';
import { useFr } from './themes';
import { AppIcon } from '@/components/icons';

const OPTS = { codes: false, drafts: false, showText: true };

/** Correct answer of a card as shown to the teacher: mc = option text, tf = TRUE/FALSE, otherwise `answer`. */
function keyOf(c: HuntCard): { en: string; fr?: string } {
  if (c.kind === 'mc') return { en: (typeof c.correct === 'number' && c.options?.[c.correct]) || '?' };
  if (c.kind === 'tf') return c.correct === true ? { en: 'TRUE', fr: 'VRAI' } : { en: 'FALSE', fr: 'FAUX' };
  return { en: c.answer?.en ?? '?', fr: c.answer?.fr };
}

/** "Answer key" button + modal. Teacher screens only: nothing here is sent to the phones. */
export function AnswerKeyButton({ pack, className = 'ch-btn alt' }: { pack: HuntPack; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><AppIcon name="key" /> <B en="Answer key" fr="Corrigé" /></button>
      {open && <AnswerKey pack={pack} onClose={() => setOpen(false)} />}
    </>
  );
}

function AnswerKey({ pack, onClose }: { pack: HuntPack; onClose: () => void }) {
  const fr = useFr();
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Answer key" data-testid="answer-key" onClick={onClose}
      style={{ position: 'fixed', inset: 0, zIndex: 50, background: 'rgba(0,0,0,.72)', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div className="ch-panel" onClick={(e) => e.stopPropagation()} style={{ width: 'min(960px,100%)', maxHeight: '100%', overflow: 'auto', fontSize: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0 }}>
          <h2 className="ch-h" style={{ margin: 0, flex: 1 }}><AppIcon name="key" /> <B en="Answer key" fr="Corrigé" /> · {pack.title.en}</h2>
          <button type="button" className="ch-btn" onClick={onClose} autoFocus><B en="Close" fr="Fermer" /></button>
        </div>
        {pack.checkpoints.map((cp, i) => (
          <section key={cp.id} style={{ marginTop: 16 }}>
            <h3 style={{ margin: '0 0 6px', fontSize: 22 }}>Round {i + 1} — {cp.title.en}</h3>
            <ol style={{ margin: 0, paddingLeft: 26, display: 'grid', gap: 6 }}>
              {cardsOf(cp, OPTS).map((c) => {
                const a = keyOf(c);
                return (
                  <li key={c.id}>
                    {c.prompt.en}{fr && c.prompt.fr && <span style={{ opacity: 0.6 }}> · {c.prompt.fr}</span>}
                    <div style={{ fontWeight: 800 }}>→ {a.en}{fr && a.fr && a.fr !== a.en && <span style={{ fontWeight: 600, opacity: 0.6 }}> · {a.fr}</span>}</div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}
