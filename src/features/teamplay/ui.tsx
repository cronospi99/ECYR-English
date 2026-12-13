/* Shared screens of the team mode: teacher gate, big-screen host shell (lobby + QR, round, reveal, podium)
   and the phone shell (join form, waiting, result card). The games only draw the round itself. */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, Clock, Users, X } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { JoinQr } from '@/components/ui/JoinQr';
import { cn } from '@/lib/cn';
import { makeId, relayConfigured } from '@/lib/relay';
import { useAuth } from '@/store/auth';
import { downloadQrPng, publicBase, shortUrl } from '@/features/cluehunt/url';
import { MAX_TEAMS, cleanName, fmtSecs, places, ranking, validCode, type Phase } from './core';
import { TeamClient, TeamHost, type Pub, type TeamGame, type TeamResult } from './live';
import { AppIcon, UiIcon } from '@/components/icons';

if (import.meta.env.DEV) (window as unknown as { __auth: unknown }).__auth = useAuth; // dev only: lets browser tests act as a teacher

export const teamJoinUrl = (slug: string, code: string) => `${publicBase()}/teams/${slug}/join/${code}`;
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
const ORD = ['1st', '2nd', '3rd'];
export const ord = (n: number) => ORD[n - 1] ?? `${n}th`;

export function useLive(o: { subscribe: (f: () => void) => () => void } | null | undefined) {
  const v = useRef(0);
  useSyncExternalStore((f) => (o ? o.subscribe(() => { v.current++; f(); }) : () => {}), () => v.current);
}
export function useTick(ms = 250) { const [, s] = useState(0); useEffect(() => { const i = setInterval(() => s((n) => n + 1), ms); return () => clearInterval(i); }, [ms]); }

/* ------------------------------------------------------------------ teacher gate */
export function TeacherGate({ children, joinSlug }: { children: ReactNode; joinSlug: string }) {
  const ready = useAuth((s) => s.ready);
  const session = useAuth((s) => s.session);
  const profile = useAuth((s) => s.profile);
  const [waited, setWaited] = useState(false);
  useEffect(() => { const t = setTimeout(() => setWaited(true), 5000); return () => clearTimeout(t); }, []);
  if (!ready || (session && !profile && !waited)) return <div className="py-24 text-center text-[24px] font-black opacity-60">…</div>;
  if (profile?.role === 'teacher') return <>{children}</>;
  return (
    <Page title="Solo para profesores" subtitle="Para dirigir una partida por equipos necesitas tu cuenta de profesor. Los estudiantes entran con el código de la pantalla grande." wide>
      <div className="mx-auto flex max-w-[420px] flex-col gap-3 text-center">
        <Link to={`/teams/${joinSlug}/join`} className="h-12 rounded-2xl bg-[#ffd23f] px-6 text-[17px] leading-[3rem] font-black text-[#10204a]">Tengo un código</Link>
        {!session && <Link to="/profile" className="h-12 rounded-2xl bg-black/8 px-6 text-[17px] leading-[3rem] font-black text-[#10204a]">Iniciar sesión</Link>}
      </div>
    </Page>
  );
}

/* ------------------------------------------------------------------ host */
export function useTeamHost<S, Q, A>(game: TeamGame<S, Q, A>, initial: S): TeamHost<S, Q, A> | null {
  const [host, setHost] = useState<TeamHost<S, Q, A> | null>(null);
  const first = useRef(initial);
  useEffect(() => {
    if (!relayConfigured()) return;
    const h = new TeamHost(game, first.current, TeamHost.restore<S, Q>(game.id));
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __th: unknown }).__th = h;
    return () => h.close();
  }, [game]);
  return host;
}

export function NoRelay({ back }: { back: string }) {
  return (
    <div className="mx-auto max-w-[560px] rounded-card bg-white p-8 text-center shadow-card" data-testid="no-relay">
      <h2 className="text-[24px] font-black text-[#10204a]">The live server is not configured.</h2>
      <p className="mt-1 text-[16px] font-bold text-[#10204a]/80">Set VITE_RELAY_URL.</p>
      <p className="mt-3 text-[14px] text-[#10204a]/70">El servidor en directo no está configurado: define VITE_RELAY_URL para jugar por equipos.</p>
      <Link to={back} className="mt-5 inline-block h-12 rounded-2xl bg-black/8 px-6 text-[16px] leading-[3rem] font-black text-[#10204a]">Volver</Link>
    </div>
  );
}

const btn = 'h-14 rounded-2xl px-8 text-[20px] font-black disabled:opacity-40';
const btnY = `${btn} bg-[#ffd23f] text-[#10204a] shadow-[0_5px_0_#c79a00] active:translate-y-0.5`;
const btnG = `${btn} bg-black/8 text-[#10204a]`;

export function Seg<T extends string | number>({ label, value, options, onChange, testId }: { label: string; value: T; options: { v: T; t: ReactNode }[]; onChange: (v: T) => void; testId?: string }) {
  return (
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="mb-1.5 text-[14px] font-black text-[#10204a]">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={String(o.v)} type="button" data-testid={testId ? `${testId}-${o.v}` : undefined} aria-pressed={value === o.v} onClick={() => onChange(o.v)}
            className={cn('h-11 min-w-12 rounded-2xl px-3.5 text-[15px] font-black', value === o.v ? 'bg-[#2f7df0] text-white' : 'bg-black/8 text-[#10204a]')}>{o.t}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Countdown({ host }: { host: TeamHost<never, never, never> }) {
  const left = host.left(), lim = host.limitMs || 1;
  return (
    <div className="flex min-w-[220px] flex-1 items-center gap-3">
      <Clock size={22} />
      <div className="h-3.5 flex-1 overflow-hidden rounded-full bg-black/12"><div className={cn('h-full transition-[width] duration-200', left < 10000 ? 'bg-[#ff6b6b]' : 'bg-[#2fd27a]')} style={{ width: `${(left / lim) * 100}%` }} /></div>
      <b data-testid="tp-left" className="w-12 text-right text-[22px] tabular-nums">{Math.ceil(left / 1000)}</b>
    </div>
  );
}

export function Scoreboard({ pub, compact }: { pub: Pub; compact?: boolean }) {
  const list = ranking(pub.teams);
  return (
    <section className="rounded-card bg-white p-4 shadow-card" aria-label="Marcador" data-testid="tp-board">
      <h2 className="mb-2 flex items-center gap-2 text-[17px] font-black text-[#10204a]"><Users size={18} />Marcador</h2>
      <ol className="grid gap-1.5">
        {list.map((t, i) => (
          <li key={t.peer} data-team={t.name} className={cn('flex items-center gap-2 rounded-xl bg-[#f3f6ff] px-3 py-1.5', !t.online && 'opacity-50')}>
            <span className="w-6 text-[14px] font-black opacity-60">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate text-[16px] font-extrabold">{t.name}</span>
            {pub.phase === 'round' && !compact && (t.answered ? <Check size={18} className="text-[#16924d]" aria-label="respondió" /> : <span className="text-[12px] font-bold opacity-50">…</span>)}
            <b data-testid="tp-score" className="text-[18px] tabular-nums">{t.score}</b>
          </li>
        ))}
        {!list.length && <li className="text-[14px] opacity-60">Nadie todavía.</li>}
      </ol>
    </section>
  );
}

/** Table of the closed round: who answered what, points and time. `answer` draws each team's answer. */
function Results({ pub, answer }: { pub: Pub; answer: (r: TeamResult, pub: Pub) => ReactNode }) {
  const rows = [...pub.res].sort((a, b) => (a.rank || 99) - (b.rank || 99) || (a.ans ? 0 : 1) - (b.ans ? 0 : 1) || a.name.localeCompare(b.name));
  return (
    <section className="rounded-card bg-white p-4 shadow-card" aria-label="Resultados de la ronda" data-testid="tp-results">
      <h2 className="mb-2 text-[17px] font-black text-[#10204a]">Esta ronda</h2>
      <ul className="grid gap-1.5">
        {rows.map((r) => (
          <li key={r.peer} data-team={r.name} data-ok={r.ok ? '1' : '0'} className={cn('flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl px-3 py-2', r.ok ? 'bg-[#d8f8e4] text-[#0a5a2c]' : r.ans ? 'bg-[#ffe3e3] text-[#7a1b1b]' : 'bg-black/6 text-[#10204a]/70')}>
            {r.ok ? <Check size={20} /> : <X size={20} />}
            <b className="min-w-[110px] text-[17px]">{r.name}</b>
            <span className="min-w-0 flex-1 text-[16px] font-semibold">{r.ans ? answer(r, pub) : <i>Sin respuesta</i>}</span>
            {r.ans != null && <span className="text-[14px] font-bold tabular-nums opacity-80">{fmtSecs(r.ms)}</span>}
            <b data-testid="tp-pts" className="w-16 text-right text-[18px] tabular-nums">{r.pts ? `+${r.pts}` : '0'}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Podium({ pub }: { pub: Pub }) {
  const top = places(pub.teams).slice(0, 3);
  const H = [190, 150, 120];
  const order = [1, 0, 2].filter((i) => top[i]);
  return (
    <section className="rounded-card bg-white p-6 text-center shadow-card" aria-label="Podio" data-testid="tp-podium">
      <div className="text-[48px] text-[#e0a800]" aria-hidden><AppIcon name="trophy" size={48} /></div>
      <h2 className="text-[30px] font-black text-[#10204a]">¡Podio final!</h2>
      <div className="mt-4 flex items-end justify-center gap-3">
        {order.map((i) => (
          <div key={top[i]!.peer} data-place={top[i]!.place} className="flex w-[min(28vw,220px)] flex-col items-center justify-end rounded-t-2xl bg-gradient-to-b from-[#ffd23f] to-[#f5a300] p-2 text-[#10204a]" style={{ height: H[i] }}>
            <span className="text-[34px] font-black">{top[i]!.place}</span>
            <span className="max-w-full truncate text-[19px] font-black">{top[i]!.name}</span>
            <span className="text-[16px] font-bold tabular-nums">{top[i]!.score}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function TeamHostShell<S, Q, A>({ host, title, slug, back, settings, question, reveal, answer }: {
  host: TeamHost<S, Q, A>; title: string; slug: string; back: string;
  settings: ReactNode;
  /** The round as the class sees it (running). */
  question: (pub: Pub, host: TeamHost<S, Q, A>) => ReactNode;
  /** Right answers + extra feedback once the round is closed. */
  reveal: (pub: Pub, host: TeamHost<S, Q, A>) => ReactNode;
  answer: (r: TeamResult, pub: Pub) => ReactNode;
}) {
  useLive(host); useTick(250);
  const nav = useNavigate();
  const pub = host.pub();
  const ph: Phase = host.phase;
  const url = teamJoinUrl(slug, host.code);
  const exit = () => { if (ph === 'lobby' || ph === 'ended' || confirm('¿Terminar la partida y salir?')) { TeamHost.forget(host.game.id); nav(back); } };
  return (
    <Page title={title} subtitle={ph === 'lobby' ? 'Jugar por equipos (QR)' : `Sala ${host.code}`} wide actions={<button type="button" onClick={exit} className="h-11 rounded-2xl bg-black/8 px-4 text-[14px] font-black text-[#10204a]">Salir</button>}>
      {host.net !== 'open' && <div role="status" className="mb-3 rounded-2xl bg-[#fff1c2] px-4 py-2 text-[15px] font-black text-[#6b4a00]">Conectando con el servidor…</div>}
      {ph === 'lobby' && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" data-testid="tp-lobby">
          <section className="space-y-5 rounded-card bg-white p-5 shadow-card">
            <h2 className="text-[22px] font-black text-[#10204a]">Que los equipos escaneen el QR</h2>
            <div className="flex flex-wrap items-center gap-5">
              <JoinQr url={url} code={host.code} title={title} size={220} label="Mostrar el QR a pantalla completa" />
              <div className="grid gap-2">
                <div data-testid="tp-code" className="text-[54px] leading-none font-black tracking-[0.15em] text-[#10204a]">{host.code}</div>
                <div className="text-[14px] font-bold break-all opacity-70">{shortUrl(url)}</div>
                <button type="button" onClick={() => downloadQrPng(url, `${slug}-${host.code}.png`)} className="h-10 w-fit rounded-xl bg-black/8 px-3 text-[14px] font-black">Descargar QR (PNG)</button>
              </div>
            </div>
            {settings}
            <button type="button" data-testid="tp-start" disabled={host.teams.size === 0} onClick={() => host.start()} className={btnY}>Empezar ({host.teams.size} {host.teams.size === 1 ? 'equipo' : 'equipos'})</button>
            {host.teams.size === 0 && <p className="text-[14px] font-bold opacity-60">Esperando a que los equipos escaneen el QR…</p>}
          </section>
          <section className="rounded-card bg-white p-5 shadow-card" aria-label="Equipos">
            <h2 className="mb-2 text-[20px] font-black text-[#10204a]">Equipos {host.teams.size}/{MAX_TEAMS}</h2>
            <ul className="grid gap-1.5" data-testid="tp-teams">
              {host.list.map((t) => (
                <li key={t.peer} className={cn('flex items-center gap-2 rounded-xl bg-[#f3f6ff] px-3 py-2', !t.online && 'opacity-50')}>
                  <span className="min-w-0 flex-1 truncate text-[17px] font-extrabold">{t.name}</span>
                  <button type="button" aria-label={`Quitar ${t.name}`} onClick={() => { if (confirm(`¿Quitar a ${t.name}?`)) host.kick(t.peer); }} className="grid h-8 w-8 place-items-center rounded-full bg-black/8"><X size={16} /></button>
                </li>
              ))}
              {!host.teams.size && <li className="text-[14px] opacity-60">Nadie todavía.</li>}
            </ul>
          </section>
        </div>
      )}
      {(ph === 'round' || ph === 'reveal') && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#10204a] px-4 py-3 text-white">
              <span data-testid="tp-round" className="text-[18px] font-black">Ronda {host.round + 1}/{host.plan.length}</span>
              {ph === 'round' && <><div className="text-[#ffd23f]"><Countdown host={host as never} /></div>
                <span data-testid="tp-answered" className="text-[15px] font-bold">{host.answeredCount}/{host.teams.size} respondieron</span>
                <button type="button" data-testid="tp-close" onClick={() => host.closeRound()} className="h-11 rounded-xl bg-[#ffd23f] px-4 text-[15px] font-black text-[#10204a]">Cerrar ronda</button></>}
              {ph === 'reveal' && <button type="button" data-testid="tp-next" onClick={() => host.next()} className="ml-auto h-12 rounded-xl bg-[#ffd23f] px-6 text-[17px] font-black text-[#10204a]">{host.round + 1 >= host.plan.length ? 'Ver podio' : 'Siguiente ronda'}</button>}
            </div>
            {ph === 'round' && question(pub, host)}
            {ph === 'reveal' && <>{reveal(pub, host)}<Results pub={pub} answer={answer} /></>}
          </div>
          <Scoreboard pub={pub} />
        </div>
      )}
      {ph === 'ended' && (
        <div className="mx-auto max-w-[760px] space-y-4">
          <Podium pub={pub} />
          <Scoreboard pub={pub} compact />
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" data-testid="tp-again" onClick={() => host.playAgain()} className={btnY}>Jugar otra vez</button>
            <button type="button" onClick={exit} className={btnG}>Salir</button>
          </div>
        </div>
      )}
    </Page>
  );
}

/* ------------------------------------------------------------------ phone */
export function TeamJoin({ slug, title, emoji }: { slug: string; title: string; emoji: string }) {
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(ls.get('teams:name'));
  const ok = validCode(code) && cleanName(name).length >= 2;
  const go = () => { if (!ok) return; ls.set('teams:name', cleanName(name)); nav(`/teams/${slug}/play/${code}`); };
  return (
    <main className="mx-auto grid min-h-dvh max-w-[420px] content-center gap-4 p-5 text-center text-[#10204a]">
      <div className="text-[56px] text-[#2f7df0]" aria-hidden><UiIcon e={emoji} size={56} /></div>
      <h1 className="text-[28px] font-black">{title}</h1>
      <form onSubmit={(e) => { e.preventDefault(); go(); }} className="grid gap-3 text-left">
        <label htmlFor="t-code" className="font-black">Room code</label>
        <input id="t-code" data-testid="tj-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off"
          className="h-16 rounded-2xl border-2 border-black/15 bg-white text-center text-[30px] font-black tracking-[0.2em]" />
        <label htmlFor="t-name" className="font-black">Team name</label>
        <input id="t-name" data-testid="tj-name" value={name} onChange={(e) => setName(e.target.value.slice(0, 18))} placeholder="Team name" autoComplete="off" autoFocus={!!param}
          className="h-14 rounded-2xl border-2 border-black/15 bg-white px-4 text-[20px] font-bold" />
        <button type="submit" data-testid="tj-go" disabled={!ok} className="h-16 rounded-2xl bg-[#ffd23f] text-[22px] font-black shadow-[0_5px_0_#c79a00] disabled:opacity-40">Join</button>
      </form>
    </main>
  );
}

export interface PhoneCtx<A> { client: TeamClient<A>; pub: Pub }

export function TeamPlay<A>({ slug, title, emoji, body }: { slug: string; title: string; emoji: string; body: (c: PhoneCtx<A>) => ReactNode }) {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<TeamClient<A> | null>(null);
  const configured = relayConfigured();
  useEffect(() => {
    if (!configured) return;
    const name = ls.get('teams:name');
    if (cleanName(name).length < 2) { nav(`/teams/${slug}/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('teams:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('teams:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new TeamClient<A>(code.toUpperCase(), peer, cleanName(name));
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __tc: unknown }).__tc = c;
    return () => c.close();
  }, [code, nav, slug, configured]);
  useLive(client); useTick(500);
  if (!configured) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-[420px] content-center gap-3 p-5 text-center text-[#10204a]" data-testid="no-relay-phone">
        <div className="text-[48px] text-[#2f7df0]" aria-hidden><AppIcon name="broadcast" size={48} /></div>
        <h1 className="text-[24px] font-black">The live server is not configured.</h1>
        <p className="text-[16px] font-semibold opacity-80">Ask your teacher to set it up (VITE_RELAY_URL).</p>
        <Link to={`/teams/${slug}/join`} className="h-12 rounded-2xl bg-[#ffd23f] text-[18px] leading-[3rem] font-black">Back</Link>
      </main>
    );
  }
  if (!client) return <main />;
  if (client.status !== 'ok') {
    return (
      <main className="mx-auto grid min-h-dvh max-w-[420px] content-center gap-4 p-5 text-center text-[#10204a]">
        <h1 className="text-[24px] font-black">{client.status === 'kicked' ? 'You were removed from the room.' : 'The room is full.'}</h1>
        <Link to={`/teams/${slug}/join`} className="h-12 rounded-2xl bg-[#ffd23f] text-[18px] leading-[3rem] font-black">Back</Link>
      </main>
    );
  }
  const pub = client.pub;
  const me = client.me;
  const mine = pub?.res.find((r) => r.peer === client.peer);
  const place = pub && me ? places(pub.teams).find((t) => t.peer === me.peer)?.place : undefined;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col gap-3 p-3 text-[#10204a]" data-testid="tp-phone">
      <header className="flex items-center gap-2 rounded-2xl bg-[#10204a] px-3 py-2 text-white">
        <span aria-hidden className="text-[22px] text-[#ffd23f]"><UiIcon e={emoji} size={22} /></span>
        <div className="min-w-0 flex-1"><div className="truncate text-[12px] font-bold opacity-70">{title}</div><div data-testid="tp-me" className="truncate text-[18px] leading-tight font-black">{client.name}</div></div>
        {pub && me && <b data-testid="tp-myscore" className="rounded-xl bg-[#ffd23f] px-3 py-1 text-[20px] text-[#10204a] tabular-nums">{me.score}</b>}
      </header>
      {client.net !== 'open' && <div role="status" className="rounded-xl bg-[#fff1c2] px-3 py-1.5 text-center text-[14px] font-black text-[#6b4a00]">Connecting…</div>}
      {!pub && <div className="grid flex-1 place-items-center text-[20px] font-black opacity-70">Joining the room…</div>}
      {pub?.phase === 'lobby' && <div className="grid flex-1 place-items-center text-center" data-testid="tp-wait"><div><div className="text-[44px] text-[#2f7df0]" aria-hidden><AppIcon name="hourglass" size={44} /></div><p className="text-[20px] font-black">Waiting for the teacher to start…</p><p className="mt-1 text-[15px] opacity-70">{pub.teams.length} {pub.teams.length === 1 ? 'team' : 'teams'} in the room</p></div></div>}
      {pub && (pub.phase === 'round' || pub.phase === 'reveal') && (
        <>
          <div className="flex items-center justify-between text-[14px] font-black"><span>Round {pub.round + 1}/{pub.total}</span>{pub.phase === 'round' && <span data-testid="tp-pleft" className="tabular-nums"><AppIcon name="timer" /> {Math.ceil(client.left() / 1000)} s</span>}</div>
          {body({ client, pub })}
          {pub.phase === 'reveal' && (
            <div data-testid="tp-result" data-ok={mine?.ok ? '1' : '0'} className={cn('rounded-2xl p-4 text-center text-[20px] font-black', mine?.ok ? 'bg-[#d8f8e4] text-[#0a5a2c]' : 'bg-[#ffe3e3] text-[#7a1b1b]')}>
              {mine?.ok ? `Correct! +${mine.pts}${mine.rank ? ` (${ord(mine.rank)} to answer)` : ''}` : mine?.ans ? 'Not this time. +0' : 'No answer. +0'}
              <div className="mt-1 text-[14px] font-bold opacity-80">Waiting for the next round…</div>
            </div>
          )}
        </>
      )}
      {pub?.phase === 'ended' && (
        <div className="grid flex-1 place-items-center text-center" data-testid="tp-final"><div><div className="text-[56px] text-[#e0a800]" aria-hidden><AppIcon name={place === 1 ? 'trophy' : 'thumbsUp'} size={56} /></div><p className="text-[26px] font-black">Game over!</p>{place && <p className="text-[20px] font-bold">You finished {ord(place)} with {me?.score} points</p>}</div></div>
      )}
    </main>
  );
}
