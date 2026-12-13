/* "Find Them!" — difficulty slider shown before a game starts (single player and team host). */
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { diffSpec, STARS, type Stars } from './difficulty';

export interface SliderProps {
  value: Stars;
  onChange: (s: Stars) => void;
  /** People in the crowd at each step (depends on the mode: normal, Unit 9 or Challenge). */
  sizeOf: (s: Stars) => number;
  dark?: boolean;
  testId?: string;
}

const TRACK = 'linear-gradient(90deg,#2fd27a 0%,#9bd84a 28%,#ffd23f 52%,#ff9b3d 76%,#ff5470 100%)';
const CSS = `
.ft-range{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:transparent;cursor:pointer;touch-action:pan-y}
.ft-range:focus{outline:none}
.ft-range::-webkit-slider-runnable-track{height:14px;border-radius:999px;background:${TRACK};box-shadow:inset 0 2px 3px rgba(0,0,0,.18)}
.ft-range::-moz-range-track{height:14px;border-radius:999px;background:${TRACK};box-shadow:inset 0 2px 3px rgba(0,0,0,.18)}
.ft-range::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:34px;height:34px;margin-top:-10px;border-radius:50%;background:#fff;border:4px solid #10204a;box-shadow:0 3px 8px rgba(16,32,74,.35);transition:transform .15s}
.ft-range::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:#fff;border:4px solid #10204a;box-shadow:0 3px 8px rgba(16,32,74,.35)}
.ft-range:active::-webkit-slider-thumb{transform:scale(1.12)}
.ft-range:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px rgba(47,125,240,.45),0 3px 8px rgba(16,32,74,.35)}
@media (prefers-reduced-motion: reduce){.ft-range::-webkit-slider-thumb{transition:none}}
`;

export function DifficultySlider({ value, onChange, sizeOf, dark, testId = 'ft-diff' }: SliderProps) {
  const d = diffSpec(value);
  const n = sizeOf(value);
  const near = Math.round(d.near * 100);
  return (
    <div className={cn('rounded-card p-4 shadow-card', dark ? 'bg-[#10204a] text-white' : 'bg-white text-[#10204a]')} data-testid={testId}>
      <style>{CSS}</style>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[17px] font-black">{t('Difficulty', 'Dificultad')}</h2>
        <p className="text-[15px] font-black" aria-live="polite">
          <span data-testid={`${testId}-label`}>{t(d.en, d.es)}</span>
          <span className="opacity-70"> · <span data-testid={`${testId}-size`}>{n}</span> {t('people', 'personas')}</span>
        </p>
      </div>
      <input
        type="range" min={1} max={5} step={1} value={value} className="ft-range mt-1" data-testid={`${testId}-range`}
        aria-label={t('Difficulty', 'Dificultad')} aria-valuetext={`${t(d.en, d.es)}, ${n} ${t('people', 'personas')}`}
        onChange={(e) => onChange(Number(e.target.value) as Stars)}
      />
      <div className="flex justify-between px-1 text-[12px] font-bold opacity-70" aria-hidden>
        {STARS.map((s) => (
          <button key={s} type="button" tabIndex={-1} onClick={() => onChange(s)} className={cn('min-w-8 text-center', s === value && 'opacity-100 font-black')}>
            {s === 1 ? t('Easy', 'Fácil') : s === 5 ? t('Expert', 'Experto') : s}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] font-semibold opacity-80">
        {t(
          `About ${near}% of the crowd look like the person you are looking for, and more people walk around as you go up.`,
          `Cerca del ${near} % de la multitud se parece a la persona que buscas, y al subir hay más gente caminando.`,
        )}
      </p>
    </div>
  );
}
