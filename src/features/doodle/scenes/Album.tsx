/* The end: every story as a page of connected frames, to walk through at your own pace. */
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import type { DoodleClient } from '../game';
import { useViewport, useWide } from '@/components/doodlelab/hooks';
import { sfx } from '../fx/sfx';
import { KIND, KindIcon } from '../ui/steps';
import { Mascot } from '@/components/doodlelab/Mascot';

export function Album({ client }: { client: DoodleClient }) {
  const wide = useWide(), { w } = useViewport();
  const [view, setView] = useState(0);
  // a phone that reloaded near the end may only have some of the stories
  const ids = [...new Set(client.album.map((a) => a.c))].sort((a, b) => a - b);
  const at = Math.min(view, ids.length - 1), c = ids[at];
  const items = client.album.filter((a) => a.c === c).sort((a, b) => a.i - b.i);
  const heads = ids.map((id) => client.album.find((a) => a.c === id)!), owners = heads.map((a) => a.owner), rounds = new Set(heads.map((a) => a.r ?? 0)).size > 1;
  const face = (name: string) => client.players.find((p) => p.name === name || name.startsWith(`${p.name} + `))?.av;
  const go = (i: number) => { setView(i); sfx.page(); };
  const n = items.length, cols = wide ? (n <= 2 ? n : n === 4 ? 2 : n <= 6 ? 3 : n <= 8 ? 4 : 5) : w >= 700 ? 2 : 1;
  // with a single row, the drawing gets the room
  const grid = wide && n === 3 ? 'minmax(0,.85fr) minmax(0,1.500fr) minmax(0,.85fr)' : wide && n === 2 ? 'minmax(0,1fr) minmax(0,1.350fr)' : `repeat(${cols},minmax(0,1fr))`;
  return (
    <div className="dd-page flex flex-col gap-3 min-[900px]:!px-[2.200vw]" data-testid="dd-album">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Mascot pose="party" size={wide ? 96 : 66} className="mt-3 -mb-2 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="dd-h m-0 text-[clamp(28px,3.100vw,60px)]">{t('Mission complete!', '¡Misión cumplida!')}</h1>
          <div className="text-[clamp(17px,1.350vw,26px)] font-semibold text-[#ffc18f]">{t('The album', 'El álbum')} · {t(`${owners[at]}'s story`, `La historia de ${owners[at]}`)}{rounds && ` · ${t('Round', 'Ronda')} ${(heads[at]?.r ?? 0) + 1}`}</div>
        </div>
        <nav className="flex max-w-full items-center gap-2 max-[899px]:w-full" aria-label={t('Stories', 'Historias')}>
          <button type="button" disabled={at <= 0} onClick={() => go(at - 1)} className="dd-round" aria-label={t('Previous story', 'Historia anterior')}><ChevronLeft /></button>
          <div className="dd-tabs flex min-w-0 flex-1 gap-1.5 overflow-x-auto p-1">
            {owners.map((o, i) => (
              <button key={ids[i]} type="button" aria-pressed={i === at} onClick={() => go(i)} className={cn('flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 py-1 pr-4 pl-1.5 text-[clamp(16px,1.150vw,22px)] font-bold transition-colors', i === at ? 'bg-[#f4e9d3] text-[#0b2a3f]' : 'bg-[#061c2c]/50 text-[#f4e9d3]')}><PetFace av={face(o) ?? 0} size={36} />{o}{rounds && <span className="dd-num rounded-full bg-[#ee6c2b] px-2 text-[.82em] text-[#1c0d04]" aria-label={`${t('Round', 'Ronda')} ${(heads[i]!.r ?? 0) + 1}`}>{(heads[i]!.r ?? 0) + 1}</span>}</button>
            ))}
          </div>
          <button type="button" disabled={at >= ids.length - 1} onClick={() => go(at + 1)} className="dd-round" aria-label={t('Next story', 'Historia siguiente')}><ChevronRight /></button>
        </nav>
      </header>
      <ol key={c} className="m-0 grid min-h-0 flex-1 list-none gap-[clamp(18px,1.700vw,32px)] p-0" style={{ gridTemplateColumns: grid, gridAutoRows: wide ? 'minmax(232px,1fr)' : 'auto', alignContent: wide ? undefined : 'start' }}>
        {items.map((it, i) => {
          const edge = i === 0 || i === n - 1;
          return (
            <li key={it.i} className="dd-rise relative min-h-0" style={{ ['--i' as string]: i }}>
              <div className="dd-panel flex h-full flex-col overflow-hidden !rounded-[24px] p-2.5" style={edge ? { outline: '4px solid #ee6c2b', outlineOffset: -1 } : undefined}>
                <div className="mb-2 flex items-center gap-2 px-1 text-[clamp(16px,1.250vw,24px)] leading-none font-bold">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: KIND[it.kind].color }}><KindIcon kind={it.kind} size={20} /></span>
                  <PetFace av={it.byAv} size={36} /><span className="truncate py-1">{it.by}</span><span className="shrink-0 font-medium text-[#29465a]">{t(...KIND[it.kind].verb)}</span>
                </div>
                <div className={cn('relative min-h-0 flex-1 overflow-hidden rounded-[16px] bg-white', !wide && w >= 700 && 'min-h-[170px]', it.kind === 'draw' && !wide && 'aspect-[4/3]')} style={{ containerType: wide ? 'size' : 'inline-size' }}>
                  {it.kind === 'draw'
                    ? it.v ? <img src={it.v} alt={t(`Drawing by ${it.by}`, `Dibujo de ${it.by}`)} className="absolute inset-0 h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-[20px] font-bold text-[#36525f]">{t('(no drawing)', '(sin dibujo)')}</div>
                    : <div className="grid h-full place-items-center bg-[#fffbf2] p-[5%] text-center"><span className="dd-h [overflow-wrap:anywhere]" style={{ lineHeight: 1.12, fontSize: wide ? `clamp(18px,${(it.v ?? '').length > 70 ? 7 : 8.6}cqw,14cqh)` : w >= 700 ? 30 : 23 }}>{it.v ?? t('(no answer)', '(sin respuesta)')}</span></div>}
                </div>
              </div>
              {i < n - 1 && <span aria-hidden className={cn('absolute z-10 grid h-9 w-9 place-items-center rounded-full bg-[#d9a441] text-[#0b2a3f] shadow-[0_0_0_4px_#0b2a3f]', cols > 1 && (i + 1) % cols ? 'top-1/2 -right-[calc(clamp(18px,1.700vw,32px)/2+18px)] -translate-y-1/2' : '-bottom-[calc(clamp(18px,1.700vw,32px)/2+18px)] left-1/2 -translate-x-1/2 rotate-90')}><ChevronRight size={22} strokeWidth={3} /></span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
