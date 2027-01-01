import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { makeId } from '@/lib/relay';
import { loadBingoPack } from '@/lib/eventBingo/packs';
import { cleanName, themeFrom, type BItem, type BPack, type BTheme } from '@/lib/eventBingo/types';
import { BingoClient } from './live';
import { BingoCard, Bunting, ThemeIcon, Shield } from './Card';
import { useBingoPhone } from './music';
import { Confetti, FONTS_DIWALI, FONTS_ROYAL, useAppReady, useFonts, useLive, useTick, useTyped } from '../ui';
import { sfx, unlockAudio } from '../audio';
import './bingo.css';

export const themeOfSlug = (s?: string | null): BTheme => themeFrom(undefined, s ?? '');
const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

/** Fonts + theme wrapper shared by host and phone. */
export function Themed({ theme, children, className }: { theme: BTheme; children: React.ReactNode; className?: string }) {
  useFonts(theme, theme === 'british-royal' ? FONTS_ROYAL : FONTS_DIWALI);
  useAppReady();
  return <div className={`bg ${className ?? ''}`} data-theme={theme}>{children}</div>;
}

/* ------------------------------------------------------------------ join */
export function BingoJoin() {
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [name, setName] = useState(ls.get('bingo:name'));
  const ok = /^[A-Z0-9]{4,8}$/.test(code) && cleanName(name).length >= 2;
  const go = () => { if (!ok) return; unlockAudio(); ls.set('bingo:name', cleanName(name)); nav(`/bingo/play/${code}`); };
  return (
    <Themed theme="british-royal">
      <main className="bp">
        <Bunting />
        <div className="bp-center" style={{ width: '100%' }}>
          <Shield size={64} />
          <h1 style={{ fontSize: 30 }}>Bingo</h1>
          <form onSubmit={(e) => { e.preventDefault(); go(); }} style={{ display: 'grid', gap: 12, width: '100%', textAlign: 'left' }}>
            <label htmlFor="b-code" style={{ fontWeight: 700 }}>Room code</label>
            <input id="b-code" className="bp-in" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" style={{ textAlign: 'center', letterSpacing: '.2em', fontSize: 30, fontWeight: 800, minHeight: 64 }} />
            <label htmlFor="b-name" style={{ fontWeight: 700 }}>Your name</label>
            <input id="b-name" className="bp-in" value={name} onChange={(e) => setName(e.target.value.slice(0, 18))} placeholder="Your name" autoComplete="off" autoFocus={!!param} />
            <button type="submit" className="bg-btn" style={{ minHeight: 60, fontSize: 22 }} disabled={!ok}>Join</button>
          </form>
          <Link to="/events" className="bg-btn alt">Back to menu</Link>
        </div>
      </main>
    </Themed>
  );
}

/* ------------------------------------------------------------------ phone */
function clueOf(item: BItem, pack: BPack, mode: 'word' | 'def'): { main: string; fr?: string; sub?: string } {
  if (pack.theme !== 'british-royal' && mode === 'word') return { main: item.name.en, fr: item.name.fr };
  return { main: item.call.en, fr: item.call.fr };
}

export function BingoPlay() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<BingoClient | null>(null);
  const [pack, setPack] = useState<BPack | null>(null);
  const [rej, setRej] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const cool = useRef(0);
  const slug = client?.pub?.pack;

  useEffect(() => {
    const name = ls.get('bingo:name');
    if (cleanName(name).length < 2) { nav(`/bingo/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('bingo:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('bingo:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new BingoClient(code.toUpperCase(), peer, cleanName(name));
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __bc: unknown }).__bc = c;
    let t: ReturnType<typeof setTimeout>;
    const off = c.onEvent((e) => {
      if (e.type === 'ok') { sfx('mark'); navigator.vibrate?.(15); setBad(false); setMsg(''); }
      else if (e.type === 'bad') {
        sfx('reject'); navigator.vibrate?.(40); setRej(e.item ?? null); setBad(true); setMsg('Not called yet!'); cool.current = Date.now() + 600;
        clearTimeout(t); t = setTimeout(() => { setRej(null); setBad(false); setMsg(''); }, 1800);
      } else if (e.type === 'won') { sfx('bingo'); setMsg(`BINGO! You are number ${e.place}`); }
      else if (e.type === 'nobingo') { sfx('reject'); setBad(true); setMsg('Not a bingo yet'); }
    });
    return () => { off(); clearTimeout(t); c.close(); };
  }, [code, nav]);
  useEffect(() => { if (slug) void loadBingoPack(slug).then(setPack); }, [slug]);
  useBingoPhone(pack?.theme);
  useLive(client); useTick(1000);

  const theme = pack?.theme ?? themeOfSlug(slug);
  if (!client) return <Themed theme={theme}><div /></Themed>;
  if (client.status !== 'ok') {
    return (
      <Themed theme={theme}><main className="bp"><div className="bp-center">
        <h1>{client.status === 'kicked' ? 'You were removed from the room.' : 'The room is full.'}</h1>
        <Link to="/bingo/join" className="bg-btn">Back</Link>
      </div></main></Themed>
    );
  }
  const pub = client.pub;
  const cur = pub?.current && pack ? pack.items.find((i) => i.id === pub.current!.id) : null;
  const tap = (id: string) => {
    if (!pack || client.phase !== 'live' || Date.now() < cool.current || client.marks.includes(id)) return;
    unlockAudio(); client.mark(id);
  };
  const n = client.card.length;
  const ended = pub?.phase === 'ended';
  const oneLeft = pub?.phase === 'live' && n > 1 && n - client.marks.length === 1;
  return (
    <Themed theme={theme}>
      <main className="bp">
        {client.net !== 'open' && <div role="status" className="bp-status">Connecting…</div>}
        {(!pub || !pack || n === 0) && <div className="bp-center"><div className="bp-wait-dot" style={{ fontSize: 22 }}>Joining the room…</div></div>}
        {pub && pack && n > 0 && (
          <>
            <header className="bp-head">
              <h1><ThemeIcon theme={theme} size={24} /><span>{pack.title.en}</span></h1>
              <Ring done={client.marks.length} total={n} />
            </header>
            <div className="bp-clue" aria-live="polite">
              {pub.phase === 'lobby' && <b>Waiting for the teacher to start…</b>}
              {pub.phase === 'live' && !cur && <b>Get ready! The first clue is coming…</b>}
              {pub.phase === 'live' && cur && <ClueLine item={cur} pack={pack} mode={pub.set.mode} no={pub.current!.no} />}
              {ended && <b>Game over{client.place ? ` — you were number ${client.place}!` : ''}</b>}
            </div>
            <div className={`bp-ticket ${oneLeft ? 'hot' : ''} ${client.complete ? 'full' : ''}`}>
              <Letters />
              <BingoCard pack={pack} ids={client.card} marks={client.marks} rej={rej} onTap={tap} disabled={pub.phase !== 'live'} />
            </div>
            <div className="bp-bar">
              {client.complete && pub.phase === 'live' && !client.place && <button type="button" className="bg-btn bp-bingo" onClick={() => { unlockAudio(); client.claim(); }}>BINGO!</button>}
              {client.place > 0 && <div className="bp-status" style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)' }}>You are number {client.place}!</div>}
              {!(client.complete && pub.phase === 'live') && !client.place && (
                <div className={`bp-status ${bad ? 'bad' : ''}`} role="status" aria-live="polite">{msg || (oneLeft ? 'One more square to go!' : client.fake ? `Wrong taps: ${client.fake}` : pub.phase === 'live' ? 'Tap the square that matches the clue.' : '')}</div>
              )}
            </div>
            {client.place > 0 && <Confetti count={60} seconds={3} colors={['#C9A54A', '#8C1D2F', '#1F4E8C', '#F6B42C', '#FFFDF7']} />}
          </>
        )}
      </main>
    </Themed>
  );
}

/** Progress ring (marked / total) for the phone header. */
function Ring({ done, total }: { done: number; total: number }) {
  const r = 18, C = 2 * Math.PI * r, f = total ? done / total : 0;
  return (
    <span className={`bp-ring ${total - done === 1 ? 'hot' : ''} ${total > 0 && done === total ? 'full' : ''}`} role="img" aria-label={`${done} of ${total} marked`}>
      <svg viewBox="0 0 44 44" width="48" height="48" aria-hidden>
        <circle cx="22" cy="22" r={r} className="trk" />
        <circle cx="22" cy="22" r={r} className="val" strokeDasharray={C} strokeDashoffset={C * (1 - f)} transform="rotate(-90 22 22)" />
      </svg>
      <b>{done}</b>
    </span>
  );
}
/** The B-I-N-G-O header of the ticket (decorative). */
function Letters() {
  return <div className="bp-letters" aria-hidden>{'BINGO'.split('').map((c, i) => <span key={c} style={{ '--i': i } as React.CSSProperties}>{c}</span>)}</div>;
}

function ClueLine({ item, pack, mode, no }: { item: BItem; pack: BPack; mode: 'word' | 'def'; no: number }) {
  const c = clueOf(item, pack, mode);
  const txt = useTyped(c.main, 12);
  return (
    <>
      <small>Clue {no}</small>
      <span key={item.id}><b>{txt}</b>{c.fr && <span className="bp-fr">{c.fr}</span>}</span>
    </>
  );
}
