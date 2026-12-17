import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useCountPlay } from '@/features/games/useCountPlay';
import { Check, Clock, Eye, EyeOff, Flame, Star, Volume2, X } from 'lucide-react';
import { GameStage, FullscreenButton, enterFullscreen, glass } from '@/components/game/GameStage';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { Character } from './Character';
import { CrowdView } from './Crowd';
import { LEVELS, makePuzzle, mismatch, wordsOf, type Level, type Puzzle } from './describe';
import { diffSpec, loadStars, saveStars, size9For, type DiffSpec, type Stars } from './difficulty';
import { DifficultySlider } from './DifficultySlider';
import { LITE } from './Ground';
import { Glossary } from './Glossary';
import GuessWho9 from './GuessWho9';
import {
  ES9, GLOSSARY9, PRESET_ID, ROUNDS9, TEMPLATE_PLAN, checkSentence9, makePuzzle9, mismatch9, warmupFor, wordsOf9,
  type Puzzle9, type Template, type Warmup,
} from './unit9';
import GuessWho from './GuessWho';
import { layoutCrowd } from './layout';
import { anchorsOf } from './anchors';
import { SCENES, type SceneId } from './Scenes';
import { acquire, canRender3D, release, requestSprite, warmup } from './gfx/engine';
import { bakeScene } from './gfx/scenes3d';
import { crowdSpriteRes } from './gfx/hooks';
import { AppIcon } from '@/components/icons';
import WearThem from './wear/WearThem';
import { WearWords } from './wear/WearWords';
import { SEASONS, SEASON_META, type Season } from './wear/wearData';

type Mode = 'who' | 'describe' | 'guess' | 'challenge' | 'wear';
const ROUNDS = 5;
const MAX_TRIES = 3;
const CHALLENGE_TEMPLATES: Template[] = ['T1', 'T2', 'T3', 'T4', 'T5'];
const P9_KEY = 'findthem:a1-9';
interface P9Save { plays: number; best: number; lastFound: number; lastAt: string }
function loadP9(): P9Save | null { try { return JSON.parse(localStorage.getItem(P9_KEY) ?? 'null') as P9Save | null; } catch { return null; } }
function saveP9(score: number, found: number): void {
  try {
    const old = loadP9();
    localStorage.setItem(P9_KEY, JSON.stringify({ plays: (old?.plays ?? 0) + 1, best: Math.max(old?.best ?? 0, score), lastFound: found, lastAt: new Date().toISOString() } satisfies P9Save));
  } catch { /* sin almacenamiento */ }
}
const say = (s: string) => { try { speak(s, { rate: 0.9 }); } catch { /* sin voz */ } };

interface Round { puzzle?: Puzzle; p9?: Puzzle9; world: ReturnType<typeof layoutCrowd>; scene: SceneId; seed: number }
function makeRound(level: Level, d: DiffSpec, sceneSel: SceneId | 'random', index: number, baseSeed: number): Round {
  const seed = (baseSeed + index * 7919) >>> 0;
  const puzzle = makePuzzle(seed, level, d.bucket, { size: d.size, near: d.near });
  const scene = sceneSel === 'random' ? (SCENES[(seed >> 3) % SCENES.length]?.id as SceneId) : sceneSel;
  return { puzzle, world: layoutCrowd(puzzle.crowd, seed), scene, seed };
}

function makeRound9(d: DiffSpec, sceneSel: SceneId | 'random', index: number, baseSeed: number, challenge: boolean): Round {
  const seed = (baseSeed + index * 7919) >>> 0;
  const tpl = challenge ? (CHALLENGE_TEMPLATES[index % CHALLENGE_TEMPLATES.length] as Template) : (TEMPLATE_PLAN[index % TEMPLATE_PLAN.length] as Template);
  const scene: SceneId = tpl === 'TF' ? (seed & 8 ? 'park' : 'festival') : sceneSel === 'random' ? (SCENES[(seed >> 3) % SCENES.length]?.id as SceneId) : sceneSel;
  const p9 = challenge
    ? makePuzzle9(seed, { scene, template: tpl, n: 3, size: d.sizeChallenge + (seed % 7) - 3, near: d.near })
    : makePuzzle9(seed, { scene, round: index % TEMPLATE_PLAN.length, size: size9For(d, index), near: d.near });
  return { p9, world: layoutCrowd(p9.crowd, seed, { scene }), scene, seed };
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function FindThemPage() {
  useCountPlay('find-them', 'Find Them!');
  useGameLang();
  const params = useMemo(() => new URLSearchParams(typeof location === 'undefined' ? '' : location.search), []);
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>('menu');
  // the lesson preset (classes 37–38) is the default way in; ?level=… opens free practice by CEFR level
  const [unit9, setUnit9] = useState(params.get('unit') === PRESET_ID || !params.get('level'));
  // ropa 3D sobre personajes Rocketbox: en prueba, solo con su botón (o ?wear3d=1)
  const [wear3d, setWear3d] = useState(() => params.get('wear3d') === '1');
  const [wearSeason, setWearSeason] = useState<Season | 'all'>(() => (SEASONS as readonly string[]).includes(params.get('season') ?? '') ? (params.get('season') as Season) : 'winter');
  const [mode, setMode] = useState<Mode>(['who', 'describe', 'guess', 'challenge', 'wear'].includes(params.get('mode') ?? '') && (params.get('unit') === PRESET_ID || params.get('mode') !== 'challenge') ? (params.get('mode') as Mode) : 'who');
  // modos clásicos (lección de la unidad 9, describir, adivina quién…): abiertos si el enlace los pide
  const [classic, setClassic] = useState(() => ['mode', 'unit', 'level', 'seed'].some((k) => params.has(k)));
  const [level, setLevel] = useState<Level>(params.get('unit') === PRESET_ID ? 'A1' : (params.get('level') as Level) || 'A1');
  const [warm, setWarm] = useState(0);
  const [stars, setStarsState] = useState<Stars>(() => loadStars());
  const setStars = (s: Stars) => { setStarsState(s); saveStars(s); };
  const [sceneSel, setSceneSel] = useState<SceneId | 'random'>('random');
  const [idx, setIdx] = useState(0);
  const [baseSeed, setBaseSeed] = useState(0);
  const [stats, setStats] = useState({ score: 0, found: 0, streak: 0, best: 0, time: 0 });
  useEffect(() => () => stopSpeaking(), []);
  // motor 3D: vive mientras se está en la página; se precalienta (shaders) en reposo desde el menú
  useEffect(() => {
    if (!canRender3D()) return;
    acquire();
    const id = setTimeout(() => { void warmup(); }, 250);
    return () => { clearTimeout(id); release(); };
  }, []);

  const spec = useMemo(() => diffSpec(stars, LITE), [stars]);
  const challenge = unit9 && mode === 'challenge';
  const sizeOf = (s: Stars) => { const d = diffSpec(s, LITE); return unit9 ? (mode === 'challenge' ? d.sizeChallenge : d.size9) : d.size; };
  const rounds = unit9 ? (challenge ? 5 : ROUNDS9) : ROUNDS;
  const saved = useMemo(() => (unit9 ? loadP9() : null), [unit9, phase]);
  const start = () => {
    setWarm(0);
    setBaseSeed(params.get('seed') ? Number(params.get('seed')) : (Math.random() * 1e9) | 0);
    setIdx(0);
    setStats({ score: 0, found: 0, streak: 0, best: 0, time: 0 });
    enterFullscreen();
    setPhase('play');
  };

  return (
    <Page title="Find Them!" subtitle={t('Describe people and find them in the crowd.', 'Describe personas y encuéntralas entre la multitud.')} actions={<GameLangToggle dark={false} />} wide>
      {phase === 'menu' && (
        <div className="mx-auto max-w-[760px] space-y-5" data-testid="ft-menu">
          {/* 0) modo principal: gente realista en escenarios 3D; Wear Them! con personajes realistas */}
          <section className="grid gap-3 sm:grid-cols-[1.35fr_1fr]" data-testid="ft-main">
            <Link to="/games/find-them/realistic" data-testid="ft-realistic"
              className="group relative flex min-h-[220px] flex-col justify-end overflow-hidden rounded-card bg-[linear-gradient(160deg,#2f7df0_0%,#10204a_78%)] p-5 text-white shadow-card ring-4 ring-[#ffd23f]">
              <span aria-hidden className="pointer-events-none absolute -right-6 -top-6 grid h-40 w-40 place-items-center rounded-full bg-white/10 text-[#ffd23f]"><AppIcon name="search" size={72} /></span>
              <span className="text-[12px] font-black uppercase tracking-wider text-[#ffd23f]">{t('Realistic people · 5 places', 'Personas realistas · 5 lugares')}</span>
              <span className="mt-1 block text-[28px] font-black leading-tight">Find Them!</span>
              <span className="mt-1 block text-[14px] font-semibold text-white/85">{t('Park, fair, amusement park, hospital and school. Listen, look around the crowd and find each person.', 'Parque, feria, parque de diversiones, hospital y colegio. Escucha, recorre la multitud y encuentra a cada persona.')}</span>
              <span className="mt-4 inline-flex h-12 w-fit items-center rounded-2xl bg-[#ffd23f] px-6 text-[18px] font-black text-[#10204a] shadow-[0_4px_0_#c79a00] transition-transform group-active:translate-y-0.5">{t('Play', 'Jugar')}</span>
            </Link>
            <div className="flex flex-col rounded-card bg-white p-5 text-[#10204a] shadow-card" data-testid="ft-wear-main">
              <span className="text-[12px] font-black uppercase tracking-wider text-[#2f7df0]">{t('Clothes', 'Ropa')}</span>
              <span className="mt-1 flex items-center gap-2 text-[24px] font-black leading-tight"><AppIcon name="shoe" size={26} className="text-[#2f7df0]" />Wear Them!</span>
              <span className="mt-1 text-[13px] font-semibold opacity-80">{t('Listen and dress a person for each season.', 'Escucha y viste a una persona para cada estación.')}</span>
              <div className="mb-4 mt-3 flex flex-wrap gap-1.5">
                {([...SEASONS, 'all'] as const).map((s) => (
                  <button key={s} type="button" data-testid={`wt-main-season-${s}`} onClick={() => setWearSeason(s)} aria-pressed={wearSeason === s}
                    className={cn('h-9 rounded-xl px-3 text-[13px] font-black', wearSeason === s ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>
                    {s === 'all' ? t('All', 'Todas') : t(SEASON_META[s].en, SEASON_META[s].es)}
                  </button>
                ))}
              </div>
              <button type="button" data-testid="wt-main-start" onClick={() => { setWear3d(false); setMode('wear'); start(); }}
                className="mt-auto h-12 w-full rounded-2xl bg-[#10204a] text-[17px] font-black text-white shadow-[0_4px_0_#000c2a] active:translate-y-0.5">
                {t('Dress them', 'Vestir')}
              </button>
              <button type="button" data-testid="wt-main-start-3d" onClick={() => { setWear3d(true); setMode('wear'); start(); }}
                className="mt-2 h-10 w-full rounded-2xl bg-black/6 text-[14px] font-black text-[#10204a] active:translate-y-0.5">
                {t('Try 3D clothes (beta)', 'Probar ropa 3D (beta)')}
              </button>
            </div>
          </section>
          <button type="button" data-testid="ft-classic" onClick={() => setClassic((c) => !c)} aria-expanded={classic}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-black/6 text-[15px] font-black text-[#10204a]">
            <AppIcon name="book" className="text-[#2f7df0]" />
            {classic ? t('Hide classic modes', 'Ocultar modos clásicos') : t('Classic modes: lesson, describe, guess who, teams', 'Modos clásicos: lección, describir, adivina quién, equipos')}
          </button>
          {classic && (<>
          {/* 1) what to practise: the lesson (classes 37–38) or free practice by CEFR level */}
          <section className="space-y-3">
            {level === 'A1' && (
              <button type="button" data-testid="ft-unit9" onClick={() => { setUnit9((u) => { if (u && mode === 'challenge') setMode('who'); return !u; }); }} aria-pressed={unit9}
                className={cn('flex w-full items-center gap-3 rounded-card p-4 text-left shadow-card ring-2 transition-colors', unit9 ? 'bg-gradient-to-r from-[#fff3c4] to-[#ffe27a] text-[#10204a] ring-[#c79a00]' : 'bg-white text-[#10204a] ring-black/10')}>
                <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-2xl', unit9 ? 'bg-[#10204a] text-[#ffd23f]' : 'bg-black/6 text-[#2f7df0]')}><AppIcon name="book" size={26} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-black uppercase tracking-wider opacity-70">{t('Lesson', 'Lección')} · A1</span>
                  <span className="block text-[18px] font-black leading-tight">Practicar clases 37–38</span>
                  <span className="block text-[13px] font-semibold opacity-80">Unit 9 · What do they look like?</span>
                </span>
                <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full ring-2', unit9 ? 'bg-[#10204a] text-white ring-[#10204a]' : 'ring-black/20')} aria-hidden>{unit9 && <Check size={16} />}</span>
              </button>
            )}
            {unit9 && (
              <p className="text-[13px] font-semibold text-[#10204a]/80" data-testid="ft-unit9-info">
                {t('Unit 9: What do they look like? 10 rounds, 3 tries each, with look like / be like and take after.', 'Unidad 9: ¿Cómo son? 10 rondas, 3 intentos cada una, con look like / be like y take after.')}
                {saved ? ` · ${t('Best', 'Mejor')}: ${saved.best}` : ''}
              </p>
            )}
            <div>
              <h2 className="text-title-3 mb-2">{unit9 ? t('Or practise by level', 'O practica por nivel') : t('Level', 'Nivel')}</h2>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button key={l} type="button" data-testid={`lvl-${l}`} onClick={() => { setLevel(l); setUnit9(false); if (mode === 'challenge') setMode('who'); }} aria-pressed={level === l && !unit9}
                    className={cn('h-11 min-w-16 rounded-2xl px-4 text-[16px] font-black', level === l && !unit9 ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{l}</button>
                ))}
              </div>
            </div>
          </section>
          {/* 2) how to play */}
          <section className={cn('grid gap-3', unit9 ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-2 lg:grid-cols-4')}>
            {([
              ['who', 'search', 'Who is it?', '¿Quién es?', 'Listen to a description and tap the person in the crowd.', 'Escucha la descripción y toca a la persona entre la multitud.'],
              ['describe', 'chat', 'Describe to find', 'Describe para encontrar', 'Pairs: one student describes, the other finds.', 'Por parejas: uno describe y el otro busca.'],
              ['guess', 'question', 'Guess who', 'Adivina quién', 'Ask yes/no questions to find the hidden person.', 'Haz preguntas de sí o no para hallar a la persona escondida.'],
              ['wear', 'shoe', 'Wear Them!', 'Wear Them!', 'Listen and dress people for each season.', 'Escucha y viste a las personas para cada estación.'],
              ...(unit9 ? [['challenge', 'bolt', 'Challenge', 'Desafío', 'Bigger crowds: find them fast.', 'Multitudes más grandes: encuéntralos rápido.'] as const] : []),
            ] as const).map(([m, ico, en, es, den, des]) => (
              <button key={m} type="button" data-testid={`mode-${m}`} onClick={() => setMode(m)} aria-pressed={mode === m}
                className={cn('rounded-card p-4 text-left shadow-card transition-all', mode === m ? 'bg-[#10204a] text-white ring-4 ring-[#ffd23f]' : 'bg-white text-[#10204a]')}>
                <span className="text-[32px]"><AppIcon name={ico} size={32} className={mode === m ? 'text-[#ffd23f]' : 'text-[#2f7df0]'} /></span>
                <span className="block text-[17px] font-black">{t(en, es)}</span>
                <span className="block text-[13px] opacity-80">{t(den, des)}</span>
              </button>
            ))}
          </section>
          {/* 3) difficulty and place */}
          {mode === 'wear' && (
            <>
              <section data-testid="wt-seasons">
                <h2 className="text-title-3 mb-2">{t('Season', 'Estación')}</h2>
                <div className="flex flex-wrap gap-2">
                  {([...SEASONS, 'all'] as const).map((s) => (
                    <button key={s} type="button" data-testid={`wt-season-${s}`} onClick={() => setWearSeason(s)} aria-pressed={wearSeason === s}
                      className={cn('h-11 rounded-2xl px-4 text-[15px] font-black', wearSeason === s ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>
                      <AppIcon name={s === 'all' ? 'globe' : SEASON_META[s].icon} className="mr-1.5" />{s === 'all' ? t('All seasons', 'Todas') : t(SEASON_META[s].en, SEASON_META[s].es)}
                    </button>
                  ))}
                </div>
              </section>
              <WearWords season={wearSeason} />
            </>
          )}
          {mode !== 'guess' && mode !== 'wear' && (
            <>
              <DifficultySlider value={stars} onChange={setStars} sizeOf={sizeOf} />
              <section>
                <h2 className="text-title-3 mb-2">{t('Place', 'Lugar')}</h2>
                <div className="flex flex-wrap gap-2">
                  {(['random', ...SCENES.map((s) => s.id)] as const).map((s) => (
                    <button key={s} type="button" onClick={() => setSceneSel(s)} aria-pressed={sceneSel === s}
                      className={cn('h-11 rounded-2xl px-4 text-[15px] font-black', sceneSel === s ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>
                      {s === 'random' ? t('Surprise me', 'Sorpréndeme') : (() => { const sc = SCENES.find((x) => x.id === s); return sc ? <><AppIcon name={sc.icon} className="mr-1.5" />{sc.label}</> : s; })()}
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
          {unit9 && <Glossary words={GLOSSARY9} dict={ES9} title={t('Unit 9 words', 'Palabras de la unidad 9')} />}
          <button type="button" data-testid="ft-start" onClick={start}
            className="h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5">
            {t('Play', 'Jugar')}
          </button>
          <Link to={`/games/find-them/live?${unit9 ? 'unit=a1-9&' : ''}stars=${stars}`} data-testid="ft-teams" className="flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[16px] font-black text-[#10204a] shadow-card"><AppIcon name="phone" className="mr-2 text-[#2f7df0]" />Jugar por equipos (QR)</Link>
          </>)}
        </div>
      )}

      {phase !== 'menu' && (
        <GameStage className="ft-stage" testId="ft-stage">
          <style>{STAGE_CSS}</style>
          {phase === 'play' && mode === 'guess' && (
            <Panel onQuit={() => setPhase('menu')} title={t('Guess who', 'Adivina quién')}>
              <div className="mx-auto max-w-[1100px] rounded-[26px] bg-[#f4f7fc] p-3 text-[#10204a] shadow-[0_10px_40px_rgb(0_0_0/0.35)] sm:p-4">
                {unit9 ? <GuessWho9 onExit={() => setPhase('menu')} /> : <GuessWho level={level} onExit={() => setPhase('menu')} />}
              </div>
            </Panel>
          )}

          {phase === 'play' && mode === 'wear' && <WearThem season={wearSeason} real3d={wear3d} onExit={() => setPhase('menu')} />}

          {phase === 'play' && mode !== 'guess' && mode !== 'wear' && (
            <RoundView
              key={idx} mode={mode === 'challenge' ? 'who' : mode} round={unit9 ? getRound9(spec, sceneSel, idx, baseSeed, !!challenge) : getRound(level, spec, sceneSel, idx, baseSeed)} walkShare={spec.walk} index={idx} stats={stats} rounds={rounds} warmups={unit9 && !challenge}
              onWarm={(n) => setWarm((w) => w + n)}
              onDone={(r) => {
                setStats((s) => {
                  const streak = r.found ? s.streak + 1 : 0;
                  return { score: s.score + r.points, found: s.found + (r.found ? 1 : 0), streak, best: Math.max(s.best, streak), time: s.time + r.time };
                });
                if (idx + 1 >= rounds) {
                  if (unit9) saveP9(stats.score + r.points, stats.found + (r.found ? 1 : 0));
                  setPhase('end');
                } else setIdx(idx + 1);
              }}
              onExit={() => setPhase('menu')}
            />
          )}

          {phase === 'end' && (
            <Panel onQuit={() => setPhase('menu')} title="Find Them!" center>
              <div className={cn('mx-auto w-full max-w-[560px] space-y-4 rounded-[28px] p-7 text-center', glass)} data-testid="ft-end">
                <div className="text-[52px] text-[#ffd23f]"><AppIcon name="trophy" size={52} /></div>
                <h2 className="text-[28px] font-black">{t('Round over!', '¡Fin de la partida!')}</h2>
                <p className="text-[18px] font-bold" data-testid="ft-final-score">{stats.score} {t('points', 'puntos')} · {stats.found}/{rounds} {t('found', 'encontrados')} · {t('best streak', 'mejor racha')} {stats.best}</p>
                <p className="text-[14px] text-white/70">{t('Average time', 'Tiempo medio')}: {fmt(stats.time / rounds)}{unit9 && !challenge ? ` · ${t('Warm-up points', 'Puntos de calentamiento')}: ${warm}` : ''}</p>
                <div className="flex justify-center gap-2">
                  <button type="button" onClick={start} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[16px] font-black text-[#10204a] shadow-[0_4px_0_#c79a00]">{t('Play again', 'Jugar otra vez')}</button>
                  <button type="button" onClick={() => setPhase('menu')} className="h-12 rounded-2xl bg-white/15 px-6 text-[16px] font-black text-white ring-1 ring-white/20">{t('Menu', 'Menú')}</button>
                </div>
              </div>
            </Panel>
          )}
        </GameStage>
      )}
    </Page>
  );
}

const STAGE_CSS = `.ft-stage{background:radial-gradient(120% 90% at 50% 0%,#2a4f9e 0%,#14275a 46%,#0a1533 100%)}`;
const safeX = 'pl-[max(10px,env(safe-area-inset-left))] pr-[max(10px,env(safe-area-inset-right))]';

/** Botones fijos de la barra superior del juego: salir, idioma y pantalla completa. */
function QuitButton({ onQuit }: { onQuit: () => void }) {
  return <button type="button" data-testid="ft-quit" aria-label={t('Quit', 'Salir')} title={t('Quit', 'Salir')} onClick={onQuit} className={cn('pointer-events-auto grid h-10 w-10 shrink-0 place-items-center rounded-full', glass)}><X size={20} /></button>;
}

/** Pantalla del juego con barra arriba y contenido desplazable (calentamiento, tarjetas, Guess who, final). */
function Panel({ onQuit, title, center, children }: { onQuit: () => void; title: ReactNode; center?: boolean; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex items-center gap-2 pt-[calc(8px+env(safe-area-inset-top))] pb-2', safeX)}>
        <QuitButton onQuit={onQuit} />
        <div className={cn('flex h-11 min-w-0 flex-1 items-center rounded-2xl px-3 text-[15px] font-black', glass)}><span className="truncate">{title}</span></div>
        <GameLangToggle />
        <FullscreenButton />
      </div>
      <div className={cn('min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(14px+env(safe-area-inset-bottom))]', safeX, center && 'grid place-items-center')}>{children}</div>
    </div>
  );
}

/** Genera (y memoriza) la ronda; es un hook disfrazado para poder usarlo en el render condicional. */
const cache = new Map<string, Round>();
function getRound9(d: DiffSpec, scene: SceneId | 'random', idx: number, seed: number, challenge: boolean): Round {
  const key = `u9|${d.stars}|${d.size9}|${challenge}|${scene}|${idx}|${seed}`;
  let r = cache.get(key);
  if (!r) {
    if (cache.size > 12) cache.clear();
    r = makeRound9(d, scene, idx, seed, challenge);
    cache.set(key, r);
  }
  return r;
}
function getRound(level: Level, d: DiffSpec, scene: SceneId | 'random', idx: number, seed: number): Round {
  const key = `${level}|${d.stars}|${d.size}|${scene}|${idx}|${seed}`;
  let r = cache.get(key);
  if (!r) {
    if (cache.size > 12) cache.clear();
    r = makeRound(level, d, scene, idx, seed);
    cache.set(key, r);
  }
  return r;
}

interface Result { found: boolean; points: number; time: number }

function RoundView({ mode, round, index, stats, rounds, warmups, walkShare, onWarm, onDone, onExit }: {
  mode: Mode; round: Round; index: number; stats: { score: number; streak: number }; rounds: number; warmups: boolean; walkShare: number;
  onWarm: (n: number) => void; onDone: (r: Result) => void; onExit: () => void;
}) {
  const { p9, world, scene, seed } = round;
  const puzzle = round.puzzle as Puzzle;
  const text = p9 ? p9.text : puzzle.text;
  const target = p9 ? p9.target : puzzle.target;
  const warmCard = warmups && p9 ? warmupFor(index) : undefined;
  const ROUNDS = rounds;
  const [stage, setStage] = useState<'warm' | 'cover' | 'show' | 'search'>(warmCard ? 'warm' : mode === 'describe' ? 'cover' : 'search');
  const afterWarm = () => setStage(mode === 'describe' ? 'cover' : 'search');
  const [marks, setMarks] = useState<Record<number, 'wrong' | 'right'>>({});
  const [wrongs, setWrongs] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; es?: string } | null>(null);
  const [over, setOver] = useState<Result | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const t0 = useRef(Date.now());
  const words = useMemo(() => (p9 ? wordsOf9(p9) : wordsOf(puzzle.clauses, puzzle.target)), [p9, puzzle]);
  // el reloj arranca cuando la multitud 3D está lista (la generación de sprites no penaliza)
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    // modo "describe": precalienta sprites y fondo mientras el buscador mira hacia otro lado
    if (mode !== 'describe' || !canRender3D()) return;
    const res = crowdSpriteRes(world);
    world.items.forEach((p, i) => { requestSprite(p.traits, res[i]).catch(() => {}); });
    void bakeScene(scene, world.w, world.h, seed);
  }, [mode, world, scene, seed]);

  useEffect(() => {
    if (stage !== 'search' || over || !ready) return;
    t0.current = Date.now();
    const iv = setInterval(() => setElapsed((Date.now() - t0.current) / 1000), 250);
    if (mode === 'who') say(text);
    return () => clearInterval(iv);
  }, [stage, over, mode, text, ready]);

  const finish = (found: boolean) => {
    const time = (Date.now() - t0.current) / 1000;
    // bigger crowds give more time before the points start to drop (8 points/s after a grace period)
    const grace = Math.max(0, (world.items.length - 20) * 0.35);
    const points = found ? Math.max(100, Math.round(1000 - Math.max(0, time - grace) * 8 - wrongs * 150)) + stats.streak * 50 : 0;
    setOver({ found, points, time });
    if (!found) setMarks((m) => ({ ...m, 0: 'right' }));
  };
  const pick = (id: number) => {
    if (over || stage !== 'search') return;
    if (marks[id]) return;
    if (id === 0) {
      setMarks((m) => ({ ...m, 0: 'right' }));
      setMsg({ ok: true, text: t('Found him/her!', '¡Encontrado!') });
      finish(true);
      return;
    }
    const tr = world.items.find((i) => i.id === id)?.traits;
    if (!tr) return;
    setMarks((m) => ({ ...m, [id]: 'wrong' }));
    setWrongs((w) => w + 1);
    if (p9) {
      const m = mismatch9(p9, tr);
      const left = MAX_TRIES - (wrongs + 1);
      setMsg({ ok: false, text: `${m.en}${left > 0 ? ` (${left} ${left === 1 ? 'try' : 'tries'} left)` : ''}`, es: `${m.es}${left > 0 ? ` · ${t('Tries left', 'Intentos')}: ${left}` : ` · ${t('Here it is!', '¡Aquí está!')}`}` });
      if (left <= 0) finish(false);
    } else setMsg({ ok: false, text: mismatch(puzzle, tr) });
  };

  const score = stats.score + (over?.points ?? 0);
  const streak = stats.streak + (over?.found ? 1 : 0);
  const chip = 'inline-flex h-8 items-center gap-1.5 rounded-xl bg-white/10 px-2 text-[14px] font-black tabular-nums ring-1 ring-white/15 sm:h-9 sm:px-2.5 sm:text-[15px]';
  const rest = (
    <div className={cn('pointer-events-auto flex min-w-0 flex-1 flex-wrap items-center gap-1.5 rounded-2xl p-1.5 pl-3 sm:gap-2', glass)} data-testid="ft-hud">
      <style>{'@keyframes ft-pop{0%{transform:scale(1)}35%{transform:scale(1.22)}100%{transform:scale(1)}}.ft-pop{animation:ft-pop .5s ease-out}@keyframes ft-cur{0%,100%{box-shadow:0 0 0 0 rgba(255,210,63,.7)}50%{box-shadow:0 0 0 4px rgba(255,210,63,0)}}.ft-cur{animation:ft-cur 1.6s ease-in-out infinite}@media (prefers-reduced-motion: reduce){.ft-pop,.ft-cur{animation:none}}'}</style>
      <div className="mr-1 flex items-center gap-2" aria-label={`${t('Round', 'Ronda')} ${index + 1}/${ROUNDS}`}>
        <span className="text-[12px] font-black uppercase tracking-wider text-white/70">{t('Round', 'Ronda')} <span className="text-white">{index + 1}</span>/{ROUNDS}</span>
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: ROUNDS }, (_, i) => (
            <span key={i} className={cn('h-2.5 w-2.5 rounded-full', i < index || (i === index && over?.found) ? 'bg-[#ffd23f]' : i === index ? 'ft-cur bg-white' : 'bg-white/25')} />
          ))}
        </span>
      </div>
      <span className={chip} title={t('Time', 'Tiempo')}><Clock size={15} className="text-sky-300" /><span data-testid="ft-time">{fmt(elapsed)}</span></span>
      <span key={over ? 'done' : 'play'} className={cn(chip, over?.found && 'ft-pop')} title={t('Score', 'Puntos')}>
        <Star size={15} className="fill-[#ffd23f] text-[#ffd23f]" /><span className="sr-only">{t('Score', 'Puntos')}:</span><span data-testid="ft-score">{score}</span>
        {over?.found && <span className="rounded-md bg-[#ffd23f] px-1.5 text-[12px] text-[#10204a]">+{over.points}</span>}
      </span>
      <span className={cn(chip, streak > 0 && 'bg-orange-400/20 ring-orange-300/40')} title={t('Streak', 'Racha')}>
        <Flame size={15} className={streak > 0 ? 'fill-orange-400 text-orange-300' : 'text-white/50'} /><span className="sr-only">{t('Streak', 'Racha')}:</span>{streak}
      </span>
    </div>
  );

  if (stage === 'warm' && warmCard) {
    return <Panel onQuit={onExit} title={`${t('Round', 'Ronda')} ${index + 1}/${ROUNDS} · ${t('Warm-up', 'Calentamiento')}`}><div className="py-2"><WarmupCard warm={warmCard} onDone={(n) => { onWarm(n); afterWarm(); }} /></div></Panel>;
  }
  if (mode === 'describe' && stage === 'cover') {
    return (
      <Panel onQuit={onExit} title={`${t('Round', 'Ronda')} ${index + 1}/${ROUNDS}`} center>
      <div className="mx-auto max-w-[560px] space-y-4 rounded-card bg-white p-6 text-center text-[#10204a] shadow-card" data-testid="ft-cover">
        <div className="text-[44px] text-[#2f7df0]"><AppIcon name="eye" size={44} /></div>
        <h2 className="text-[22px] font-black text-[#10204a]">{t('Finder: look away!', 'Buscador: ¡mira hacia otro lado!')}</h2>
        <p className="text-[15px] opacity-80">{t('Only the DESCRIBER looks at the next screen. Then you will describe the person in English.', 'Solo el DESCRIPTOR mira la siguiente pantalla. Luego describirá a la persona en inglés.')}</p>
        <button type="button" data-testid="ft-reveal" onClick={() => setStage('show')} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[17px] font-black text-[#10204a]"><Eye size={18} className="mr-1 inline" />{t("I'm the describer: show me", 'Soy el descriptor: muéstrame')}</button>
        <div><button type="button" onClick={onExit} className="text-[13px] font-bold underline opacity-70">{t('Back to menu', 'Volver al menú')}</button></div>
      </div>
      </Panel>
    );
  }
  if (mode === 'describe' && stage === 'show') {
    return (
      <Panel onQuit={onExit} title={`${t('Round', 'Ronda')} ${index + 1}/${ROUNDS}`}>
      <div className="mx-auto my-2 max-w-[720px] space-y-4 rounded-card bg-white p-6 text-[#10204a] shadow-card" data-testid="ft-show">
        <h2 className="text-center text-[22px] font-black text-[#10204a]">{t('Describe this person!', '¡Describe a esta persona!')}</h2>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <div className="rounded-2xl bg-sky-50 p-3"><Character traits={target} id="describer" height={280} /></div>
          <div className="min-w-[220px] max-w-[320px] flex-1 space-y-2 text-[14px]">
            <p className="font-bold">{t('Use words like:', 'Usa palabras como:')}</p>
            <div className="flex flex-wrap gap-1.5">{words.map((w) => <span key={w} className="rounded-lg bg-black/8 px-2 py-0.5 font-bold">{w}</span>)}</div>
            <p className="opacity-70">{t('Say it aloud. Don’t show the screen!', 'Dilo en voz alta. ¡No enseñes la pantalla!')}</p>
          </div>
        </div>
        {p9 && <DescribeCheck />}
        <button type="button" data-testid="ft-hide" onClick={() => setStage('search')} className="h-12 w-full rounded-2xl bg-[#2f7df0] text-[17px] font-black text-white"><EyeOff size={18} className="mr-1 inline" />{t('Hide and start the search', 'Ocultar y empezar la búsqueda')}</button>
      </div>
      </Panel>
    );
  }

  return (
    <div className="absolute inset-0" data-testid="ft-round">
      <CrowdView fill world={world} scene={scene} seed={seed} marks={marks} highlightId={over && !over.found ? 0 : !over && p9?.parentIdx != null ? p9.parentIdx : null} disabled={!!over} onPick={pick} onReady={onReady} anchors={p9 ? anchorsOf(scene) : undefined} walkShare={walkShare} />
      {/* arriba: marcador y la descripción, flotando sobre la multitud */}
      <div className={cn('pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 bg-gradient-to-b from-[#0a1533]/55 to-transparent pt-[calc(8px+env(safe-area-inset-top))] pb-6', safeX)}>
        <div className="flex items-start gap-2">
          <QuitButton onQuit={onExit} />
          {rest}
          <GameLangToggle className="hidden sm:inline-flex" />
          <FullscreenButton className="pointer-events-auto" />
        </div>
        {(mode === 'who' || over) && (
          <div className={cn('pointer-events-auto flex max-w-[780px] items-center gap-3 rounded-2xl p-2 pr-3.5', glass)} data-testid="ft-desc-card">
            <button type="button" aria-label={t('Listen', 'Escuchar')} data-testid="ft-listen" onClick={() => say(text)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#ffd23f] text-[#10204a] shadow-[0_3px_0_#c79a00]"><Volume2 size={20} /></button>
            <p className="text-[16px] leading-snug font-bold sm:text-[18px]" data-testid="ft-desc">
              {mode === 'describe' && <span className="mr-1 text-[12px] font-black uppercase text-white/60">{t('Model:', 'Modelo:')}</span>}{text}
            </p>
          </div>
        )}
        {mode === 'describe' && !over && (
          <div className={cn('pointer-events-auto max-w-[780px] rounded-2xl px-3.5 py-2.5 text-[15px] font-bold', glass)}>{t('Finder: listen to your partner and tap the person!', 'Buscador: escucha a tu compañero/a y toca a la persona.')}</div>
        )}
        {p9?.template === 'TF' && !over && <p className="pointer-events-auto max-w-[780px] rounded-2xl bg-amber-50/95 p-2 px-3 text-[14px] font-bold text-amber-900 ring-1 ring-amber-200" data-testid="ft-family-note">{t('The highlighted person is the parent. Find the child!', 'La persona resaltada es el padre o la madre. ¡Encuentra a su hijo(a)!')}</p>}
      </div>
      {/* abajo: el resultado del toque y los botones de la ronda */}
      <div className={cn('pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-start gap-2 bg-gradient-to-t from-[#0a1533]/50 to-transparent pt-8 pb-[calc(10px+env(safe-area-inset-bottom))]', safeX)}>
        <div aria-live="polite" data-testid="ft-msg" className="pointer-events-auto max-w-[min(780px,calc(100%-60px))]">
          {msg && (
            <div className={cn('flex items-center gap-2 rounded-2xl px-4 py-2 text-[15px] font-black shadow-[0_6px_24px_rgb(0_0_0/0.3)] sm:text-[16px]', msg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900')}>
              {msg.ok ? <Check size={18} /> : <X size={18} />} <span>{msg.text}{msg.es && <span className="block text-[14px] font-bold opacity-80" data-testid="ft-msg-es">{msg.es}</span>}</span>
            </div>
          )}
        </div>
        <div className="flex w-full flex-wrap items-end gap-2">
          {!over && <button type="button" data-testid="ft-giveup" onClick={() => finish(false)} className={cn('pointer-events-auto h-11 rounded-2xl px-4 text-[14px] font-black', glass)}>{t('Show me', 'Mostrármelo')}</button>}
          {over && <button type="button" data-testid="ft-next" onClick={() => onDone(over)} className="pointer-events-auto h-12 rounded-2xl bg-[#ffd23f] px-6 text-[16px] font-black text-[#10204a] shadow-[0_4px_0_#c79a00]">{index + 1 >= ROUNDS ? t('Finish', 'Terminar') : t('Next', 'Siguiente')}{over.found ? ` · +${over.points}` : ''}</button>}
          <div className="pointer-events-auto ml-auto max-h-[42dvh] max-w-[min(420px,100%)] overflow-y-auto rounded-2xl">
            <Glossary words={words} dict={p9 ? ES9 : undefined} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Tarjeta de calentamiento (look like vs be like / take after vs look after): puntaje aparte, no resta vidas. */
function WarmupCard({ warm, onDone }: { warm: Warmup; onDone: (n: number) => void }) {
  const [ans, setAns] = useState<Record<string, string>>({});
  const done = warm.items.every((m) => ans[m.id] !== undefined);
  const score = warm.items.filter((m) => ans[m.id] === m.options[m.answer]).length;
  return (
    <div className="mx-auto max-w-[620px] space-y-3 rounded-card bg-white p-6 shadow-card" data-testid="ft-warmup">
      <h2 className="text-[22px] font-black text-[#10204a]"><AppIcon name="bulb" className="mr-1.5 text-[#e0a800]" />{warm.titleEn}</h2>
      <p className="text-[15px] font-bold">{warm.tipEn}</p>
      <p className="text-[14px] opacity-80">{warm.tipEs}</p>
      {warm.items.map((m) => (
        <div key={m.id} className="rounded-2xl bg-sky-50 p-3" data-testid={`warm-${m.id}`}>
          <p className="font-bold">{m.prompt}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {m.options.map((o) => (
              <button key={o} type="button" disabled={ans[m.id] !== undefined} onClick={() => setAns((a) => ({ ...a, [m.id]: o }))}
                className={cn('h-10 rounded-xl px-3 text-[15px] font-black ring-1', ans[m.id] === o ? (o === m.options[m.answer] ? 'bg-emerald-100 ring-emerald-300' : 'bg-rose-100 ring-rose-300') : 'bg-white ring-black/15')}>{o}</button>
            ))}
          </div>
          {ans[m.id] !== undefined && <p className="mt-2 text-[14px] font-bold">{ans[m.id] === m.options[m.answer] ? m.ok : m.bad[ans[m.id] as string] ?? m.ok}</p>}
        </div>
      ))}
      <button type="button" data-testid="ft-warm-go" onClick={() => onDone(score)} className="h-12 w-full rounded-2xl bg-[#ffd23f] text-[17px] font-black text-[#10204a]">{done ? t('Start the round', 'Empezar la ronda') : t('Skip', 'Saltar')}</button>
    </div>
  );
}

/** Descripción libre del descriptor con avisos de errores típicos en español (spec §6). */
function DescribeCheck() {
  const [txt, setTxt] = useState('');
  const [res, setRes] = useState<{ id: string; es: string }[] | null>(null);
  return (
    <div className="space-y-2 rounded-2xl bg-sky-50 p-3 text-[14px]" data-testid="ft-describe-check">
      <p className="font-bold">{t('Models: “She is tall and slim with long hair.” · “He is wearing a blue jacket and jeans.” · “The one sitting on the bench.”', 'Modelos: “She is tall and slim with long hair.” · “He is wearing a blue jacket and jeans.” · “The one sitting on the bench.”')}</p>
      <div className="flex gap-2">
        <input value={txt} onChange={(e) => { setTxt(e.target.value); setRes(null); }} placeholder={t('Type your sentence…', 'Escribe tu frase…')} data-testid="ft-describe-input" className="h-10 min-w-0 flex-1 rounded-xl border border-black/15 px-3" />
        <button type="button" onClick={() => setRes(checkSentence9(txt))} data-testid="ft-describe-go" className="h-10 rounded-xl bg-[#2f7df0] px-4 font-black text-white">{t('Check', 'Revisar')}</button>
      </div>
      {res && (res.length ? res.map((r) => <p key={r.id} className="rounded-lg bg-rose-100 p-2 font-bold text-rose-900" data-testid="ft-describe-err">{r.es}</p>) : <p className="font-bold text-emerald-800">{t('Looks good!', '¡Se ve bien!')}</p>)}
    </div>
  );
}
