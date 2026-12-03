import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { ES } from './describe';

/** Panel de vocabulario con la traducción al español de cada palabra de la ronda. */
export function Glossary({ words, allWords, title, dict }: { words: string[]; allWords?: string[]; title?: string; dict?: Record<string, string> }) {
  const D = dict ?? ES;
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const shown = (all && allWords ? allWords : words).filter((w) => D[w]);
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-black/10" data-testid="glossary">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex items-center gap-2 text-[14px] font-black text-[#10204a]">
        <BookOpen size={16} /> {title ?? t('Words in this round', 'Palabras de esta ronda')} ({shown.length})
      </button>
      {open && (
        <>
          {allWords && (
            <label className="mt-2 flex items-center gap-2 text-[12px] font-bold opacity-70">
              <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> {t('Show all words at this level', 'Mostrar todas las palabras de este nivel')}
            </label>
          )}
          <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-[14px] sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((w) => (
              <div key={w} className="flex justify-between gap-2 border-b border-black/5 py-0.5"><dt className="font-black text-[#10204a]">{w}</dt><dd className="text-right opacity-80">{D[w]}</dd></div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
