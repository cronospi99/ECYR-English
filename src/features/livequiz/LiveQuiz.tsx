/* Live class quiz by teams (QR): the projector shows the question, the countdown and the ranking; each team
   taps one of the coloured answers on its phone (faster right answers score more). Questions are the
   end-of-unit tests of the level books, used as they are. Pure rules live in team.ts. */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Page } from '@/components/ui/Page';
import { cn } from '@/lib/cn';
import { relayConfigured } from '@/lib/relay';
import { loadLevel } from '@/content/levels';
import { TeacherGate, NoRelay, Seg, TeamHostShell, useLive, useTeamHost, type PhoneCtx } from '../teamplay/ui';
import type { Pub } from '../teamplay/live';
import { DEFAULT_QUIZ, QUIZ_LEVELS, setFromParams, bookOf, hasBook, liveQuizGame, pool, putBook, type QuizAns, type QuizQ, type QuizSet } from './team';

export const QUIZ_SLUG = 'live-quiz';
export const QUIZ_TITLE = 'Live Quiz';

/** Answer tiles: colour + shape + letter, so colour is never the only cue. */
const TILES = [
  { bg: 'bg-[#e8384f]', ring: 'ring-[#e8384f]', shape: '▲', letter: 'A' },
  { bg: 'bg-[#2f7df0]', ring: 'ring-[#2f7df0]', shape: '◆', letter: 'B' },
  { bg: 'bg-[#e6a700]', ring: 'ring-[#e6a700]', shape: '●', letter: 'C' },
  { bg: 'bg-[#1f9d55]', ring: 'ring-[#1f9d55]', shape: '■', letter: 'D' },
  { bg: 'bg-[#8a4de8]', ring: 'ring-[#8a4de8]', shape: '★', letter: 'E' },
  { bg: 'bg-[#0f9fb0]', ring: 'ring-[#0f9fb0]', shape: '⬟', letter: 'F' },
] as const;
const tile = (i: number) => TILES[i % TILES.length]!;
type Rev = { answer: number; explain: string | null } | null;

function Options({ q, right, mine, big, onPick, disabled }: { q: QuizQ; right?: number; mine?: number | null; big?: boolean; onPick?: (i: number) => void; disabled?: boolean }) {
  const revealed = right != null && right >= 0;
  return (
    <ul className={cn('grid gap-3', q.options.length > 2 ? 'sm:grid-cols-2' : '')} data-testid="lq-options">
      {q.options.map((o, i) => {
        const t = tile(i);
        const isRight = revealed && i === right;
        const dim = revealed && !isRight;
        const body = (
          <>
            <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/25 text-[18px]">{t.shape}</span>
            <span className="min-w-0 flex-1 text-left">
              <span className="sr-only">{t.letter}. </span>{o}
            </span>
            {isRight && <span className="rounded-lg bg-white px-2 py-0.5 text-[13px] font-black text-[#0a5a2c]">✓ Right</span>}
            {mine === i && !isRight && revealed && <span className="rounded-lg bg-black/25 px-2 py-0.5 text-[13px] font-black">Your answer</span>}
          </>
        );
        const cls = cn(
          'flex w-full items-center gap-3 rounded-2xl px-4 font-extrabold text-white shadow-[0_4px_0_rgba(0,0,0,.22)] transition-[opacity,transform] motion-reduce:transition-none',
          t.bg, big ? 'min-h-[84px] py-3 text-[24px]' : 'min-h-[64px] py-2.5 text-[19px]',
          dim && 'opacity-35', isRight && 'ring-4 ring-offset-2 ring-white',
          mine === i && !revealed && 'ring-4 ring-offset-2 ring-[#10204a]',
        );
        return (
          <li key={i}>
            {onPick
              ? <button type="button" data-testid={`lq-opt-${i}`} disabled={disabled} onClick={() => onPick(i)} className={cn(cls, 'active:scale-[.98] disabled:cursor-default')}>{body}</button>
              : <div className={cls} data-testid={`lq-opt-${i}`}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

const Meta = ({ q }: { q: QuizQ }) => <p className="text-[14px] font-bold uppercase tracking-wide opacity-60">{q.level} · Unit {q.unit} · {q.unitTitle}</p>;

/* ------------------------------------------------------------------ host */
export default function LiveQuiz() {
  return <TeacherGate joinSlug={QUIZ_SLUG}><Inner /></TeacherGate>;
}

function Inner() {
  const [sp] = useSearchParams();
  const [initial] = useState(() => setFromParams(sp));
  const host = useTeamHost(liveQuizGame, initial);
  useLive(host);
  // A link from a lesson plan picks the unit, unless a game is already running.
  useEffect(() => { if (host && sp.has('level') && host.phase === 'lobby') host.configure(initial); }, [host, sp, initial]);
  const level = host?.set.level ?? DEFAULT_QUIZ.level;
  const [, setLoaded] = useState(0);
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (hasBook(level)) return;
    let alive = true;
    setErr(false);
    loadLevel(level).then((b) => { putBook(b); if (alive) setLoaded((n) => n + 1); }).catch(() => alive && setErr(true));
    return () => { alive = false; };
  }, [level]);
  if (!relayConfigured()) return <Page title={QUIZ_TITLE} subtitle="Concurso por equipos (QR)" wide><NoRelay back="/teacher" /></Page>;
  if (!host) return <Page title={QUIZ_TITLE} wide><div /></Page>;
  const set = host.set;
  const upd = (c: Partial<QuizSet>) => host.configure({ ...set, ...c });
  const book = bookOf(set.level);
  const available = book ? pool(book, set.unit).length : 0;
  return (
    <TeamHostShell
      host={host} title={QUIZ_TITLE} slug={QUIZ_SLUG} back="/teacher"
      settings={(
        <div className="grid gap-4" data-testid="lq-settings">
          <Seg label="Nivel" testId="lvl" value={set.level} onChange={(v) => upd({ level: v, unit: 0 })} options={QUIZ_LEVELS.map((l) => ({ v: l, t: l }))} />
          <label className="grid gap-1.5 text-[15px] font-black">
            Unidad
            <select data-testid="lq-unit" value={set.unit} disabled={!book} onChange={(e) => upd({ unit: Number(e.target.value) })} className="h-12 max-w-md rounded-xl border-2 border-black/15 bg-white px-3 text-[17px] font-bold">
              <option value={0}>Todas las unidades del nivel</option>
              {book?.units.map((u) => <option key={u.n} value={u.n}>Unit {u.n} · {u.title}</option>)}
            </select>
          </label>
          <Seg label="Preguntas" testId="rounds" value={set.rounds} onChange={(v) => upd({ rounds: v })} options={[5, 10, 15, 20].map((n) => ({ v: n, t: String(n) }))} />
          <Seg label="Tiempo por pregunta" testId="secs" value={set.secs} onChange={(v) => upd({ secs: v })} options={[10, 20, 30, 45].map((n) => ({ v: n, t: `${n} s` }))} />
          <p className="text-[13px] font-semibold opacity-70" data-testid="lq-pool">
            {err ? 'No se pudieron cargar las preguntas de este nivel. Revisa la conexión y vuelve a elegir el nivel.'
              : !book ? 'Cargando preguntas…'
              : available === 0 ? 'Esta unidad no tiene preguntas de opción múltiple. Elige otra.'
              : `${available} preguntas disponibles (las de los tests de cada unidad, tal como están). Se juegan ${Math.min(available, set.rounds)} al azar.`}
          </p>
          <p className="text-[13px] font-semibold opacity-70">Cada equipo toca una respuesta en su móvil (un intento). Las respuestas correctas suman más cuanto más rápido llegan.</p>
        </div>
      )}
      question={(pub) => {
        const q = pub.q as QuizQ;
        return (
          <div className="space-y-4" data-testid="lq-host-round">
            <Meta q={q} />
            <p className="text-[34px] font-black leading-tight text-[#10204a]" data-testid="lq-host-q">{q.q}</p>
            <Options q={q} big />
          </div>
        );
      }}
      reveal={(pub) => <Reveal pub={pub} />}
      answer={(r, pub) => {
        const i = (r.ans as QuizAns).i;
        return `${tile(i).letter}. ${(pub.q as QuizQ).options[i] ?? ''}`;
      }}
    />
  );
}

function Reveal({ pub }: { pub: Pub }) {
  const q = pub.q as QuizQ;
  const rev = pub.rev as Rev;
  return (
    <div className="space-y-4" data-testid="lq-host-reveal">
      <Meta q={q} />
      <p className="text-[28px] font-black leading-tight text-[#10204a]">{q.q}</p>
      <Options q={q} big right={rev?.answer} />
      {rev?.explain && <p className="rounded-xl bg-[#fff6d6] px-4 py-3 text-[17px] font-semibold text-[#5a4300]" data-testid="lq-explain">{rev.explain}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ phone */
export function QuizPhone({ client, pub }: PhoneCtx<QuizAns>) {
  const q = pub.q as QuizQ;
  const running = pub.phase === 'round';
  const mine = pub.res.find((r) => r.peer === client.peer);
  const picked = ((client.sentRound === pub.round ? client.sentAns : null) ?? (mine?.ans as QuizAns | null))?.i ?? null;
  const rev = pub.rev as Rev;
  const right = !running ? rev?.answer : undefined;
  const ok = right != null && picked === right;
  return (
    <div className="grid gap-3" data-testid="lq-phone">
      <p className="text-[19px] font-black leading-snug">{q.q}</p>
      <Options q={q} mine={picked} right={right} disabled={!running || client.answered} onPick={running && !client.answered ? (i) => client.submit({ i }) : undefined} />
      {running && client.answered && <p data-testid="lq-sent" className="rounded-2xl bg-white p-3 text-center text-[17px] font-black shadow-card">Sent! Waiting for the other teams…</p>}
      {!running && right != null && (
        <p data-testid="lq-result" className={cn('rounded-2xl p-3 text-center text-[18px] font-black', ok ? 'bg-[#d8f8e4] text-[#0a5a2c]' : 'bg-[#ffe1e5] text-[#8a1022]')}>
          {picked == null ? 'No answer this time.' : ok ? 'Right! ✓' : 'Not this time.'}
        </p>
      )}
      {!running && rev?.explain && <p className="rounded-2xl bg-white p-3 text-[15px] font-semibold shadow-card">{rev.explain}</p>}
    </div>
  );
}
