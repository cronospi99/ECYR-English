/* The card that opens after each country: flag and name, where it landed on the route (green, yellow or gray), the
   English challenge that the teacher marks for the student and, next to it, the country's facts (see ./Info.tsx). */
import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { sfx, sfxEnabled } from '@/features/events/audio';
import { Confetti } from '@/features/events/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import type { Mark } from './game';
import type { World } from './graph';
import { AppIcon } from '@/components/icons';
import { CardHead, DataGrid, Famous, FoodWeather, FunFact, Neighbours, Sentence, useCountryInfo } from './Info';
import { FOCUS_ICON, type Challenge } from './language';

export const ROUTE_POINTS: Record<'green' | 'yellow' | 'gray', number> = { green: 3, yellow: 1, gray: 0 };
export const CHALLENGE_POINTS = 2;

const RIBBON: Record<'green' | 'yellow' | 'gray', [string, string, string]> = {
  green: ['✓', 'Best route!', '¡Ruta óptima!'],
  yellow: ['↝', 'Connected, longer way', 'Conectado, ruta más larga'],
  gray: ['✕', 'Not connected yet', 'Aún sin conectar'],
};

function Prompt({ text }: { text: string }) {
  const parts = text.split('___');
  return <>{parts.map((p, i) => <span key={i}>{p}{i < parts.length - 1 && <span className="blank" aria-label="blank">&nbsp;?&nbsp;</span>}</span>)}</>;
}

export interface CardProps {
  world: World;
  /** Countries whose names the class has already seen (the others stay secret among the neighbours). */
  known: ReadonlySet<string> | 'all';
  code: string;
  name: string;
  mark: Mark;
  student: string | null;
  fact: string | null;
  challenge: Challenge | null;
  won: boolean;
  onChallenge: (correct: boolean) => void;
  onNext: () => void;
}

export function CountryCard({ world, known, code, name, mark, student, fact, challenge, won, onChallenge, onNext }: CardProps) {
  const m: 'green' | 'yellow' | 'gray' = mark === 'green' || mark === 'yellow' ? mark : 'gray';
  const info = useCountryInfo(code);
  const [picked, setPicked] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const [judged, setJudged] = useState<boolean | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const done = !challenge || judged !== null;
  const pts = ROUTE_POINTS[m] + (judged ? CHALLENGE_POINTS : 0);

  useEffect(() => { if (sfxEnabled()) sfx(m === 'green' ? 'mark' : m === 'yellow' ? 'pop' : 'reject'); }, [m]);
  useEffect(() => { if (done) next.current?.focus({ preventScroll: true }); }, [done]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && done) onNext(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [done, onNext]);

  const judge = (ok: boolean) => {
    if (judged !== null) return;
    setJudged(ok);
    setShown(true);
    onChallenge(ok);
    if (sfxEnabled()) sfx(ok ? 'win' : 'reject');
  };
  const choose = (o: string) => { if (picked || !challenge) return; setPicked(o); judge(o === challenge.answer); };

  return (
    <div className="bx-ov bx-cardov" role="dialog" aria-modal="true" aria-labelledby="bx-cn" data-testid="bh-card" data-mark={m} data-code={code}>
      <div className="dim" />
      {m === 'green' && <div className="rays" aria-hidden />}
      <div className="in">
        <div className="bx-card bx-cc">
          <CardHead name={name} info={info} id="bx-cn" sub={student ? t(`said by ${student}`, `lo dijo ${student}`) : null}>
            <span className={cn('bx-ribbon', m)} data-testid="bh-ribbon"><span aria-hidden>{RIBBON[m][0]}</span>{t(RIBBON[m][1], RIBBON[m][2])}{student && ROUTE_POINTS[m] > 0 && <span> +{ROUTE_POINTS[m]}</span>}</span>
          </CardHead>

          <div className="bx-col turn">
            {challenge ? (
              <div className="bx-ch" data-testid="bh-challenge" data-kind={challenge.kind}>
                <span className="tag">{challenge.focus.map((f) => <AppIcon key={f} name={FOCUS_ICON[f]} variant="toon" style={{ color: 'var(--yellow)', marginRight: 4 }} />)} {challenge.label}</span>
                <div className="pr"><Prompt text={challenge.prompt} /></div>
                {challenge.kind === 'choice' && challenge.options && (
                  <div className="bx-opts">
                    {challenge.options.map((o) => {
                      const right = picked !== null && o === challenge.answer;
                      const wrong = picked === o && o !== challenge.answer;
                      return (
                        <button key={o} type="button" disabled={picked !== null} onClick={() => choose(o)} data-testid="bh-opt"
                          className={cn('bx-opt', o.length >= 12 && 'long', right && 'right', wrong && 'wrong', picked !== null && !right && !wrong && 'faded')}>{o}</button>
                      );
                    })}
                  </div>
                )}
                {challenge.kind === 'say' && !shown && judged === null && (
                  <button type="button" className="ev-btn ghost" onClick={() => setShown(true)} data-testid="bh-show-example">{t('Show an example', 'Mostrar un ejemplo')}</button>
                )}
                {shown && (
                  <div className="bx-ex">
                    <span style={{ flex: 1 }}>{challenge.example}</span>
                    <button type="button" className="bx-say dark round" onClick={() => speak(challenge.example)} aria-label={t('Listen', 'Escuchar')}><Volume2 size={20} aria-hidden /></button>
                  </div>
                )}
                {shown && <p className="bx-tip">{challenge.tip}</p>}
                {challenge.kind === 'say' && judged === null && (
                  <div className="bx-judge">
                    <button type="button" className="ev-btn bx-ev-green" onClick={() => judge(true)} data-testid="bh-judge-yes">✓ {t('Good!', '¡Bien!')}</button>
                    <button type="button" className="ev-btn red" onClick={() => judge(false)} data-testid="bh-judge-no">✕ {t('Not yet', 'Todavía no')}</button>
                  </div>
                )}
              </div>
            ) : null}
            <div className="bx-next">
              {student && done && pts > 0 && <span className="bx-plus" data-testid="bh-plus">+{pts} {student}</span>}
              {!done && <span className="bx-small">{challenge?.kind === 'choice' ? t('Touch the answer the student says.', 'Toca la respuesta que diga el estudiante.') : t('Listen to the student, then mark it.', 'Escucha al estudiante y márcalo.')}</span>}
              <button ref={next} type="button" className={cn('ev-btn', done ? 'red' : 'ghost')} onClick={onNext} data-testid="bh-next">
                {won ? t('See the result', 'Ver el resultado') : done ? t('Next turn', 'Siguiente turno') : t('Skip', 'Saltar')}
              </button>
            </div>
          </div>

          <div className="bx-col info">
            {info && <DataGrid info={info} />}
            {fact && <FunFact facts={[fact]} />}
            {info && <Famous info={info} />}
            <FoodWeather code={code} />
            <Neighbours world={world} code={code} known={known} />
            {info && <Sentence name={name} info={info} />}
          </div>
        </div>
      </div>
      {judged && <Confetti count={45} seconds={2} burst />}
    </div>
  );
}
