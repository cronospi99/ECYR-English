import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ToyTone = 'sun' | 'go' | 'paper' | 'ink' | 'hint' | 'wood';

/** Botón macizo. Con `to` es un enlace; `studs` le pone los tacos de pieza de construcción. */
export function ToyButton({ tone = 'paper', size = 'md', icon, iconEnd, studs, to, testId, label, disabled, onClick, className, style, data, children }: {
  tone?: ToyTone; size?: 'sm' | 'md' | 'xl'; icon?: ReactNode; iconEnd?: ReactNode; studs?: boolean; to?: string; testId?: string; label?: string;
  disabled?: boolean; onClick?: () => void; className?: string; style?: CSSProperties; /** atributos data-* */ data?: Record<string, string>; children?: ReactNode;
}) {
  const cls = cn('ty-btn', `ty-t-${tone}`, `ty-s-${size}`, studs && 'ty-studs', className);
  const face = <>{studs && <i aria-hidden><b /><b /><b /><b /></i>}<span className="ty-face">{icon}{children !== undefined && <span>{children}</span>}{iconEnd}</span></>;
  const extra = data && Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]));
  return to
    ? <Link to={to} {...extra} data-testid={testId} aria-label={label} onClick={onClick} className={cls} style={style}>{face}</Link>
    : <button type="button" {...extra} data-testid={testId} aria-label={label} disabled={disabled} onClick={onClick} className={cls} style={style}>{face}</button>;
}

/** En un radiogroup, las flechas pasan a la opción siguiente o anterior y la eligen. */
export function radioKeys(e: KeyboardEvent<HTMLElement>) {
  const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!d) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')], at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  const n = all[(at + d + all.length) % all.length]!;
  n.focus(); n.click();
}

export interface ToyChoice<T extends string> {
  id: T; label: ReactNode; testId?: string;
  /** solo en `tag` */ desc?: ReactNode; icon?: ReactNode; /** dibujo 4:3 en lugar del icono */ art?: ReactNode;
  /** solo en `block`: color del cubo */ color?: string;
}
const CUBES = ['#d8432f', '#2b55b0', '#1f7a3d', '#8a4bb5'], TILT = ['-3deg', '2deg', '-1.5deg', '3deg'];

/** Elegir una opción: `block` = cubos de juguete, `tag` = etiquetas de llavero. `role` decide aria-pressed o radio. */
export function ChoiceGroup<T extends string>({ options, value, onChange, variant, label, role = 'pressed', className }: {
  options: readonly ToyChoice<T>[]; value: T; onChange: (v: T) => void; variant: 'block' | 'tag'; label?: string; role?: 'pressed' | 'radio'; className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const radio = role === 'radio';
  return (
    <div ref={ref} role={radio ? 'radiogroup' : 'group'} aria-label={label} onKeyDown={radio ? radioKeys : undefined} className={cn(variant === 'block' ? 'ty-blocks' : 'ty-tags', className)}>
      {options.map((o, i) => {
        const on = o.id === value;
        return (
          <button key={o.id} type="button" data-testid={o.testId} onClick={() => onChange(o.id)} {...(radio ? { role: 'radio', 'aria-checked': on } : { 'aria-pressed': on })}
            className={cn('ty-btn', variant === 'block' ? 'ty-cube' : 'ty-tag')} style={variant === 'block' ? { '--cube': o.color ?? CUBES[i % 4], '--tilt': TILT[i % 4] } as CSSProperties : undefined}>
            <span className="ty-face">
              {variant === 'block' ? <span>{o.label}</span> : (
                <>
                  {(o.art ?? o.icon) && <span className={cn('ty-tag-ico', !!o.art && 'art')} aria-hidden>{o.art ?? o.icon}</span>}
                  <span className="min-w-0"><span className="ty-tag-t">{o.label}</span>{o.desc && <span className="ty-tag-d">{o.desc}</span>}</span>
                </>
              )}
              {on && <span className="ty-tick" aria-hidden><Check size={16} strokeWidth={4} /></span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
