/* Who gets on the raft: seats on the deck, one medallion per group. */
import { t, tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { KINDS, total } from '../rules';
import { crewName } from '../crew';
import * as S from '../session';
import { Medallion } from './Art';
import { Btn } from './bits';
import { crewSkill, crewTitle } from './crewText';
import { En, Heading, Plate, Why } from './text';

interface Props {
  s: S.Session;
  set: (s: S.Session) => void;
  help: boolean;
  onWord: (w: string) => void;
}

export default function Crossing({ s, set, help, onWord }: Props) {
  const rules = S.rules(s);
  const p = s.phase as Extract<S.Phase, { k: 'cross' }>;
  const bank = rules.here(s.state);
  const seats = rules.seats(s.state);
  const cost = rules.tripCost(s.state);
  const aboard = total(p.load);
  const hint = S.hint(s);

  if (p.prompt) {
    const q = p.prompt;
    return (
      <div className="cnd-body">
        <Heading>{t('New situation: complete the sentence', 'Situación nueva: completa la oración')}</Heading>
        <p className="cnd-sentence"><En text={q.frame.en} onWord={onWord} /></p>
        {help && <p className="cnd-sub">{q.frame.es}</p>}
        <Why why={q.why} />
        <div className="cnd-rack">
          {q.cards.map((c, i) => <Plate key={c.line.en} n={i + 1} help={false} data-kind={c.kind} line={c.line} onClick={() => set(S.answerTrip(s, i))} />)}
        </div>
      </div>
    );
  }

  const { far, raftSide } = s.state, people = rules.def.people;
  // the same people as in the scene (ui/scenePeople.ts): the first `far` of each group are across, and the last of them come back
  const riders = KINDS.flatMap((k) => Array.from({ length: p.load[k] }, (_, i) => ({ k, i, name: crewName(k, far[k] - (raftSide ? p.load[k] : 0) + i) })));
  /** Who of a group is on this bank; the whole group if nobody is. */
  const here = (k: (typeof KINDS)[number]): [number, number] => (!bank[k] ? [0, people[k]] : raftSide ? [0, far[k]] : [far[k], people[k]]);
  return (
    <div className="cnd-body cnd-cross">
      <Heading>{s.state.raftSide === 0 ? t('Who crosses?', '¿Quién cruza?') : t('Who goes back?', '¿Quién vuelve?')}</Heading>
      <p className="cnd-status">
        {t(`Far bank: ${total(s.state.far)}/${total(rules.def.people)} · seats: ${seats} · this crossing: ${cost} tide${cost > 1 ? 's' : ''}`,
          `Otra orilla: ${total(s.state.far)}/${total(rules.def.people)} · puestos: ${seats} · este viaje: ${cost} marea${cost > 1 ? 's' : ''}`)}
      </p>
      {(p.message || p.note || hint) && (
        <div className="cnd-news">
          {p.message && (
            <p className="cnd-sentence cnd-small">
              <En text={p.message.en} onWord={onWord} />
              {help && <span className="cnd-sub" lang="es">{p.message.es}</span>}
            </p>
          )}
          {p.note && <p className="cnd-why" role="status">{tx(p.note)}</p>}
          {hint && <p className="cnd-tip" data-testid="hint"><En text={hint.en} onWord={onWord} />{help && <span className="cnd-sub" lang="es">{hint.es}</span>}</p>}
        </div>
      )}

      <div className="cnd-deck">
        {Array.from({ length: seats }, (_, n) => {
          const r = riders[n];
          return r ? (
            <button key={n} type="button" className="cnd-seat full" data-seat={r.k} aria-label={t(`Remove ${r.name} from seat ${n + 1}`, `Quitar a ${r.name} del puesto ${n + 1}`)}
              onClick={() => set(S.toggleRider(s, r.k, r.i))}>
              <Medallion kind={r.k} />
              <span>{r.name}</span>
            </button>
          ) : (
            <span key={n} className="cnd-seat"><i aria-hidden>+</i><span>{t('Seat', 'Puesto')} {n + 1}</span></span>
          );
        })}
      </div>

      <div className="cnd-crew" role="group" aria-label={t('People on this bank', 'Personas en esta orilla')}>
        {KINDS.filter((k) => people[k] > 0).map((k) => {
          const waiting = bank[k] - p.load[k];
          const canAdd = waiting > 0 && aboard < seats, [from, to] = here(k);
          return (
            <button key={k} type="button" className="cnd-token" data-kind-person={k} data-waiting={waiting} aria-pressed={p.load[k] > 0}
              disabled={!canAdd && p.load[k] === 0}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}
              onClick={() => set(S.toggleRider(s, k, canAdd ? p.load[k] : p.load[k] - 1))}>
              <Medallion kind={k} />
              <strong>{crewTitle(k, from, to)}</strong>
              <small>{t(`${waiting} left`, `quedan ${waiting}`)}</small>
              <small>{crewSkill(k, to - from)}</small>
            </button>
          );
        })}
      </div>

      <div className="cnd-actions">
        <Btn lit className="cnd-go" data-testid="cross" disabled={aboard === 0} silent onClick={() => set(S.cross(s))}>
          {s.state.raftSide === 0 ? t('Cross', 'Cruzar') : t('Go back', 'Volver a cruzar')} ({aboard}/{seats})
        </Btn>
        {rules.def.undoTrips && (
          <Btn data-testid="undo" disabled={!S.canUndoTrip(s)} onClick={() => set(S.undoTrip(s))}>{t('Undo last trip', 'Deshacer viaje')}</Btn>
        )}
        {S.canRush(s) && <Btn data-testid="rush" onClick={() => set(S.rush(s))}>{t('Let them finish', 'Que terminen solos')}</Btn>}
        {S.canRecall(s) && (
          <Btn className="cnd-recall" data-testid="recall" onClick={() => set(S.recall(s))}>{t('Call everyone back (you get the crossing tides back)', 'Traer a todos de vuelta (recuperas las mareas del cruce)')}</Btn>
        )}
        {rules.inPreparation(s.state) && <Btn data-testid="prepare" onClick={() => set(S.backToPlan(s))}>{t('Prepare more', 'Seguir preparando')}</Btn>}
      </div>
    </div>
  );
}
