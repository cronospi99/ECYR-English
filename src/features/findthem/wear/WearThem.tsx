import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Star, Type, Volume2, X } from 'lucide-react';
import { FullscreenButton, glass } from '@/components/game/GameStage';
import { GameLangToggle } from '@/components/GameLangToggle';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import { acquire, canRender3D, peekGarment, peekHero, release, requestGarment, requestHero } from '../gfx/engine';
import type { Traits } from '../traits';
import { Backdrop } from './Backdrop';
import { RealHero, focusFor } from './real/RealHero';
import {
  COLOR_ES, ITEMS, SEASON_META, SEASONS, choicesFor, iconTraits, label, makeOutfit, sentence,
  type Choice, type Outfit, type Season,
} from './wearData';

// Gancho de QA (como window.__ft3d): las pruebas de navegador arman conjuntos y sacan fotos de los personajes.
if (typeof window !== 'undefined') (window as unknown as { __wear: unknown }).__wear = { makeOutfit, choicesFor, iconTraits, SEASONS, ITEMS };

const say = (s: string) => { try { speak(s, { rate: 0.88 }); } catch { /* sin voz */ } };
const MAX_TRIES = 3;
const SEASON_ES_ART: Record<Season, string> = { winter: 'el invierno', spring: 'la primavera', summer: 'el verano', autumn: 'el otoño' };
const POINTS = [100, 60, 30];

/** Alto en px del personaje (render a la medida de la pantalla, con DPR; móvil más bajo). */
function heroPx(): number {
  if (typeof window === 'undefined') return 900;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const css = Math.min(window.innerHeight * 0.8, 980);
  const mobile = Math.min(window.innerWidth, window.innerHeight) < 600;
  return Math.round(Math.min(mobile ? 900 : 1400, Math.max(600, css * dpr)) / 50) * 50;
}

/** Personaje grande: mantiene la imagen anterior hasta que la nueva está lista y la funde encima. */
function Hero({ traits, h, label: alt }: { traits: Traits; h: number; label: string }) {
  const [shown, setShown] = useState<{ a?: string; b?: string; top: 'a' | 'b' }>(() => ({ a: peekHero(traits, h), top: 'a' }));
  useEffect(() => {
    let live = true;
    const hit = peekHero(traits, h);
    const put = (u: string) => setShown((s) => {
      const cur = s.top === 'a' ? s.a : s.b;
      if (cur === u) return s;
      return s.top === 'a' ? { a: s.a, b: u, top: 'b' } : { a: u, b: s.b, top: 'a' };
    });
    if (hit) put(hit);
    else requestHero(traits, h).then((u) => live && put(u)).catch(() => {});
    return () => { live = false; };
  }, [traits, h]);
  const img = (u: string | undefined, on: boolean) => u && (
    <img src={u} alt="" draggable={false} className="absolute inset-0 h-full w-full object-contain object-bottom transition-opacity duration-300 motion-reduce:transition-none" style={{ opacity: on ? 1 : 0 }} />
  );
  const ready = !!(shown.top === 'a' ? shown.a : shown.b);
  return (
    <div className="relative h-full w-full" role="img" aria-label={alt} data-wt-hero={ready ? 'ready' : 'pending'}>
      {img(shown.a, shown.top === 'a')}
      {img(shown.b, shown.top === 'b')}
      {!ready && <div className="absolute inset-x-[30%] bottom-[2%] top-[14%] animate-pulse rounded-[40%_40%_12%_12%] bg-white/30 motion-reduce:animate-none" />}
    </div>
  );
}

/** Icono de prenda renderizado (maniquí invisible) para una tarjeta. */
function GarmentIcon({ c, who }: { c: Choice; who: Outfit['who'] }) {
  const tr = useMemo(() => iconTraits(c.item, c.color, who), [c, who]);
  const [url, setUrl] = useState(() => peekGarment(tr, c.item.layer, 256));
  useEffect(() => {
    let live = true;
    const hit = peekGarment(tr, c.item.layer, 256);
    if (hit) setUrl(hit);
    else { setUrl(undefined); requestGarment(tr, c.item.layer, 256).then((u) => live && setUrl(u)).catch(() => {}); }
    return () => { live = false; };
  }, [tr, c.item.layer]);
  return url
    ? <img src={url} alt="" draggable={false} className="h-full w-full object-contain drop-shadow-[0_6px_8px_rgba(16,32,74,.22)]" />
    : <div className="h-[70%] w-[70%] animate-pulse rounded-2xl bg-[#10204a]/8 motion-reduce:animate-none" />;
}

interface Props { season: Season | 'all'; onExit: () => void; /** Personaje Rocketbox con ropa 3D (prueba). */ real3d?: boolean }

export default function WearThem({ season, onExit, real3d = false }: Props) {
  const can = useMemo(() => canRender3D(), []);
  const [seed, setSeed] = useState(() => (Math.random() * 1e9) | 0);
  const outfits = useMemo<Outfit[]>(() => {
    const flip = seed & 1;
    if (season === 'all') return SEASONS.map((s, i) => makeOutfit(s, (i + flip) % 2 ? 'woman' : 'man', seed + i * 131));
    return [makeOutfit(season, flip ? 'woman' : 'man', seed), makeOutfit(season, flip ? 'man' : 'woman', seed + 977)];
  }, [season, seed]);
  const total = outfits.reduce((n, o) => n + o.steps.length, 0);
  const [oi, setOi] = useState(0);
  const [si, setSi] = useState(0);
  const [tries, setTries] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState<string | null>(null);
  const [stats, setStats] = useState({ score: 0, streak: 0, best: 0, first: 0 });
  const [phase, setPhase] = useState<'play' | 'dressed' | 'end'>('play');
  const [words, setWords] = useState(false);
  const [shake, setShake] = useState<string | null>(null);
  const h = useMemo(heroPx, []);
  const outfit = outfits[oi] as Outfit;
  const step = outfit.steps[si];
  const wearing: Traits = solved || phase !== 'play' ? (step ? step.after : outfit.steps[outfit.steps.length - 1]?.after ?? outfit.start) : step?.before ?? outfit.start;
  const prompt = step ? sentence(outfit.who, step.item, step.color) : '';
  const choices = useMemo(() => (step ? choicesFor(step, outfit.season, outfit.who, seed + oi * 101 + si * 7) : []), [step, outfit, seed, oi, si]);
  const done = outfits.slice(0, oi).reduce((n, o) => n + o.steps.length, 0) + si;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // personaje 3D realista (Rocketbox + prendas 3D); si no se puede, queda la imagen de siempre
  const [real, setReal] = useState<boolean | null>(null);
  const [oops, setOops] = useState(0);
  const focus = solved && step && phase === 'play' ? focusFor(step.item.key, step.item.slot) : 'full';

  useEffect(() => { acquire(); return () => { release(); if (timer.current) clearTimeout(timer.current); }; }, []);
  // precarga: el personaje ya vestido con la prenda de este paso, los iconos y el siguiente paso
  useEffect(() => {
    if (!can || !step) return;
    if (!real3d || real !== true) requestHero(step.after, h).catch(() => {});
    for (const c of choices) requestGarment(iconTraits(c.item, c.color, outfit.who), c.item.layer, 256).catch(() => {});
    const nx = outfit.steps[si + 1] ?? outfits[oi + 1]?.steps[0];
    if (nx && (!real3d || real !== true)) requestHero(nx.before, h).catch(() => {});
  }, [can, step, choices, h, outfit, outfits, oi, si, real, real3d]);
  useEffect(() => { if (phase === 'play' && prompt) say(prompt); }, [prompt, phase]);

  const next = useCallback(() => {
    setSolved(null); setWrong([]); setTries(0);
    if (si + 1 < outfit.steps.length) setSi(si + 1);
    else setPhase('dressed');
  }, [si, outfit.steps.length]);

  const pick = (c: Choice) => {
    if (solved || phase !== 'play' || wrong.includes(c.id)) return;
    if (c.correct) {
      const pts = POINTS[tries] ?? 10;
      setStats((s) => { const streak = s.streak + 1; return { score: s.score + pts + (streak > 1 ? 10 * Math.min(streak, 5) : 0), streak, best: Math.max(s.best, streak), first: s.first + (tries === 0 ? 1 : 0) }; });
      setSolved(c.id);
      timer.current = setTimeout(next, 1500);
      return;
    }
    const n = tries + 1;
    setTries(n);
    setWrong((w) => [...w, c.id]);
    setShake(c.id);
    setOops((x) => x + 1);
    setTimeout(() => setShake(null), 450);
    setStats((s) => ({ ...s, streak: 0 }));
    if (n >= MAX_TRIES) {
      const ok = choices.find((x) => x.correct);
      if (ok) { setSolved(ok.id); timer.current = setTimeout(next, 2200); }
    }
  };

  const nextOutfit = () => {
    if (oi + 1 < outfits.length) { setOi(oi + 1); setSi(0); setPhase('play'); }
    else setPhase('end');
  };
  const again = () => { setSeed((Math.random() * 1e9) | 0); setOi(0); setSi(0); setTries(0); setWrong([]); setSolved(null); setStats({ score: 0, streak: 0, best: 0, first: 0 }); setPhase('play'); };

  const meta = SEASON_META[outfit.season];
  const pron = outfit.who === 'woman' ? 'She' : 'He';
  const bar = (
    <div className="relative z-10 flex items-center gap-2 px-[max(10px,env(safe-area-inset-left))] pb-2 pt-[calc(8px+env(safe-area-inset-top))]">
      <button type="button" data-testid="wt-quit" aria-label={t('Quit', 'Salir')} title={t('Quit', 'Salir')} onClick={onExit} className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full', glass)}><X size={20} /></button>
      <div className={cn('flex h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl px-3 text-[15px] font-black', glass)}>
        <AppIcon name={meta.icon} className="shrink-0 text-[#ffd23f]" />
        <span className="truncate">Wear Them! · {t(meta.en, meta.es)}</span>
        <span className="ml-auto hidden shrink-0 text-[13px] font-bold text-white/75 sm:inline">{Math.min(done + (solved ? 1 : 0), total)}/{total}</span>
      </div>
      <div className={cn('flex h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3 text-[15px] font-black', glass)} data-testid="wt-score"><Star size={16} className="text-[#ffd23f]" />{stats.score}{stats.streak > 1 && <span className="ml-1 flex items-center text-[#ffb13f]"><Flame size={15} />{stats.streak}</span>}</div>
      <GameLangToggle />
      <FullscreenButton />
    </div>
  );

  if (!can) {
    return (
      <div className="relative flex h-full flex-col">
        <Backdrop season={season === 'all' ? 'winter' : season} />
        {bar}
        <div className="relative z-10 grid flex-1 place-items-center p-6">
          <div className={cn('max-w-[520px] rounded-[26px] p-6 text-center', glass)}>
            <p className="text-[18px] font-black">{t('This mode needs 3D graphics (WebGL).', 'Este modo necesita gráficos 3D (WebGL).')}</p>
            <p className="mt-2 text-[14px] text-white/75">{t('Try another browser or device.', 'Prueba con otro navegador o dispositivo.')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden" data-testid="wt-game">
      <Backdrop season={outfit.season} />
      {bar}
      {phase === 'end' ? (
        <div className="relative z-10 grid flex-1 place-items-center p-4">
          <div className={cn('w-full max-w-[560px] space-y-4 rounded-[28px] p-7 text-center', glass)} data-testid="wt-end">
            <div className="text-[#ffd23f]"><AppIcon name="trophy" size={52} /></div>
            <h2 className="text-[28px] font-black">{t('Everyone is dressed!', '¡Todos están vestidos!')}</h2>
            <p className="text-[18px] font-bold">{stats.score} {t('points', 'puntos')} · {stats.first}/{total} {t('first try', 'al primer intento')} · {t('best streak', 'mejor racha')} {stats.best}</p>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={again} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[16px] font-black text-[#10204a] shadow-[0_4px_0_#c79a00]">{t('Play again', 'Jugar otra vez')}</button>
              <button type="button" onClick={onExit} className="h-12 rounded-2xl bg-white/15 px-6 text-[16px] font-black text-white ring-1 ring-white/20">{t('Menu', 'Menú')}</button>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 px-[max(10px,env(safe-area-inset-left))] pb-[calc(10px+env(safe-area-inset-bottom))] md:flex-row md:items-stretch md:gap-6 md:px-8">
          {/* personaje */}
          <div className="relative min-h-[34vh] flex-1 md:min-h-0 md:max-w-[48%]">
            {can && real3d && real !== false
              ? <RealHero who={outfit.who} traits={wearing} focus={focus} seed={seed} cheer={solved && phase === 'play' ? `${oi}:${si}` : null} oops={oops}
                  label={`${pron} · ${t(meta.en, meta.es)}`} onState={setReal}
                  fallback={<Hero traits={wearing} h={h} label={`${pron} · ${t(meta.en, meta.es)}`} />} />
              : <Hero traits={wearing} h={h} label={`${pron} · ${t(meta.en, meta.es)}`} />}
          </div>
          {/* frase y tarjetas */}
          <div className="flex min-h-0 flex-col gap-3 md:w-[52%] md:max-w-[680px] md:justify-center">
            {phase === 'dressed' ? (
              <div className="rounded-[26px] bg-white/92 p-5 text-[#10204a] shadow-[0_12px_40px_rgb(16_32_74/0.25)] backdrop-blur" data-testid="wt-dressed">
                <p className="text-[13px] font-black uppercase tracking-wide text-[#2f7df0]">{t('Ready!', '¡Listo!')}</p>
                <h2 className="mt-1 text-[24px] font-black leading-tight">{t(`${pron} is ready for ${meta.en.toLowerCase()}.`, `${outfit.who === 'woman' ? 'Lista' : 'Listo'} para ${SEASON_ES_ART[outfit.season]}.`)}</h2>
                <ul className="mt-3 space-y-1.5 text-[16px] font-bold">
                  {outfit.steps.map((s, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <button type="button" aria-label={t('Listen', 'Escuchar')} onClick={() => say(sentence(outfit.who, s.item, s.color))} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2f7df0]/10 text-[#2f7df0]"><Volume2 size={16} /></button>
                      <span>{sentence(outfit.who, s.item, s.color)}</span>
                    </li>
                  ))}
                </ul>
                <button type="button" data-testid="wt-next" onClick={nextOutfit} className="mt-4 h-12 w-full rounded-2xl bg-[#ffd23f] text-[17px] font-black text-[#10204a] shadow-[0_4px_0_#c79a00]">
                  {oi + 1 < outfits.length ? t('Next person', 'Siguiente persona') : t('See my score', 'Ver mi puntaje')}
                </button>
              </div>
            ) : step && (
              <>
                <div className="flex items-center gap-3 rounded-[22px] bg-white/92 p-3 pl-4 text-[#10204a] shadow-[0_12px_40px_rgb(16_32_74/0.25)] backdrop-blur">
                  <p className="flex-1 text-[clamp(19px,2.6vw,30px)] font-black leading-tight" data-testid="wt-sentence">{prompt}</p>
                  <button type="button" aria-label={t('Listen again', 'Escuchar otra vez')} onClick={() => say(prompt)} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#2f7df0] text-white shadow-[0_4px_0_#1d5fc4]"><Volume2 size={22} /></button>
                  <button type="button" aria-pressed={words} aria-label={t('Show words on the cards', 'Mostrar palabras en las tarjetas')} title={t('Show words', 'Mostrar palabras')} onClick={() => setWords((w) => !w)} className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-full', words ? 'bg-[#10204a] text-[#ffd23f]' : 'bg-[#10204a]/8 text-[#10204a]')}><Type size={20} /></button>
                </div>
                <div className="grid grid-cols-3 gap-2 sm:gap-3" data-testid="wt-choices">
                  {choices.map((c) => {
                    const bad = wrong.includes(c.id);
                    const ok = solved === c.id;
                    const reveal = words || bad || ok;
                    return (
                      <button key={c.id} type="button" onClick={() => pick(c)} disabled={!!solved || bad} data-correct={c.correct ? '1' : undefined}
                        aria-label={label(c.item, c.color)}
                        className={cn('relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded-[22px] bg-white p-2 shadow-[0_6px_0_rgb(16_32_74/0.18)] transition-transform duration-150 active:translate-y-0.5 motion-reduce:transition-none',
                          ok && 'ring-4 ring-[#2fbf71]', bad && 'opacity-45 grayscale', shake === c.id && 'wt-shake')}>
                        <div className="grid min-h-0 w-full flex-1 place-items-center"><GarmentIcon c={c} who={outfit.who} /></div>
                        {reveal && <span className="mt-1 w-full truncate text-center text-[clamp(11px,1.25vw,15px)] font-black text-[#10204a]">{label(c.item, c.color)}</span>}
                        {ok && <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[#2fbf71] text-white"><Check size={18} strokeWidth={3} /></span>}
                        {bad && <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-[#e5484d] text-white"><X size={18} strokeWidth={3} /></span>}
                      </button>
                    );
                  })}
                </div>
                <p className="min-h-[22px] text-center text-[14px] font-bold text-[#10204a] drop-shadow-[0_1px_0_rgba(255,255,255,.7)]" aria-live="polite">
                  {solved
                    ? `${label(step.item, step.color)} · ${step.item.es}${step.color ? ` ${COLOR_ES[step.color]}` : ''}`
                    : tries > 0 ? t(`Try again: ${MAX_TRIES - tries} left`, `Intenta otra vez: te quedan ${MAX_TRIES - tries}`) : t('Tap the clothes to dress the person.', 'Toca la prenda para vestir a la persona.')}
                </p>
              </>
            )}
          </div>
        </div>
      )}
      <style>{'.wt-shake{animation:wt-shake .42s ease}@keyframes wt-shake{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}@media (prefers-reduced-motion: reduce){.wt-shake{animation:none}}'}</style>
    </div>
  );
}
