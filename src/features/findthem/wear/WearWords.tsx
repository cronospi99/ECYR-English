import { useEffect, useMemo, useState } from 'react';
import { AppIcon } from '@/components/icons';
import { t } from '@/lib/gameLang';
import { acquire, canRender3D, peekGarment, release, requestGarment } from '../gfx/engine';
import { SEASONS, SEASON_META, iconTraits, seasonItems, type Season, type WearItem } from './wearData';

/** Accesorios sin tarjeta fotográfica (reloj, collar, corbata…): su modelo 3D, como en las tarjetas del juego. */
function ItemRender({ it }: { it: WearItem }) {
  const tr = useMemo(() => iconTraits(it, it.colors[0] ?? null, it.fem ? 'woman' : 'man'), [it]);
  const [url, setUrl] = useState(() => peekGarment(tr, it.layer, 256));
  useEffect(() => {
    if (url || !canRender3D()) return;
    let live = true;
    acquire();
    requestGarment(tr, it.layer, 256).then((u) => live && setUrl(u)).catch(() => {});
    return () => { live = false; release(); };
  }, [tr, it.layer, url]);
  return (
    <span className="grid aspect-square w-full place-items-center rounded-[12px] bg-white text-[#2f7df0]">
      {url ? <img src={url} alt="" draggable={false} className="h-[86%] w-[86%] object-contain" /> : <AppIcon name="shoe" size={30} />}
    </span>
  );
}

/** Palabras del modo (las mismas tarjetas de Foundations · Clothes). */
export function WearWords({ season }: { season: Season | 'all' }) {
  const list: WearItem[] = season === 'all' ? [...new Map(SEASONS.flatMap(seasonItems).map((it) => [it.key, it])).values()] : seasonItems(season);
  return (
    <section className="rounded-card bg-white p-4 shadow-card" data-testid="wt-words">
      <h2 className="text-title-3 mb-3 flex items-center gap-2 text-[#10204a]">
        <AppIcon name={season === 'all' ? 'globe' : SEASON_META[season].icon} className="text-[#2f7df0]" />
        {t('Words you will hear', 'Palabras que vas a oír')}
      </h2>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {list.map((it) => (
          <li key={it.key} className="flex flex-col items-center rounded-2xl bg-black/4 p-2 text-center">
            {it.clothingId
              ? <img src={`/visuals/clothing/${it.clothingId}.webp`} alt="" loading="lazy" decoding="async" className="aspect-square w-full rounded-[12px] bg-white object-contain" />
              : <ItemRender it={it} />}
            <span className="mt-1 text-[14px] font-black leading-tight text-[#10204a]">{it.en}</span>
            {it.uk && <span className="text-[11px] font-bold text-[#10204a]/55">UK: {it.uk}</span>}
            <span className="text-[12px] text-[#10204a]/70">{it.es}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
