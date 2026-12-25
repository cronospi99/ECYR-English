import { SEASONS, seasonItems, type Season, type WearItem } from './wearData';

/**
 * Palabras de Wear Them! (las mismas tarjetas de Foundations · Clothes). Los accesorios sin tarjeta fotográfica (reloj,
 * collar, corbata…) usan la prenda 3D del juego en imagen fija (scripts/rocketbox/make-word-icons.mjs).
 */
export function WearWords({ season }: { season: Season | 'all' }) {
  const list: WearItem[] = season === 'all' ? [...new Map(SEASONS.flatMap(seasonItems).map((it) => [it.key, it])).values()] : seasonItems(season);
  return (
    <ul className="fs-words">
      {list.map((it) => (
        <li key={it.key}>
          <img src={it.clothingId ? `/visuals/clothing/${it.clothingId}.webp` : `/visuals/wear/${it.key}.webp`} alt="" loading="lazy" decoding="async" draggable={false} />
          <b>{it.en}</b>
          {it.uk && <small>UK: {it.uk}</small>}
          <small>{it.es}</small>
        </li>
      ))}
    </ul>
  );
}
