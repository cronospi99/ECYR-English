import { useEffect } from 'react';
import { create } from 'zustand';
import { Star } from 'lucide-react';
import { useSettings } from '@/store/settings';
import { t, useGameLang } from '@/lib/gameLang';

export const MAX_FAVORITES = 4;
/** Shown until the user picks their own. */
export const DEFAULT_FAVORITES = ['/run', '/racers'];

/** Ids of every game that can be a favorite (set by LiveGames); stale saved ids are ignored. */
let known: Set<string> | null = null;
export function registerFavoriteIds(ids: string[]) {
  known = new Set(ids);
}

const useNotice = create<{ msg: [string, string] | null; show: (m: [string, string]) => void; clear: () => void }>((set) => ({
  msg: null,
  show: (msg) => set({ msg }),
  clear: () => set({ msg: null }),
}));

function clean(saved: string[] | null | undefined): string[] {
  const base = Array.isArray(saved) ? saved.filter((x) => typeof x === 'string') : DEFAULT_FAVORITES;
  const ok = known ? base.filter((x) => known!.has(x)) : base;
  return [...new Set(ok)].slice(0, MAX_FAVORITES);
}

export function useFavorites() {
  const saved = useSettings((s) => s.favoriteGames);
  const set = useSettings((s) => s.set);
  const ids = clean(saved);
  const toggle = (id: string) => {
    if (ids.includes(id)) return set({ favoriteGames: ids.filter((x) => x !== id) });
    if (ids.length >= MAX_FAVORITES) {
      useNotice.getState().show([
        `You can have up to ${MAX_FAVORITES} favorites. Remove one first to add another.`,
        `Puedes tener hasta ${MAX_FAVORITES} favoritos. Quita uno para añadir otro.`,
      ]);
      return;
    }
    set({ favoriteGames: [...ids, id] });
  };
  return { ids, toggle };
}

/** Star button; place it as a sibling of the game link (never inside it). */
export function FavoriteButton({ id, name, className = '' }: { id: string; name: string; className?: string }) {
  useGameLang();
  const { ids, toggle } = useFavorites();
  const on = ids.includes(id);
  const label = on
    ? t(`Remove ${name} from favorites`, `Quitar ${name} de favoritos`)
    : t(`Add ${name} to favorites`, `Añadir ${name} a favoritos`);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(id);
      }}
      className={`absolute z-10 grid h-11 w-11 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${className}`}
    >
      <Star size={22} strokeWidth={2} className={on ? 'fill-[#ffd23f] text-[#ffd23f]' : ''} />
    </button>
  );
}

/** Polite toast for the "max favorites" notice. */
export function FavoritesNotice() {
  useGameLang();
  const msg = useNotice((s) => s.msg);
  const clear = useNotice((s) => s.clear);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(clear, 4500);
    return () => clearTimeout(id);
  }, [msg, clear]);
  useEffect(() => clear, [clear]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4">
      {msg && (
        <p data-testid="fav-notice" className="pointer-events-auto max-w-md rounded-2xl bg-[#10204a] px-4 py-3 text-center text-[14px] font-semibold text-white shadow-float">
          {t(...msg)}
        </p>
      )}
    </div>
  );
}
