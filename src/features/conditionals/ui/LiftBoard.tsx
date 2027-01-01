/* What the Pressure Lift shows and the river does not: the scale between cabin and
   tank with the hold of the brake on it, doors, brake, lever and what everybody
   weighs. It only reports the board: it never says how a ride would end. */
import { t, tx } from '@/lib/gameLang';
import { crewName } from '../crew';
import { balanceOf, brakeOf, circuitsOf, doorsOf, leverOf, missingOf, tankOf, weightsOf, type LiftSession } from '../maps/lift-console';
import { Medallion } from './Art';

const R = 62;
const point = (angle: number, r: number) => [80 + r * Math.sin(angle), 78 - r * Math.cos(angle)] as const;

/** The needle leans to the heavier side; the red marks are as far as the brake can hold. */
function Scale({ cabin, tank, limit }: { cabin: number; tank: number; limit: number }) {
  const diff = tank - cabin, full = Math.max(8, Math.abs(diff), limit + 1);
  const angle = (v: number) => (v / full) * 1.25;
  const [ax, ay] = point(-1.25, R), [bx, by] = point(1.25, R);
  return (
    <svg className="cnd-lift-dial" viewBox="0 0 160 92" role="img"
      aria-label={t(`Cabin ${cabin}, tank ${tank}. The brake holds a difference of ${limit}.`, `Cabina ${cabin}, tanque ${tank}. El freno aguanta una diferencia de ${limit}.`)}>
      <path d={`M${ax} ${ay}A${R} ${R} 0 0 1 ${bx} ${by}`} className="arc" />
      {Array.from({ length: full * 2 + 1 }, (_, i) => {
        const [x1, y1] = point(angle(i - full), R - (i === full ? 11 : 6)), [x2, y2] = point(angle(i - full), R);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className="tick" />;
      })}
      {[-limit, limit].map((v) => {
        const [x1, y1] = point(angle(v), R - 14), [x2, y2] = point(angle(v), R + 7);
        return <line key={v} x1={x1} y1={y1} x2={x2} y2={y2} className="hold" />;
      })}
      <g className="needle" style={{ transform: `rotate(${angle(diff)}rad)` }}><path d="M77 78L80 22L83 78Z" /></g>
      <circle cx="80" cy="78" r="7" className="pin" />
    </svg>
  );
}

const LEVEL = { empty: ['empty', 'vacío'], half: ['half full', 'a medias'], full: ['full', 'lleno'] } as const;

/** Cabin against tank. `strip`: the slim one that stays in sight while choosing who rides. */
export function LiftScale({ s, strip }: { s: LiftSession; strip?: boolean }) {
  const b = balanceOf(s), tank = tankOf(s);
  return (
    <div className={`cnd-lift-scale${strip ? ' strip' : ''}`}>
      <p><span>{t('Cabin', 'Cabina')}</span><b data-testid="cabin-weight">{b.cabin}</b><small>{b.aboard}/{b.seats} {t('aboard', 'dentro')}</small></p>
      <Scale cabin={b.cabin} tank={b.tank} limit={b.limit} />
      <p><span>{t('Tank', 'Tanque')}</span><b data-testid="tank-weight">{b.tank}</b><small>{tx(LEVEL[tank.level])}</small></p>
      {strip && <p className="hold"><span>{t('Brake', 'Freno')}</span><b>{b.limit}</b><small>{t('holds', 'aguanta')}</small></p>}
    </div>
  );
}

export default function LiftBoard({ s }: { s: LiftSession }) {
  const brake = brakeOf(s), power = circuitsOf(s), doors = doorsOf(s), lever = leverOf(s);
  const people = weightsOf(s);
  const keepers = lever ? people.filter((p) => p.kind === lever.group) : [];
  const names = keepers.map((p) => crewName(p.kind, p.index)).join(t(' & ', ' y '));
  const missing = s.phase.k === 'plan' && !s.state.raftSide ? missingOf(s) : [];
  const shut = (d: 'open' | 'closed') => (d === 'open' ? t('open', 'abiertas') : t('closed', 'cerradas'));
  const BRAKE = { rusted: t('rusted', 'oxidado'), worn: t('worn', 'gastado'), tight: t('tight', 'ajustado') };
  return (
    <section className="cnd-lift" aria-label={t('Lift gauges', 'Medidores del ascensor')} data-testid="lift-board">
      {s.phase.k !== 'cross' && <LiftScale s={s} />}
      <ul className="cnd-lift-state">
        <li className="wide">
          {t(`The brake holds a difference of ${brake.limit}`, `El freno aguanta una diferencia de ${brake.limit}`)}
          {' · '}{BRAKE[brake.state]}{' · '}{brake.powered ? t('with current', 'con corriente') : t('no current', 'sin corriente')}
        </li>
        <li data-on={doors.top === 'open'}>{t('Top doors', 'Puertas de arriba')}: {shut(doors.top)}</li>
        <li data-on={doors.bottom === 'open'}>{t('Bottom doors', 'Puertas de abajo')}: {shut(doors.bottom)}</li>
        <li data-on={power.pump}>{t('Pump', 'Bomba')}</li>
        <li data-on={power.brake}>{t('Brake current', 'Freno eléctrico')}</li>
        <li data-on={power.light}>{t('Lights', 'Luces')}</li>
        {lever && (
          <li className="wide" data-on={lever.needed && lever.staffed}>
            {t('Lever', 'Palanca')}: {!lever.needed ? t('nobody left to lower', 'no queda nadie por bajar')
              : keepers.length > 1 ? t(`${names}: one of them must stay at it`, `${names}: uno de ellos debe quedarse en ella`) : t(`${names} must stay at it`, `${names} debe quedarse en ella`)}
          </li>
        )}
      </ul>
      <ul className="cnd-lift-people" aria-label={t('Weights', 'Pesos')}>
        {people.map((p) => (
          <li key={p.id} data-floor={p.floor} data-aboard={p.aboard} data-person={p.id}>
            <Medallion kind={p.kind} />
            <span>{crewName(p.kind, p.index)}</span>
            <b>{p.weight}</b>
            <small>{p.aboard ? t('cabin', 'cabina') : p.floor === 'deck' ? t('upstairs', 'arriba') : t('lobby', 'abajo')}</small>
          </li>
        ))}
      </ul>
      {missing.length > 0 && (
        <ul className="cnd-lift-missing">{missing.map((m) => <li key={m.id}>{tx([m.line.en, m.line.es])}</li>)}</ul>
      )}
    </section>
  );
}
