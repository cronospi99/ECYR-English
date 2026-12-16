/**
 * Find Them! · Realistic people (beta). Prueba de concepto con personajes Microsoft Rocketbox animados en una
 * plaza 3D en tiempo real. El motor (three/webgpu + modelos) se descarga solo al entrar a jugar.
 * No da XP todavía: es una prueba de los personajes, no un modo nuevo del plan.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { GameStage, FullscreenButton, glass } from '@/components/game/GameStage';
import { Page } from '@/components/ui/Page';
import { GameLangToggle } from '@/components/GameLangToggle';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { can3D, isMobile, reducedMotion } from '@/features/whereisit/gfx/support';
import type { PlazaScene, Who } from './scene';

interface Prompt { who: Who; en: string; es: string }
const PROMPTS: Prompt[] = [
  { who: 'police-male-01', en: 'Find the police officer.', es: 'Encuentra al policía.' },
  { who: 'police-male-01', en: 'Who is walking around the fountain?', es: '¿Quién camina alrededor de la fuente?' },
  { who: 'medical-female-01', en: 'Find the doctor.', es: 'Encuentra a la doctora.' },
  { who: 'medical-female-01', en: 'Who is talking?', es: '¿Quién está hablando?' },
  { who: 'female-adult-01', en: 'Find the woman who is waving.', es: 'Encuentra a la mujer que saluda.' },
  { who: 'male-adult-01', en: 'Find the man who is sitting on the bench.', es: 'Encuentra al hombre sentado en la banca.' },
  { who: 'male-adult-01', en: 'Who is sitting down?', es: '¿Quién está sentado?' },
];
const NAME: Record<Who, string> = {
  'police-male-01': 'the police officer',
  'medical-female-01': 'the doctor',
  'female-adult-01': 'the woman',
  'male-adult-01': 'the man',
};
const ROUNDS = 6;

function makeRounds(): Prompt[] {
  // cada personaje al menos una vez, el resto al azar, sin repetir frase
  const pool = [...PROMPTS].sort(() => Math.random() - 0.5);
  const firsts = new Map<Who, Prompt>();
  for (const p of pool) if (!firsts.has(p.who)) firsts.set(p.who, p);
  const rest = pool.filter((p) => ![...firsts.values()].includes(p));
  return [...firsts.values(), ...rest].slice(0, ROUNDS).sort(() => Math.random() - 0.5);
}

const params = () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');

/** Móvil modesto (o ?lite=1): modelos LOD1 con texturas a 512, sin sombras dinámicas. */
function wantLite(): boolean {
  const q = params();
  if (q.get('lite') === '1') return true;
  if (q.get('lite') === '0') return false;
  const nav = navigator as Navigator & { deviceMemory?: number };
  return isMobile() && ((nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4);
}

const say = (s: string) => { try { speak(s, { rate: 0.9 }); } catch { /* sin voz */ } };

declare global {
  interface Window {
    __ecyrRocketbox?: { scene: PlazaScene };
    /** Para pruebas: motores creados/liberados y estado de la caché de modelos (sigue disponible tras salir). */
    __ecyrRocketboxDebug?: { counts: () => { created: number; disposed: number }; cache: () => { entries: number; refs: number; ktx2: boolean } };
  }
}

export default function RealisticPage() {
  useGameLang();
  const [playing, setPlaying] = useState(false);
  const ok3D = can3D();
  return (
    <Page title="Find Them! · Realistic people" actions={<GameLangToggle dark={false} />}>
      <div className="mx-auto flex max-w-[720px] flex-col gap-4 pb-10" data-testid="rb-menu">
        <section className="rounded-card bg-[#10204a] p-5 text-white shadow-card">
          <p className="text-[13px] font-black uppercase tracking-wider text-[#ffd23f]">Beta</p>
          <h1 className="text-[26px] font-black leading-tight">{t('Realistic people', 'Personajes realistas')}</h1>
          <p className="mt-1 text-[15px] opacity-85">
            {t('Listen, look at the people in the square and tap the right person.', 'Escucha, mira a las personas de la plaza y toca a la correcta.')}
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-[14px]">
            {['police officer', 'doctor', 'waving', 'sitting on the bench'].map((w) => (
              <li key={w} className="rounded-xl bg-white/10 px-3 py-2 font-bold">{w}</li>
            ))}
          </ul>
        </section>
        {ok3D ? (
          <button type="button" data-testid="rb-start" onClick={() => setPlaying(true)}
            className="h-14 w-full rounded-2xl bg-[#ffd23f] text-[20px] font-black text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5">
            {t('Play', 'Jugar')}
          </button>
        ) : (
          <p className="rounded-card bg-[var(--card)] p-4 text-[15px] text-[var(--label)]">
            {t('This device cannot show 3D scenes. Try the classic Find Them! modes.', 'Este dispositivo no puede mostrar escenas 3D. Prueba los modos clásicos de Find Them!.')}
          </p>
        )}
        <p className="text-[12px] text-[var(--label-secondary,#6b7280)]">
          {t('3D people: Microsoft Rocketbox (MIT licence).', 'Personas 3D: Microsoft Rocketbox (licencia MIT).')}
        </p>
      </div>
      {playing && <Stage onExit={() => setPlaying(false)} />}
    </Page>
  );
}

function Stage({ onExit }: { onExit: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PlazaScene | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorDetail, setErrorDetail] = useState('');
  const [rounds, setRounds] = useState<Prompt[]>(makeRounds);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [missed, setMissed] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [stats, setStats] = useState<string>('');
  const showStats = params().get('stats') === '1';
  const done = idx >= rounds.length;
  const prompt = rounds[Math.min(idx, rounds.length - 1)];
  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    let s: PlazaScene | null = null;
    (async () => {
      try {
        const mod = await import('./scene');
        const q = params();
        s = await mod.PlazaScene.create({
          lite: wantLite(),
          reducedMotion: reducedMotion(),
          forceWebGL: q.get('webgl') === '1',
          adaptive: q.get('adaptive') !== '0',
          onProgress: (f) => alive && setProgress(f),
        });
        if (!alive) { s.dispose(); return; }
        sceneRef.current = s;
        if (host.current) s.attach(host.current);
        window.__ecyrRocketbox = { scene: s };
        window.__ecyrRocketboxDebug = { counts: mod.engineCounts, cache: mod.cacheStats };
        setStatus('ready');
      } catch (e) {
        if (alive) {
          console.warn('[rocketbox] no se pudo iniciar la escena 3D', e);
          setErrorDetail(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
          setStatus('error');
        }
      }
    })();
    return () => {
      alive = false;
      stopSpeaking();
      sceneRef.current = null;
      s?.dispose();
      delete window.__ecyrRocketbox;
    };
  }, []);

  useEffect(() => {
    if (!showStats || status !== 'ready') return;
    const id = window.setInterval(() => {
      const st = sceneRef.current?.stats();
      if (st) setStats(`${st.backend}${st.lite ? ' lite' : ''}${st.adaptiveLite ? ' →LOD1' : ''} · ${st.fps} fps · ${st.drawCalls} draws · ${st.triangles} tris · chars ${st.charDrawCalls}/${st.charTriangles}`);
    }, 1000);
    return () => window.clearInterval(id);
  }, [showStats, status]);

  useEffect(() => {
    if (status === 'ready' && !done) say(prompt.en);
  }, [status, idx, done, prompt]);

  const onTap = useCallback((e: React.PointerEvent) => {
    const s = sceneRef.current;
    if (!s || done || busy.current) return;
    const who = s.pick(e.clientX, e.clientY);
    if (!who) return;
    if (who === prompt.who) {
      busy.current = true;
      s.celebrate(who);
      if (!missed) setScore((n) => n + 1);
      const text = `Yes! That's ${NAME[who]}.`;
      setMsg({ ok: true, text });
      say(text);
      window.setTimeout(() => { busy.current = false; setMsg(null); setMissed(false); setIdx((i) => i + 1); }, 2300);
    } else {
      s.surprise(who);
      setMissed(true);
      const text = `No, that's ${NAME[who]}. Try again.`;
      setMsg({ ok: false, text });
      say(text);
    }
  }, [done, missed, prompt]);

  const again = () => { setRounds(makeRounds()); setIdx(0); setScore(0); setMissed(false); setMsg(null); };

  return (
    <GameStage className="bg-[#0b1736]" testId="rb-stage">
      <div ref={host} className="absolute inset-0" onPointerDown={onTap} data-testid="rb-canvas" />
      {status === 'loading' && (
        <div className="absolute inset-0 grid place-items-center bg-[#0b1736]" data-testid="rb-loading">
          <div className="w-[min(320px,80vw)] text-center">
            <p className="text-[18px] font-black">{t('Getting the people ready…', 'Preparando a las personas…')}</p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
              <div className="h-full rounded-full bg-[#ffd23f] transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-2 text-[13px] opacity-75">{Math.round(progress * 100)}%</p>
          </div>
        </div>
      )}
      {status === 'error' && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center" data-testid="rb-error">
          <div>
            <p className="text-[18px] font-black">{t('The 3D scene could not start on this device.', 'La escena 3D no pudo iniciar en este dispositivo.')}</p>
            <button type="button" onClick={onExit} className="mt-4 h-12 rounded-2xl bg-white px-6 font-black text-[#10204a]">{t('Back', 'Volver')}</button>
            {showStats && errorDetail && <p className="mt-3 max-w-[520px] font-mono text-[12px] opacity-80" data-testid="rb-error-detail">{errorDetail}</p>}
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        <button type="button" onClick={onExit} aria-label={t('Exit', 'Salir')} data-testid="rb-exit"
          className={cn('pointer-events-auto grid h-10 w-10 place-items-center rounded-full', glass)}><X size={20} /></button>
        {status === 'ready' && !done && (
          <div className={cn('pointer-events-auto flex max-w-[min(640px,calc(100%-120px))] items-center gap-2 rounded-2xl px-3 py-2', glass)} data-testid="rb-prompt" data-target={prompt.who}>
            <button type="button" onClick={() => say(prompt.en)} aria-label={t('Listen again', 'Escuchar otra vez')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15"><Volume2 size={18} /></button>
            <div>
              <p className="text-[17px] font-black leading-tight sm:text-[19px]">{prompt.en}</p>
              <p className="text-[12px] opacity-75">{t(`${idx + 1} of ${rounds.length}`, `${prompt.es} · ${idx + 1} de ${rounds.length}`)}</p>
            </div>
          </div>
        )}
        <div className="pointer-events-auto flex items-center gap-2">
          <span className={cn('rounded-full px-3 py-2 text-[15px] font-black', glass)} data-testid="rb-score">★ {score}</span>
          <FullscreenButton />
        </div>
      </div>
      {msg && (
        <div aria-live="polite" data-testid="rb-msg" className={cn('pointer-events-none absolute inset-x-0 bottom-0 mx-auto mb-6 w-fit rounded-2xl px-5 py-3 text-[18px] font-black shadow-lg', msg.ok ? 'bg-[#2fbf71] text-white' : 'bg-white text-[#10204a]')}
          style={{ marginBottom: 'max(24px, env(safe-area-inset-bottom))' }}>
          {msg.text}
        </div>
      )}
      {status === 'ready' && done && (
        <div className="absolute inset-0 grid place-items-center bg-black/40 p-6" data-testid="rb-done">
          <div className="w-[min(360px,90vw)] rounded-[26px] bg-white p-6 text-center text-[#10204a] shadow-2xl">
            <p className="text-[24px] font-black">{t(`You found ${score} of ${rounds.length}!`, `¡Encontraste ${score} de ${rounds.length}!`)}</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" onClick={again} className="h-12 rounded-2xl bg-[#ffd23f] font-black shadow-[0_4px_0_#c79a00]">{t('Play again', 'Jugar otra vez')}</button>
              <button type="button" onClick={onExit} className="h-12 rounded-2xl bg-black/8 font-black">{t('Back', 'Volver')}</button>
            </div>
          </div>
        </div>
      )}
      {showStats && stats && (
        <div className="pointer-events-none absolute bottom-2 left-2 rounded-lg bg-black/60 px-2 py-1 font-mono text-[11px]" data-testid="rb-stats">{stats}</div>
      )}
    </GameStage>
  );
}
