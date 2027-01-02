import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { AppIcon } from '@/components/icons';
import { EventsCardArt } from '@/features/events/menu/CardArt';
import { GameLangToggle } from '@/components/GameLangToggle';
import { prime } from '@/lib/soundtrack/prime';
import { t, useGameLang, type Tx } from '@/lib/gameLang';
import { MODULES } from '@/content/catalog';
import { FavoriteButton, FavoritesNotice, MAX_FAVORITES, registerFavoriteIds, useFavorites } from './favorites';

/** Stroked italic wordmark used by the 3D games (English Run, English Racers). */
const WORD = 'block leading-none font-black tracking-tight text-[#ffd23f] italic [-webkit-text-stroke:2px_#10204a] [paint-order:stroke_fill] [text-shadow:0_4px_0_#10204a]';
const TITLE = 'block text-[26px] leading-none font-black tracking-tight [text-shadow:0_3px_0_rgb(0_0_0/0.25)]';

/** Translated text that follows the games-language toggle (safe to build outside render). */
function Tt({ x }: { x: Tx }) { useGameLang(); return <>{t(...x)}</>; }

/** Cover art of a card, with the name of the game drawn in it. `src` is 960 px wide; `src2x` is the original size, for sharp screens. */
interface Poster { src: string; src2x: string; w2x: number; h: number; pos?: string }

function PosterImg({ p, name, sizes }: { p: Poster; name: string; sizes: string }) {
  return (
    <img
      src={p.src} srcSet={`${p.src} 960w, ${p.src2x} ${p.w2x}w`} sizes={sizes} width={960} height={p.h} alt={name}
      loading="lazy" decoding="async" draggable={false}
      className="block aspect-video h-auto w-full object-cover select-none" style={{ objectPosition: p.pos }}
    />
  );
}

/** The live multiplayer games (projector + phones) and the shared character cards: each with its own logo or cover. */
const LIVE: { to: string; name: string; poster?: Poster; art?: ReactNode; logo?: ReactNode; sub: Tx; from: string; to2: string }[] = [
  {
    to: '/classwars',
    name: 'Class Wars',
    logo: <img src="/classwars/logo.webp" alt="Class Wars" width={1112} height={358} className="block h-auto w-[220px] max-w-full drop-shadow-[0_6px_10px_rgb(0_10_60/0.4)] select-none" draggable={false} />,
    sub: ['Live arena · 3 modes', 'Arena en vivo · 3 modos'],
    from: '#1e3a8a',
    to2: '#16a34a',
  },
  {
    to: '/racers/class',
    name: 'English Racers Live',
    logo: <span className="flex flex-wrap items-center gap-2"><span className={`${WORD} text-[24px] whitespace-nowrap`}>ENGLISH RACERS</span><span className="rounded-md bg-[#ff3d6e] px-1.5 py-0.5 text-[12px] font-black tracking-wide not-italic shadow-[0_2px_0_#10204a]">LIVE</span></span>,
    sub: ['The whole class races from their phones', 'Toda la clase corre desde el celular'],
    from: '#ff3d6e',
    to2: '#3b1d7a',
  },
  {
    to: '/taxi/class',
    name: 'Taxi Rush Live',
    logo: <span className="flex flex-wrap items-center gap-2"><span className={`${WORD} text-[24px] whitespace-nowrap`}>TAXI RUSH</span><span className="rounded-md bg-[#ff3d6e] px-1.5 py-0.5 text-[12px] font-black tracking-wide not-italic shadow-[0_2px_0_#10204a]">LIVE</span></span>,
    sub: ['Everybody drives a taxi from their phone', 'Todos manejan un taxi desde el celular'],
    from: '#f2a900',
    to2: '#1a1b20',
  },
  {
    to: '/events',
    name: 'Bingo & Clue Hunt',
    art: <EventsCardArt />,
    logo: <span className="block text-[26px] leading-none font-black tracking-tight text-[#ffd23f] [-webkit-text-stroke:2px_#14100c] [paint-order:stroke_fill] [text-shadow:0_3px_0_#14100c]">Bingo &amp; Clue Hunt</span>,
    sub: ['Bingo by QR and clue hunts, 1930s cartoon style', 'Bingo por QR y búsquedas de pistas, estilo dibujo animado de los años 30'],
    from: '#8e2a1e',
    to2: '#c4412f',
  },
  {
    to: '/impostor',
    name: 'Impostor',
    logo: <span className="flex flex-wrap items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded border-[3px] border-[#0e1113] bg-[#f5c518] text-[20px] font-black text-[#0e1113] shadow-[inset_0_-3px_0_rgb(0_0_0/0.18)]">?</span><span className="text-[24px] leading-none font-black tracking-wide text-[#f5c518] uppercase">Impostor</span></span>,
    sub: ['English missions… and an impostor', 'Misiones en inglés… y un impostor'],
    from: '#1b2023',
    to2: '#3b4349',
  },
  {
    to: '/games/cards',
    name: 'Teacher cards',
    art: <span className="text-[38px] text-[#fff2a8]"><AppIcon name="cards" size={38} /></span>,
    logo: <span className={`${TITLE} text-[#fff2a8]`}><Tt x={['Teacher cards', 'Cartas de profes']} /></span>,
    sub: ['25 characters, bronze to diamond', '25 personajes, de bronce a diamante'],
    from: '#5b3a12',
    to2: '#c99d00',
  },
  {
    to: '/doodle',
    name: 'Pass the Doodle',
    poster: { src: '/covers/pass-the-doodle.webp', src2x: '/covers/pass-the-doodle-2x.webp', w2x: 1672, h: 540 },
    sub: ['Write, draw, describe… and laugh', 'Escribe, dibuja, describe… y ríe'],
    from: '#0b2a3f',
    to2: '#2b7894',
  },
  {
    to: '/youdraw',
    name: 'You Draw',
    // 16:10 art in a 16:9 frame: only the bottom edge (the audience) is trimmed, never the title.
    poster: { src: '/covers/you-draw.webp', src2x: '/covers/you-draw-2x.webp', w2x: 1586, h: 600, pos: 'top' },
    sub: ['One draws, everyone guesses', 'Uno dibuja, todos adivinan'],
    from: '#0f4158',
    to2: '#a5331a',
  },
];

/** Everything that can sit in the favorites bar. */
interface Fav { id: string; to: string; name: string; kicker?: Tx; logo?: ReactNode; sub: Tx; bg: string; cover?: string; poster?: Poster; art?: ReactNode }

const BIG_WORD = `${WORD} text-[30px] xl:text-[28px] 2xl:text-[32px]`;
const SOLO3D: Fav[] = [
  {
    id: '/run', to: '/run', name: 'English Run',
    kicker: ['New · 3D', 'Nuevo · 3D'],
    logo: <span className={BIG_WORD}>ENGLISH RUN</span>,
    sub: ['Run, dodge and pick the right answer · A1–C2', 'Corre, esquiva y elige la respuesta correcta · A1–C2'],
    bg: 'linear-gradient(120deg,#2f7df0 0%,#58b3ff 45%,#ffb347 100%)',
  },
  {
    id: '/racers', to: '/racers', name: 'English Racers',
    kicker: ['New · 3D · prototype', 'Nuevo · 3D · prototipo'],
    logo: <span className={BIG_WORD}>ENGLISH RACERS</span>,
    sub: ['3D karts · 11 tracks · solo or with your class', 'Karts en 3D · 11 pistas · solo o con tu clase'],
    bg: 'linear-gradient(120deg,#ff3d6e 0%,#ff8a3d 45%,#ffd23f 100%)',
  },
  {
    id: '/games/conditionals', to: '/games/conditionals', name: 'Consequence Engine',
    poster: { src: '/covers/consequence-engine.webp', src2x: '/covers/consequence-engine-2x.webp', w2x: 1344, h: 540 },
    sub: ['3D logic puzzles · conditionals, deduction, sequence, comparatives and reported speech · A2–C1', 'Acertijos de lógica en 3D · condicionales, deducción, secuencia, comparativos y estilo indirecto · A2–C1'],
    bg: 'linear-gradient(135deg,#0c2f33 0%,#7a4a24 100%)',
  },
];
const FAVS: Fav[] = [
  ...SOLO3D,
  ...LIVE.map((g): Fav => ({ id: g.to, to: g.to, name: g.name, logo: g.logo, sub: g.sub, art: g.art, poster: g.poster, bg: `linear-gradient(135deg, ${g.from}, ${g.to2})` })),
  ...MODULES.map((g): Fav => ({
    id: g.slug, to: `/play/${g.slug}`, name: g.title, cover: g.cover,
    logo: <span className={`${WORD} text-[26px]`}>{g.title}</span>,
    sub: [g.subtitle, g.subtitle],
    bg: `linear-gradient(135deg, ${g.accent}, color-mix(in srgb, ${g.accent} 45%, #1c1c1e))`,
  })),
];
registerFavoriteIds(FAVS.map((f) => f.id));

function FavoritesBar() {
  useGameLang();
  const { ids } = useFavorites();
  const items = ids.map((id) => FAVS.find((f) => f.id === id)).filter((f): f is Fav => !!f);
  return (
    <div className="mb-6" data-testid="favorites">
      <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
        <h2 className="text-title-2">{t('Favorites', 'Favoritos')}</h2>
        <span className="text-label-2 text-[13px] font-semibold" data-testid="fav-count">{items.length}/{MAX_FAVORITES}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-label-2 rounded-card border-2 border-dashed border-[color:var(--separator,rgb(128_128_128/0.35))] p-5 text-[15px] font-semibold">
          {t('No favorites yet. Tap the star on any game below to pin up to 4 here.', 'Aún no tienes favoritos. Toca la estrella de cualquier juego de abajo para fijar hasta 4 aquí.')}
        </p>
      ) : (
        <ul className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2">
          {items.map((f) => (
            <li key={f.id} data-testid="fav-card" className="relative min-w-0 shrink-0 basis-[86%] snap-start sm:basis-[calc(50%-8px)] xl:basis-[calc(25%-12px)]">
              {f.poster ? (
              <Link to={f.to} className="group relative flex h-full min-h-[168px] flex-col overflow-hidden rounded-card text-white shadow-card transition-transform active:scale-[0.99]" style={{ background: f.bg }}>
                <PosterImg p={f.poster} name={f.name} sizes="(min-width:1280px) 330px, (min-width:640px) 50vw, 86vw" />
                <span className="flex flex-1 items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0 text-[14px] leading-snug font-semibold text-white">{t(...f.sub)}</span>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#2fd27a] text-[#062a15] shadow-[0_5px_0_#16924d]"><ChevronRight size={28} /></span>
                </span>
              </Link>
              ) : (
              <Link to={f.to} className="group relative flex h-full min-h-[168px] flex-col justify-between gap-3 overflow-hidden rounded-card p-5 pr-16 text-white shadow-card transition-transform active:scale-[0.99]" style={{ background: f.bg }}>
                {f.cover && <img loading="lazy" decoding="async" src={f.cover} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-30" draggable={false} />}
                <span aria-hidden className="absolute -right-8 -bottom-16 h-52 w-52 rounded-full bg-white/15 transition-transform group-hover:scale-110" />
                <span className="relative block min-w-0">
                  {f.kicker && <span className="mb-1 block text-[12px] font-extrabold tracking-wide text-white/90 uppercase">{t(...f.kicker)}</span>}
                  {f.art && <span className="mb-2 grid h-14 w-14 place-items-center rounded-[16px] bg-white/12">{f.art}</span>}
                  {f.logo}
                  <span className="mt-2 block text-[14px] leading-snug font-semibold text-white">{t(...f.sub)}</span>
                </span>
                <span className="relative grid h-12 w-12 shrink-0 place-items-center self-end rounded-full bg-[#2fd27a] text-[#062a15] shadow-[0_5px_0_#16924d]"><ChevronRight size={28} /></span>
              </Link>
              )}
              <FavoriteButton id={f.id} name={f.name} className="top-2 right-2" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkCard({ f, children, className, style }: { f: { to: string; id: string; name: string }; children: ReactNode; className: string; style?: React.CSSProperties }) {
  return (
    <div className="relative">
      <Link to={f.to} className={className} style={style}>{children}</Link>
      <FavoriteButton id={f.id} name={f.name} className="top-2 right-2" />
    </div>
  );
}

export function LiveGames() {
  useGameLang();
  const { ids } = useFavorites();
  const soloOff = SOLO3D.filter((f) => !ids.includes(f.id));
  return (
    <section className="mb-8" onClick={(e) => { const a = (e.target as Element).closest('a[href]'); if (a) prime(a.getAttribute('href')!); }}>
      <FavoritesNotice />
      <div className="mb-3 flex items-center justify-end gap-2 px-1 text-[13px] font-semibold text-label-2">{t('Games language', 'Idioma de los juegos')} <GameLangToggle dark={false} /></div>
      <FavoritesBar />
      {soloOff.length > 0 && (
        <>
          <h2 className="text-title-2 mb-3 px-1">{t('3D games', 'Juegos 3D')}</h2>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {soloOff.map((f) => f.poster ? (
              <LinkCard key={f.id} f={f} className="block h-full overflow-hidden rounded-card text-white shadow-card transition-transform active:scale-[0.99]" style={{ background: f.bg }}>
                <PosterImg p={f.poster} name={f.name} sizes="(min-width:1280px) 430px, (min-width:640px) 50vw, 100vw" />
                <span className="block px-5 py-3.5 text-[14px] leading-snug font-semibold text-white">{t(...f.sub)}</span>
              </LinkCard>
            ) : (
              <LinkCard key={f.id} f={f} className="group relative flex min-h-[112px] items-center gap-4 overflow-hidden rounded-card p-5 pr-16 text-white shadow-card transition-transform active:scale-[0.99]" style={{ background: f.bg }}>
                <span className="relative min-w-0 flex-1">
                  {f.logo}
                  <span className="mt-1.5 block text-[14px] leading-snug font-semibold text-white/90">{t(...f.sub)}</span>
                </span>
                <ChevronRight className="relative shrink-0 text-white/60" />
              </LinkCard>
            ))}
          </div>
        </>
      )}
      <h2 className="text-title-2 mb-3 px-1">{t('Live with your class', 'En vivo con tu clase')}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {LIVE.map((g) => g.poster ? (
          <LinkCard
            key={g.to}
            f={{ to: g.to, id: g.to, name: g.name }}
            className="block h-full overflow-hidden rounded-card text-white shadow-card transition-transform active:scale-[0.99]"
            style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to2})` }}
          >
            <PosterImg p={g.poster} name={g.name} sizes="(min-width:1280px) 430px, (min-width:640px) 50vw, 100vw" />
            <span className="block px-5 py-3.5 text-[14px] leading-snug font-semibold text-white">{t(...g.sub)}</span>
          </LinkCard>
        ) : (
          <LinkCard
            key={g.to}
            f={{ to: g.to, id: g.to, name: g.name }}
            className="group relative flex min-h-[112px] items-center gap-4 overflow-hidden rounded-card p-5 pr-16 text-white shadow-card transition-transform active:scale-[0.99]"
            style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to2})` }}
          >
            {g.art && <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] bg-white/12 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.15)]">{g.art}</span>}
            <span className="relative min-w-0 flex-1">
              {g.logo}
              <span className="mt-1.5 block text-[14px] leading-snug font-semibold text-white/80">{t(...g.sub)}</span>
            </span>
          </LinkCard>
        ))}
      </div>
    </section>
  );
}
