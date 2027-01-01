/* Who gets on the raft: seats on the deck, one medallion per group. */
import { useEffect, useState } from 'react';
import { t, tx, useGameLang, type Tx } from '@/lib/gameLang';
import { feedback } from '../feedback';
import { KINDS, total, type Kind, type World } from '../rules';
import { crewName } from '../crew';
import { indexOf, kindOf } from '../roster';
import * as S from '../session';
import { Medallion } from './Art';
import { Btn } from './bits';
import { crewSkill, crewTitleOf } from './crewText';
import { En, Heading, Plate, Why } from './text';

interface Props<W extends World> {
  s: S.Session<W>;
  set: (s: S.Session<W>) => void;
  help: boolean;
  onWord: (w: string) => void;
}

export default function Crossing<W extends World>({ s, set, help, onWord }: Props<W>) {
  const pack = S.packFor(s), rules = S.rules(s), { ui } = pack;
  const lang = useGameLang();
  /** Counts the presses of "not yet": each one lights up who can take the vehicle, for a moment. */
  const [nudge, setNudge] = useState(0);
  useEffect(() => {
    if (!nudge) return;
    const id = setTimeout(() => setNudge(0), 1600);
    return () => clearTimeout(id);
  }, [nudge]);
  const p = s.phase as Extract<S.Phase<W>, { k: 'cross' }>;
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

  const { raftSide } = s.state, people = rules.def.people;
  // the same people as in the scene: both read the play-through
  const riders = S.aboardOf(s).map((id) => ({ id, k: kindOf(id), name: crewName(kindOf(id), indexOf(id)) }));
  /** Who of a group is on this bank; the whole group if nobody is. */
  const here = (k: Kind) => (bank[k] ? S.bankOf(s, k, raftSide) : Array.from({ length: people[k] }, (_, i) => S.idOf(k, i)));
  const view = { state: s.state, rules, difficulty: s.difficulty };
  const order = pack.boarding(view, riders);
  /* the longest text keeps the room, so that nothing below moves when somebody gets on */
  const room = pack.boarding(view, []).say;
  const line = (x: Tx) => (
    <>
      {tx(x)}
      {help && lang === 'en' && <span className="cnd-sub" lang="es">{x[1]}</span>}
    </>
  );
  return (
    <div className="cnd-body cnd-cross">
      <Heading>{tx(raftSide === 0 ? ui.whoGoes : ui.whoReturns)}</Heading>
      <p className="cnd-status">
        {t(`${ui.done[0]}: ${total(s.state.far)}/${total(rules.def.people)} · seats: ${seats} · ${ui.trip[0]}: ${cost} tide${cost > 1 ? 's' : ''}`,
          `${ui.done[1]}: ${total(s.state.far)}/${total(rules.def.people)} · puestos: ${seats} · ${ui.trip[1]}: ${cost} marea${cost > 1 ? 's' : ''}`)}
      </p>
      {/* what to do, and what has just been said: side by side where there is room */}
      <div className="cnd-said">
        <div className={`cnd-order ${order.state}${nudge ? ' nudge' : ''}`} data-testid="boarding">
          <p aria-hidden className="room">{line(room)}</p>
          <p id="cnd-boarding" role="status">{line(order.say)}</p>
        </div>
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
      </div>

      <div className="cnd-deck">
        {Array.from({ length: seats }, (_, n) => {
          const r = riders[n];
          return r ? (
            <button key={n} type="button" className="cnd-seat full" data-seat={r.k} aria-label={t(`Remove ${r.name} from seat ${n + 1}`, `Quitar a ${r.name} del puesto ${n + 1}`)}
              onClick={() => set(S.toggleRider(s, r.k, r.id))}>
              <Medallion kind={r.k} />
              <span>{r.name}</span>
            </button>
          ) : (
            <span key={n} className="cnd-seat"><i aria-hidden>+</i><span>{t('Seat', 'Puesto')} {n + 1}</span></span>
          );
        })}
      </div>

      <div className="cnd-crew" role="group" aria-label={tx(ui.here)}>
        {KINDS.filter((k) => people[k] > 0).map((k) => {
          const waiting = bank[k] - p.load[k];
          const canAdd = waiting > 0 && aboard < seats, who = here(k);
          const free = aboard === 0 && canAdd;
          return (
            <button key={nudge && free ? `${k}-${nudge}` : k} type="button" className={`cnd-token${free ? ' free' : ''}${nudge && free && pack.drives(view, k) ? ' nudge' : ''}`}
              data-kind-person={k} data-waiting={waiting} aria-pressed={p.load[k] > 0}
              disabled={!canAdd && p.load[k] === 0}
              onPointerEnter={(e) => { if (e.pointerType === 'mouse') feedback.emit('hover'); }}
              onClick={() => set(S.toggleRider(s, k, canAdd ? p.load[k] : p.load[k] - 1))}>
              <Medallion kind={k} />
              <strong>{crewTitleOf(k, who, s.mapId)}</strong>
              {bank[k] === 0 ? <small className="away">{tx(pack.elsewhere(raftSide))}</small>
                : <small>{waiting === 0 ? t('on board', 'a bordo') : t(`${waiting} left`, `quedan ${waiting}`)}</small>}
              <small>{crewSkill(k, who.length, s.mapId)}</small>
            </button>
          );
        })}
      </div>

      <div className="cnd-actions">
        <Btn lit={aboard > 0} className={`cnd-go${aboard ? '' : ' wait'}`} data-testid="cross" aria-disabled={aboard === 0} aria-describedby="cnd-boarding" silent
          onClick={() => {
            if (aboard) return set(S.depart(s));
            feedback.emit('jam');
            setNudge((n) => n + 1);
          }}>
          {tx(raftSide === 0 ? ui.go : ui.return)} ({aboard}/{seats})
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
