import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Clock, Eye, EyeOff, Flame, Star, Volume2, X } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { Character } from './Character';
import { CrowdView } from './Crowd';
import { CROWD_SIZE, LEVELS, defaultDifficulty, makePuzzle, mismatch, wordsOf, type Difficulty, type Level, type Puzzle } from './describe';
import { Glossary } from './Glossary';
import GuessWho from './GuessWho';
import { layoutCrowd } from './layout';
import { SCENES, type SceneId } from './Scenes';
import { acquire, canRender3D, release, requestSprite, warmup } from './gfx/engine';
import { bakeScene } from './gfx/scenes3d';
import { crowdSpriteRes } from './gfx/hooks';

type Mode = 'who' | 'describe' | 'guess';
const ROUNDS = 5;
const say = (s: string) => { try { speak(s, { rate: 0.9 }); } catch { /* sin voz */ } };

interface Round { puzzle: Puzzle; world: ReturnType<typeof layoutCrowd>; scene: SceneId; seed: number }
function makeRound(level: Level, diff: Difficulty, sceneSel: SceneId | 'random', index: number, baseSeed: number): Round {
  const seed = (baseSeed + index * 7919) >>> 0;
  const puzzle = makePuzzle(seed, level, diff);
  const scene = sceneSel === 'random' ? (SCENES[(seed >> 3) % SCENES.length]?.id as SceneId) : sceneSel;
  return { puzzle, world: layoutCrowd(puzzle.crowd, seed), scene, seed };
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function FindThemPage() {
  useGameLang();
  const params = useMemo(() => new URLSearchParams(typeof location === 'undefined' ? '' : location.search), []);
  const [phase, setPhase] = useState<'menu' | 'play' | 'end'>('menu');
  const [mode, setMode] = useState<Mode>('who');
  const [level, setLevel] = useState<Level>((params.get('level') as Level) || 'A1');
  const [diffSel, setDiffSel] = useState<Difficulty | 'auto'>('auto');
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

  const diff: Difficulty = diffSel === 'auto' ? defaultDifficulty(level) : diffSel;
  const start = () => {
    setBaseSeed(params.get('seed') ? Number(params.get('seed')) : (Math.random() * 1e9) | 0);
    setIdx(0);
    setStats({ score: 0, found: 0, streak: 0, best: 0, time: 0 });
    setPhase('play');
  };

  return (
    <Page title="Find Them!" subtitle={t('Describe people and find them in the crowd.', 'Describe personas y encuéntralas entre la multitud.')} actions={<GameLangToggle dark={false} />} wide>
      {phase === 'menu' && (
        <div className="mx-auto max-w-[760px] space-y-6" data-testid="ft-menu">
          <section className="grid gap-3 sm:grid-cols-3">
            {([
              ['who', '🔎', 'Who is it?', '¿Quién es?', 'Listen to a description and tap the person in the crowd.', 'Escucha la descripción y toca a la persona entre la multitud.'],
              ['describe', '🗣️', 'Describe to find', 'Describe para encontrar', 'Pairs: one student describes, the other finds.', 'Por parejas: uno describe y el otro busca.'],
              ['guess', '❓', 'Guess who', 'Adivina quién', 'Ask yes/no questions to find the hidden person.', 'Haz preguntas de sí o no para hallar a la persona escondida.'],
            ] as const).map(([m, ico, en, es, den, des]) => (
              <button key={m} type="button" data-testid={`mode-${m}`} onClick={() => setMode(m)} aria-pressed={mode === m}
                className={cn('rounded-card p-4 text-left shadow-card transition-all', mode === m ? 'bg-[#10204a] text-white ring-4 ring-[#ffd23f]' : 'bg-white text-[#10204a]')}>
                <span className="text-[32px]">{ico}</span>
                <span className="block text-[17px] font-black">{t(en, es)}</span>
                <span className="block text-[13px] opacity-80">{t(den, des)}</span>
              </button>
            ))}
          </section>
          <section>
            <h2 className="text-title-3 mb-2">{t('Level', 'Nivel')}</h2>
            <div className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <button key={l} type="button" data-testid={`lvl-${l}`} onClick={() => setLevel(l)} aria-pressed={level === l}
                  className={cn('h-11 min-w-16 rounded-2xl px-4 text-[16px] font-black', level === l ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{l}</button>
              ))}
            </div>
          </section>
          {mode !== 'guess' && (
            <>
              <section>
                <h2 className="text-title-3 mb-2">{t('Crowd size', 'Tamaño de la multitud')}</h2>
                <div className="flex flex-wrap gap-2">
                  {(['auto', 'easy', 'medium', 'hard'] as const).map((d) => (
                    <button key={d} type="button" onClick={() => setDiffSel(d)} aria-pressed={diffSel === d}
                      className={cn('h-11 rounded-2xl px-4 text-[15px] font-black', diffSel === d ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>
                      {d === 'auto' ? t('Auto', 'Auto') : `${CROWD_SIZE[d]}`}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h2 className="text-title-3 mb-2">{t('Place', 'Lugar')}</h2>
                <div className="flex flex-wrap gap-2">
                  {(['random', ...SCENES.map((s) => s.id)] as const).map((s) => (
                    <button key={s} type="button" onClick={() => setSceneSel(s)} aria-pressed={sceneSel === s}
                      className={cn('h-11 rounded-2xl px-4 text-[15px] font-black', sceneSel === s ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>
                      {s === 'random' ? t('Surprise me', 'Sorpréndeme') : `${SCENES.find((x) => x.id === s)?.emoji} ${SCENES.find((x) => x.id === s)?.label}`}
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
          <button type="button" data-testid="ft-start" onClick={start}
            className="h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5">
            {t('Play', 'Jugar')}
          </button>
          <Link to="/games/find-them/live" data-testid="ft-teams" className="flex h-12 w-full items-center justify-center rounded-2xl bg-white text-[16px] font-black text-[#10204a] shadow-card">📱 Jugar por equipos (QR)</Link>
        </div>
      )}

      {phase === 'play' && mode === 'guess' && <GuessWho level={level} onExit={() => setPhase('menu')} />}

      {phase === 'play' && mode !== 'guess' && (
        <RoundView
          key={idx} mode={mode} round={getRound(level, diff, sceneSel, idx, baseSeed)} index={idx} stats={stats}
          onDone={(r) => {
            setStats((s) => {
              const streak = r.found ? s.streak + 1 : 0;
              return { score: s.score + r.points, found: s.found + (r.found ? 1 : 0), streak, best: Math.max(s.best, streak), time: s.time + r.time };
            });
            if (idx + 1 >= ROUNDS) setPhase('end'); else setIdx(idx + 1);
          }}
          onExit={() => setPhase('menu')}
        />
      )}

      {phase === 'end' && (
        <div className="mx-auto max-w-[560px] space-y-4 rounded-card bg-white p-6 text-center shadow-card" data-testid="ft-end">
          <div className="text-[44px]">🏆</div>
          <h2 className="text-[26px] font-black text-[#10204a]">{t('Round over!', '¡Fin de la partida!')}</h2>
          <p className="text-[18px] font-bold" data-testid="ft-final-score">{stats.score} {t('points', 'puntos')} · {stats.found}/{ROUNDS} {t('found', 'encontrados')} · {t('best streak', 'mejor racha')} {stats.best}</p>
          <p className="text-[14px] opacity-70">{t('Average time', 'Tiempo medio')}: {fmt(stats.time / ROUNDS)}</p>
          <div className="flex justify-center gap-2">
            <button type="button" onClick={start} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[16px] font-black text-[#10204a]">{t('Play again', 'Jugar otra vez')}</button>
            <button type="button" onClick={() => setPhase('menu')} className="h-12 rounded-2xl bg-black/8 px-6 text-[16px] font-black text-[#10204a]">{t('Menu', 'Menú')}</button>
          </div>
        </div>
      )}
    </Page>
  );
}

/** Genera (y memoriza) la ronda; es un hook disfrazado para poder usarlo en el render condicional. */
const cache = new Map<string, Round>();
function getRound(level: Level, diff: Difficulty, scene: SceneId | 'random', idx: number, seed: number): Round {
  const key = `${level}|${diff}|${scene}|${idx}|${seed}`;
  let r = cache.get(key);
  if (!r) {
    if (cache.size > 12) cache.clear();
    r = makeRound(level, diff, scene, idx, seed);
    cache.set(key, r);
  }
  return r;
}

interface Result { found: boolean; points: number; time: number }

function RoundView({ mode, round, index, stats, onDone, onExit }: {
  mode: Mode; round: Round; index: number; stats: { score: number; streak: number };
  onDone: (r: Result) => void; onExit: () => void;
}) {
  const { puzzle, world, scene, seed } = round;
  const [stage, setStage] = useState<'cover' | 'show' | 'search'>(mode === 'describe' ? 'cover' : 'search');
  const [marks, setMarks] = useState<Record<number, 'wrong' | 'right'>>({});
  const [wrongs, setWrongs] = useState(0);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [over, setOver] = useState<Result | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const t0 = useRef(Date.now());
  const words = useMemo(() => wordsOf(puzzle.clauses, puzzle.target), [puzzle]);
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
    if (mode === 'who') say(puzzle.text);
    return () => clearInterval(iv);
  }, [stage, over, mode, puzzle.text, ready]);

  const finish = (found: boolean) => {
    const time = (Date.now() - t0.current) / 1000;
    const points = found ? Math.max(100, Math.round(1000 - time * 8 - wrongs * 150)) + stats.streak * 50 : 0;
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
    setMsg({ ok: false, text: mismatch(puzzle, tr) });
  };

  const score = stats.score + (over?.points ?? 0);
  const streak = stats.streak + (over?.found ? 1 : 0);
  const chip = 'inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/10 px-2.5 text-[15px] font-black tabular-nums ring-1 ring-white/15';
  const rest = (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-gradient-to-r from-[#10204a] via-[#152a5e] to-[#1d3a7c] p-2 pl-3 text-white shadow-[0_4px_0_#0a1532]" data-testid="ft-hud">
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
      <button type="button" onClick={onExit} className="ml-auto h-9 rounded-xl bg-white/12 px-3 text-[14px] font-black ring-1 ring-white/20 hover:bg-white/20">{t('Quit', 'Salir')}</button>
    </div>
  );

  if (mode === 'describe' && stage === 'cover') {
    return (
      <div className="mx-auto max-w-[560px] space-y-4 rounded-card bg-white p-6 text-center shadow-card" data-testid="ft-cover">
        <div className="text-[44px]">🙈</div>
        <h2 className="text-[22px] font-black text-[#10204a]">{t('Finder: look away!', 'Buscador: ¡mira hacia otro lado!')}</h2>
        <p className="text-[15px] opacity-80">{t('Only the DESCRIBER looks at the next screen. Then you will describe the person in English.', 'Solo el DESCRIPTOR mira la siguiente pantalla. Luego describirá a la persona en inglés.')}</p>
        <button type="button" data-testid="ft-reveal" onClick={() => setStage('show')} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[17px] font-black text-[#10204a]"><Eye size={18} className="mr-1 inline" />{t("I'm the describer: show me", 'Soy el descriptor: muéstrame')}</button>
        <div><button type="button" onClick={onExit} className="text-[13px] font-bold underline opacity-70">{t('Back to menu', 'Volver al menú')}</button></div>
      </div>
    );
  }
  if (mode === 'describe' && stage === 'show') {
    return (
      <div className="mx-auto max-w-[720px] space-y-4 rounded-card bg-white p-6 shadow-card" data-testid="ft-show">
        <h2 className="text-center text-[22px] font-black text-[#10204a]">{t('Describe this person!', '¡Describe a esta persona!')}</h2>
        <div className="flex flex-wrap items-center justify-center gap-6">
          <div className="rounded-2xl bg-sky-50 p-3"><Character traits={puzzle.target} id="describer" height={280} /></div>
          <div className="min-w-[220px] max-w-[320px] flex-1 space-y-2 text-[14px]">
            <p className="font-bold">{t('Use words like:', 'Usa palabras como:')}</p>
            <div className="flex flex-wrap gap-1.5">{words.map((w) => <span key={w} className="rounded-lg bg-black/8 px-2 py-0.5 font-bold">{w}</span>)}</div>
            <p className="opacity-70">{t('Say it aloud. Don’t show the screen!', 'Dilo en voz alta. ¡No enseñes la pantalla!')}</p>
          </div>
        </div>
        <button type="button" data-testid="ft-hide" onClick={() => setStage('search')} className="h-12 w-full rounded-2xl bg-[#2f7df0] text-[17px] font-black text-white"><EyeOff size={18} className="mr-1 inline" />{t('Hide and start the search', 'Ocultar y empezar la búsqueda')}</button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rest}
      {(mode === 'who' || over) && (
        <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/10" data-testid="ft-desc-card">
          <button type="button" aria-label={t('Listen', 'Escuchar')} data-testid="ft-listen" onClick={() => say(puzzle.text)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#2f7df0] text-white"><Volume2 size={20} /></button>
          <p className="text-[19px] font-bold text-[#10204a]" data-testid="ft-desc">
            {mode === 'describe' && <span className="mr-1 text-[13px] font-black uppercase opacity-60">{t('Model:', 'Modelo:')}</span>}{puzzle.text}
          </p>
        </div>
      )}
      {mode === 'describe' && !over && (
        <div className="rounded-2xl bg-white p-3 text-[15px] font-bold shadow-sm ring-1 ring-black/10">{t('Finder: listen to your partner and tap the person!', 'Buscador: escucha a tu compañero/a y toca a la persona.')}</div>
      )}
      <CrowdView world={world} scene={scene} seed={seed} marks={marks} highlightId={over && !over.found ? 0 : null} disabled={!!over} onPick={pick} onReady={onReady} />
      <div aria-live="polite" className="min-h-[44px]" data-testid="ft-msg">
        {msg && (
          <div className={cn('flex items-center gap-2 rounded-2xl px-4 py-2 text-[16px] font-black', msg.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900')}>
            {msg.ok ? <Check size={18} /> : <X size={18} />} {msg.text}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {!over && <button type="button" data-testid="ft-giveup" onClick={() => finish(false)} className="h-11 rounded-2xl bg-black/8 px-4 text-[14px] font-black text-[#10204a]">{t('Show me', 'Mostrármelo')}</button>}
        {over && <button type="button" data-testid="ft-next" onClick={() => onDone(over)} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[16px] font-black text-[#10204a]">{index + 1 >= ROUNDS ? t('Finish', 'Terminar') : t('Next', 'Siguiente')}{over.found ? ` · +${over.points}` : ''}</button>}
      </div>
      <Glossary words={words} />
    </div>
  );
}
