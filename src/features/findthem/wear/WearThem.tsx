import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Type, Volume2, X } from 'lucide-react';
import { EndCard, LoadingScreen, RoundTrack, SayCard, ScoreTag, ToyButton, TopBar, starsFor } from '@/components/game/toy';
import { AppIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import { useCountPlay } from '@/features/games/useCountPlay';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { can3D } from '../device';
import { Trouble } from '../menu/Trouble';
import type { Traits } from './traits';
import { Backdrop } from './Backdrop';
import { iconView, peekIcon, requestIcon, slotForLayer } from './real/icons';
import { outfit as dress3d } from './real/outfit3d';
import { RealHero, focusFor } from './real/RealHero';
import type { WearStage } from './real/stage';
import {
  COLOR_ES, ITEMS, SEASON_META, SEASONS, choicesFor, iconTraits, label, makeOutfit, sentence,
  type Choice, type Outfit, type Season,
} from './wearData';
import './wear.css';

// Gancho de QA (como window.__ft3d): las pruebas de navegador arman conjuntos y sacan fotos de los personajes.
if (typeof window !== 'undefined') (window as unknown as { __wear: unknown }).__wear = { makeOutfit, choicesFor, iconTraits, SEASONS, ITEMS };

const say = (s: string) => { try { speak(s, { rate: 0.88 }); } catch { /* sin voz */ } };
const MAX_TRIES = 3;
const SEASON_ES_ART: Record<Season, string> = { winter: 'el invierno', spring: 'la primavera', summer: 'el verano', autumn: 'el otoño' };
const POINTS = [100, 60, 30];

/** Mientras el personaje vuelve (se perdió la GPU): su silueta. */
const HeroWait = () => <div className="wt-wait" aria-hidden />;

/**
 * Icono de la tarjeta: la misma prenda 3D que se pone el personaje Rocketbox (mismo cuerpo, misma tela y
 * color), sola y con luz de estudio. Mientras el cuerpo no ha llegado, un marcador suave.
 */
function GarmentIcon({ c, who, stage, no3d }: { c: Choice; who: Outfit['who']; stage: WearStage | null; no3d: boolean }) {
  const body = stage?.bodyOf(who) ?? null;
  const key = body ? `${body.id}:${c.item.key}:${c.color ?? ''}` : '';
  const [url, setUrl] = useState<string | undefined>(() => (key ? peekIcon(key) : undefined));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setFailed(false);
    if (!body) { setUrl(undefined); return; }
    const hit = peekIcon(key);
    if (hit) { setUrl(hit); return; }
    setUrl(undefined);
    const slot = slotForLayer(c.item.layer);
    requestIcon(key, body, () => dress3d(body, iconTraits(c.item, c.color, who), { layered: false }).find((g) => g.slot === slot) ?? null, iconView(c.item.key, c.item.slot, c.item.layer))
      .then((u) => live && setUrl(u))
      .catch((e) => { console.warn('[wear] icono', c.item.key, e); if (live) setFailed(true); });
    return () => { live = false; };
  }, [key, body, c, who]);
  if (url) return <img src={url} alt="" draggable={false} className="wt-ico" />;
  if (failed || no3d) return <span className="wt-ico-t">{label(c.item, c.color)}</span>;
  return <div className="wt-ico-w" aria-hidden />;
}

interface Props { season: Season | 'all'; onExit: () => void }

export default function WearThem({ season, onExit }: Props) {
  useCountPlay('find-them', 'Find Them!');
  useGameLang();
  const can = useMemo(() => can3D(), []);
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
  const outfit = outfits[oi] as Outfit;
  const step = outfit.steps[si];
  const wearing: Traits = solved || phase !== 'play' ? (step ? step.after : outfit.steps[outfit.steps.length - 1]?.after ?? outfit.start) : step?.before ?? outfit.start;
  const prompt = step ? sentence(outfit.who, step.item, step.color) : '';
  const choices = useMemo(() => (step ? choicesFor(step, outfit.season, outfit.who, seed + oi * 101 + si * 7) : []), [step, outfit, seed, oi, si]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // personaje 3D realista (Rocketbox + prendas 3D); sus mismos cuerpos hacen los iconos de las tarjetas
  const [real, setReal] = useState<boolean | null>(null);
  const [stage, setStage] = useState<WearStage | null>(null);
  const [heroKey, setHeroKey] = useState(0);
  const [oops, setOops] = useState(0);
  const [pct, setPct] = useState(0);
  /** Cada prenda de esta persona: true si salió al primer intento. */
  const [results, setResults] = useState<boolean[]>([]);
  const focus = solved && step && phase === 'play' ? focusFor(step.item.key, step.item.slot) : 'full';

  // al salir (botón, «atrás» o cambio de página) se callan la voz y los avances pendientes
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); stopSpeaking(); }, []);
  // se lee en voz alta cuando la persona ya está en escena
  const here = real !== null;
  useEffect(() => { if (can && here && phase === 'play' && prompt) say(prompt); }, [can, here, prompt, phase]);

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
      setResults((r) => [...r, tries === 0]);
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
      if (ok) { setSolved(ok.id); setResults((r) => [...r, false]); timer.current = setTimeout(next, 2200); }
    }
  };

  const nextOutfit = () => {
    if (oi + 1 < outfits.length) { setOi(oi + 1); setSi(0); setResults([]); setPhase('play'); }
    else setPhase('end');
  };
  const again = () => { setSeed((Math.random() * 1e9) | 0); setOi(0); setSi(0); setTries(0); setWrong([]); setSolved(null); setResults([]); setStats({ score: 0, streak: 0, best: 0, first: 0 }); setPhase('play'); };

  const meta = SEASON_META[outfit.season];
  const pron = outfit.who === 'woman' ? 'She' : 'He';
  const place = t(meta.en, meta.es);
  if (!can) return <><TopBar onQuit={onExit} quitTestId="wt-quit" /><Trouble onBack={onExit} title={t('This mode needs 3D graphics (WebGL).', 'Este modo necesita gráficos 3D (WebGL).')} text={t('Try another browser or device.', 'Prueba con otro navegador o dispositivo.')} /></>;

  const tone = solved ? (wrong.includes(solved) || tries >= MAX_TRIES ? 'show' : 'ok') : tries > 0 ? 'bad' : 'ask';
  return (
    <div className="wt" data-testid="wt-game">
      <Backdrop season={outfit.season} />
      <TopBar onQuit={onExit} quitTestId="wt-quit" quitLabel={t('Quit', 'Salir')}
        center={phase !== 'end' && <RoundTrack skin="bunting" index={si} total={outfit.steps.length} results={results} testId="wt-track" label={t(`Piece ${si + 1} of ${outfit.steps.length}`, `Prenda ${si + 1} de ${outfit.steps.length}`)} />}
        right={<ScoreTag score={stats.score} streak={stats.streak} scoreTestId="wt-score" streakTestId="wt-streak" />} />
      {phase === 'end' ? (
        <div className="fh-over">
          <EndCard testId="wt-end" stars={starsFor(stats.first, total)} title={t('Everyone is dressed!', '¡Todos están vestidos!')}
            lines={[t(`${stats.score} points · best streak ${stats.best}`, `${stats.score} puntos · mejor racha ${stats.best}`), t(`${stats.first} of ${total} on the first try`, `${stats.first} de ${total} al primer intento`)]}
            actions={<><ToyButton tone="sun" size="xl" onClick={again} testId="wt-again">{t('Play again', 'Jugar otra vez')}</ToyButton><ToyButton onClick={onExit}>{t('Menu', 'Menú')}</ToyButton></>} />
        </div>
      ) : (
        <div className="wt-main">
          <div className="wt-hero" data-zoom={focus !== 'full' || undefined}>
            <svg className="wt-podium" viewBox="0 0 300 74" preserveAspectRatio="none" aria-hidden stroke="#14234f" strokeWidth="4" strokeLinejoin="round">
              <path d="M8 26v22c0 30 284 30 284 0V26z" fill="#c62f3a" /><path d="M46 40v25q17 4 34 6V44zM114 47v26q18 1 36 1V48zM186 47v26q18-1 34-3V44zM254 40v24q22-6 38-16V26q-10 9-38 14z" fill="#fff4dc" strokeWidth="2.500" /><path d="M8 26v22c0 30 284 30 284 0V26z" fill="none" /><ellipse cx="150" cy="25" rx="142" ry="22" fill="#ffc928" /><ellipse cx="150" cy="25" rx="118" ry="16" fill="#fff4dc" strokeWidth="2.500" />
            </svg>
            <RealHero key={heroKey} who={outfit.who} traits={wearing} focus={focus} seed={seed} cheer={solved && phase === 'play' ? `${oi}:${si}` : null} oops={oops}
              label={`${pron} · ${place}`} onState={setReal} onProgress={setPct} onStage={setStage} fallback={<HeroWait />} />
            {real === false && (
              <div className="wt-lost">
                <p>{t('The 3D person could not load.', 'No se pudo cargar la persona 3D.')}</p>
                <ToyButton tone="sun" size="sm" onClick={() => { setReal(null); setPct(0); setHeroKey((k) => k + 1); }}>{t('Try again', 'Reintentar')}</ToyButton>
              </div>
            )}
          </div>
          <div className="wt-side">
            {phase === 'dressed' ? (
              <div className="wt-card" data-testid="wt-dressed">
                <h2 className="ty-h">{t(`${pron} is ready for ${meta.en.toLowerCase()}!`, `¡${outfit.who === 'woman' ? 'Lista' : 'Listo'} para ${SEASON_ES_ART[outfit.season]}!`)}</h2>
                <ul>
                  {outfit.steps.map((s, i) => {
                    const line = sentence(outfit.who, s.item, s.color);
                    return <li key={i}><button type="button" aria-label={t(`Listen: ${line}`, `Escuchar: ${line}`)} onClick={() => say(line)}><Volume2 size={20} strokeWidth={2.75} aria-hidden /></button><span>{line}</span>{results[i] && <AppIcon name="star" size={22} className="wt-star" />}</li>;
                  })}
                </ul>
                <ToyButton tone="sun" size="xl" testId="wt-next" onClick={nextOutfit}>{oi + 1 < outfits.length ? t('Next person', 'Siguiente persona') : t('See my score', 'Ver mi puntaje')}</ToyButton>
              </div>
            ) : step && (
              <>
                <div className="wt-say">
                  <SayCard key={`${oi}-${si}`} skin="ticket" text={prompt} textTestId="wt-sentence" onListen={() => say(prompt)} listenTestId="wt-listen"
                    sub={t(`${meta.en} · Person ${oi + 1} of ${outfits.length}`, `${meta.es} · Persona ${oi + 1} de ${outfits.length}`)} />
                  <button type="button" className="ty-round" aria-pressed={words} aria-label={t('Show words on the clothes', 'Mostrar palabras en las prendas')} title={t('Show words', 'Mostrar palabras')} data-testid="wt-show-words" onClick={() => setWords((w) => !w)}><span><Type size={24} strokeWidth={3} aria-hidden /></span></button>
                </div>
                <div className="wt-closet" data-testid="wt-choices">
                  {choices.map((c) => {
                    const bad = wrong.includes(c.id);
                    const ok = solved === c.id;
                    return (
                      <div key={c.id} className="wt-peg">
                        <button type="button" onClick={() => pick(c)} disabled={!!solved || bad} data-correct={c.correct ? '1' : undefined} aria-label={label(c.item, c.color)}
                          className={cn('wt-c', ok && 'ok', bad && 'bad', shake === c.id && 'no')}>
                          <span className="wt-g"><GarmentIcon c={c} who={outfit.who} stage={stage} no3d={real === false} /></span>
                          {(words || bad || ok) && <span className="wt-l">{label(c.item, c.color)}</span>}
                          {ok && <span className="ty-tick" aria-hidden><Check size={16} strokeWidth={4} /></span>}
                          {bad && <span className="ty-tick x" aria-hidden><X size={16} strokeWidth={4} /></span>}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p className="wt-tip" data-tone={tone} role="status">
                  {solved
                    ? <span><b>{label(step.item, step.color)}</b> · {step.item.es}{step.color ? ` ${COLOR_ES[step.color]}` : ''}</span>
                    : tries > 0 ? t(`Try again: ${MAX_TRIES - tries} left`, `Intenta otra vez: te quedan ${MAX_TRIES - tries}`) : t('Tap the clothes to dress the person.', 'Toca la prenda para vestir a la persona.')}
                </p>
              </>
            )}
          </div>
        </div>
      )}
      {!here && heroKey === 0 && <div className="wt-load"><LoadingScreen theme="fair" progress={pct} label={t('Opening the wardrobe…', 'Abriendo el armario…')} testId="wt-loading" /></div>}
    </div>
  );
}
