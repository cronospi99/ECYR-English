import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, MotionConfig } from 'motion/react';
import { relayConfigured } from '@/lib/relay';
import { loadBingoPack } from '@/lib/eventBingo/packs';
import { AUTO_CHOICES, CARD_SIZES, MAX_PLAYERS, hueOf, type BItem, type BPack, type PubPlayer } from '@/lib/eventBingo/types';
import { JoinQr } from '@/components/ui/JoinQr';
import { downloadQrPng, downloadQrSvg, publicBase, shortUrl } from '@/features/cluehunt/url';
import { BingoHost } from './live';
import { BingoCard, Portrait, ThemeIcon } from './Card';
import { Themed, themeOfSlug } from './Client';
import { Confetti, useLive, useTick, useTyped } from '../ui';
import { ClassicLive } from './Classic';
import { MusicButton, TrackButton, useBingoMusic, useBingoScene, useDuck } from './music';
import { soundtrackBanded, soundtrackBeat, soundtrackNext } from '../soundtracks';
import { Drum } from '../art/hose';
import { sfx, sfxEnabled, setSfx, unlockAudio } from '../audio';
import './bingo.css';
import { AppIcon } from '@/components/icons';

export default function BingoHostRoute({ layout = 'phones' }: { layout?: 'phones' | 'classic' }) {
  const { pack: slug = '' } = useParams();
  const [pack, setPack] = useState<BPack | null | undefined>(undefined);
  const [host, setHost] = useState<BingoHost | null>(null);
  useEffect(() => { let on = true; void loadBingoPack(slug).then((p) => on && setPack(p)); return () => { on = false; }; }, [slug]);
  useEffect(() => {
    if (!pack || !relayConfigured()) return;
    const h = new BingoHost(pack, BingoHost.restore(slug));
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __bh: unknown }).__bh = h;
    return () => h.close();
  }, [pack, slug]);
  const theme = pack?.theme ?? themeOfSlug(slug);
  if (pack === null) return <Themed theme={theme}><div className="bp-center" style={{ paddingTop: '30vh' }}><h1>Bingo not found</h1><Link to="/events" className="bg-btn">Back to menu</Link></div></Themed>;
  if (pack && !relayConfigured()) return <Themed theme={theme}><div className="bp-center" style={{ paddingTop: '30vh' }}><h1>The live server is not configured.</h1><p>Set VITE_RELAY_URL.</p><Link to="/events" className="bg-btn">Back to menu</Link></div></Themed>;
  if (!pack || !host) return <Themed theme={theme}><div className="bp-center" style={{ paddingTop: '38vh', opacity: .75 }} role="status" aria-live="polite"><p>Loading pictures…</p></div></Themed>;
  return <Themed theme={pack.theme}><MotionConfig reducedMotion="user"><HostScreen host={host} pack={pack} layout={layout} /></MotionConfig></Themed>;
}

export const joinLink = (code: string) => `${publicBase()}/bingo/join/${code}`;

function HostScreen({ host, pack, layout }: { host: BingoHost; pack: BPack; layout: 'phones' | 'classic' }) {
  useLive(host); useTick(500);
  const [snd, setSnd] = useState(sfxEnabled());
  const ph = host.phase;
  const music = useBingoMusic(pack.theme);
  useBingoScene(ph, !!host.winner);
  useDuck(!soundtrackBanded() && (layout === 'phones' ? ph === 'ended' || !!host.winner : ph === 'ended'));
  useEffect(() => {
    host.onCall = () => sfx('ball'); host.onWinner = () => sfx('win');
    return () => { host.onCall = null; host.onWinner = null; };
  }, [host]);
  const winner = host.winner ? host.players.get(host.winner) : null;
  if (layout === 'classic' && ph === 'live') return <ClassicLive host={host} pack={pack} music={music} />;
  return (
    <div className="bh" onPointerDown={unlockAudio}>
      <div className="bh-top">
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}><ThemeIcon theme={pack.theme} size={40} /> {pack.title.en}</h1>
          {pack.subtitle && <div className="sub">{pack.subtitle.en}</div>}
        </div>
        <div className="bh-row">
          {ph !== 'lobby' && <span className="bh-badge" style={{ fontSize: 18 }}>Room {host.code}</span>}
          <MusicButton playing={music.playing} toggle={music.toggle} label="Music" />
          <TrackButton name={music.trackName} cycle={music.cycle} label="Track" />
          <button type="button" className="bg-btn alt" aria-pressed={snd} onClick={() => { setSfx(!snd); setSnd(!snd); }}>{snd ? 'Sound on' : 'Sound off'}</button>
          {ph === 'live' && <button type="button" className="bg-btn danger" onClick={() => { if (confirm('End the game now?')) host.end(); }}>End game</button>}
          <Link to={`/bingo/${pack.slug}/${layout === 'classic' ? 'host' : 'classic'}`} className="bg-btn alt" data-testid="switch-layout">{layout === 'classic' ? <><AppIcon name="phone" /> Phones layout</> : <><AppIcon name="monitor" /> Classic big screen</>}</Link>
          <Link to="/events" className="bg-btn alt" onClick={() => { if (ph === 'ended') BingoHost.forget(pack.slug); }}>Exit</Link>
        </div>
      </div>
      {host.net !== 'open' && <div className="bh-top" role="status"><span className="bh-badge fake">Connecting to the server…</span></div>}
      {ph === 'lobby' && <Lobby host={host} pack={pack} />}
      {ph === 'live' && <Live host={host} pack={pack} />}
      {ph === 'ended' && <Podium host={host} pack={pack} />}
      {ph === 'live' && winner && <Winner host={host} pack={pack} peer={winner.peer} />}
    </div>
  );
}

/* ------------------------------------------------------------------ lobby */
function Seg<T extends string | number>({ value, options, onChange, label, disabled }: { value: T; options: { v: T; t: string }[]; onChange: (v: T) => void; label: string; disabled?: boolean }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }} disabled={disabled}>
      <legend>{label}</legend>
      <div className="bh-seg">{options.map((o) => <button key={String(o.v)} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)}>{o.t}</button>)}</div>
    </fieldset>
  );
}

function Lobby({ host, pack }: { host: BingoHost; pack: BPack }) {
  const url = joinLink(host.code);
  const s = host.set;
  return (
    <>
      <section className="bh-panel" aria-label="Join">
        <h2>Join the game</h2>
        <div className="bh-join">
          <JoinQr url={url} code={host.code} title={pack.title.en} size={220} label="Show the QR full screen" />
          <div style={{ display: 'grid', gap: 8 }}>
            <div className="bh-code" aria-label={`Room code ${host.code}`}>{host.code}</div>
            <div className="bh-url">{shortUrl(url)}</div>
            <div className="bh-row">
              <button type="button" className="bg-btn alt" onClick={() => downloadQrSvg(url, `bingo-${host.code}.svg`)}>Download QR (SVG)</button>
              <button type="button" className="bg-btn alt" onClick={() => downloadQrPng(url, `bingo-${host.code}.png`)}>PNG</button>
            </div>
          </div>
        </div>
        <div className="bh-set" style={{ marginTop: 24 }}>
          <Seg label="Squares on each card" value={s.size} options={CARD_SIZES.map((n) => ({ v: n, t: String(n) }))} onChange={(v) => host.configure({ size: v })} />
          <Seg label="Auto-call" value={s.auto} options={AUTO_CHOICES.map((n) => ({ v: n, t: n ? `${n} s` : 'Off' }))} onChange={(v) => host.configure({ auto: v })} />
          {pack.theme !== 'british-royal' && <Seg label="Show on the big screen" value={s.mode} options={[{ v: 'word', t: 'Word' }, { v: 'def', t: 'Definition' }]} onChange={(v) => host.configure({ mode: v })} />}
          <label className="bh-chk"><input type="checkbox" checked={s.showNow} onChange={(e) => host.configure({ showNow: e.target.checked })} /> Show picture immediately</label>
          <button type="button" className="bg-btn big" disabled={host.players.size === 0} onClick={() => { unlockAudio(); host.start(); }}>Start game ({host.players.size})</button>
          {host.players.size === 0 && <div className="bh-url">Waiting for players to scan the QR…</div>}
        </div>
      </section>
      <section className="bh-panel" aria-label="Players">
        <h2>Players {host.players.size}/{MAX_PLAYERS}</h2>
        <Players host={host} total={s.size} />
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ players */
export function Players({ host, total }: { host: BingoHost; total: number }) {
  const list = host.ranking();
  return (
    <ul className="bh-players" aria-live="off">
      {list.map((p) => <PlayerRow key={p.peer} p={p} total={total} host={host} />)}
      {list.length === 0 && <li className="bh-url">Nobody yet.</li>}
    </ul>
  );
}
function PlayerRow({ p, total, host }: { p: PubPlayer; total: number; host: BingoHost }) {
  const close = total - p.n <= 2 && p.n < total && p.n > 0;
  return (
    <motion.li layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease: 'easeInOut' }} className={`bh-pl ${p.place ? 'won' : ''} ${close ? 'close' : ''} ${p.online ? '' : 'off'}`}>
      <span className="bh-av" style={{ background: `hsl(${hueOf(p.name)} 55% 38%)` }} aria-hidden>{p.name.slice(0, 1).toUpperCase()}</span>
      <div style={{ minWidth: 0 }}>
        <div className="bh-pn"><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
          {p.place > 0 && <span className="bh-badge place">#{p.place}</span>}
          {close && <span className="bh-badge">close!</span>}
          {p.fake > 0 && <span className="bh-badge fake" title="Taps on items that had not been called">false marks: {p.fake}</span>}
        </div>
        <div className="bh-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={p.n} aria-label={`${p.name}: ${p.n} of ${total}`}>{Array.from({ length: total }, (_, i) => <i key={i} className={i < p.n ? 'on' : ''} />)}</div>
      </div>
      <div className="bh-row" style={{ flexWrap: 'nowrap' }}>
        <span className="bh-num">{p.n}/{total}</span>
        <button type="button" className="bh-kick" aria-label={`Remove ${p.name}`} onClick={() => { if (confirm(`Remove ${p.name}?`)) host.kick(p.peer); }}>×</button>
      </div>
    </motion.li>
  );
}

/* ------------------------------------------------------------------ live */
function CardFace({ item, pack }: { item: BItem; pack: BPack }) {
  if (pack.theme === 'british-royal') return (
    <div className="bh-card"><span className="fr"><Portrait item={item} /></span><div className="nm">{item.name.en}</div><div className="yr">{item.years} · {item.rel}</div></div>
  );
  return (
    <div className="bh-card"><span className="disc">{item.img && <img src={item.img} alt="" />}</span><div className="nm">{item.name.en}{item.name.fr && <em>{item.name.fr}</em>}</div></div>
  );
}

function Live({ host, pack }: { host: BingoHost; pack: BPack }) {
  const cur = host.current ? host.itemOf(host.current) : null;
  const no = host.called.length;
  const [landed, setLanded] = useState(false);
  // the drum turns for two beats and the ball drops on the second one
  useEffect(() => { setLanded(false); const t = setTimeout(() => setLanded(true), soundtrackBanded() ? soundtrackNext(0.25) + 2 * soundtrackBeat() - performance.now() : 850); return () => clearTimeout(t); }, [no]);
  const showCard = !!cur && host.revealed && landed;
  const diw = pack.theme !== 'british-royal';
  const word = diw && host.set.mode === 'word';
  const clue = cur ? (word ? cur.name.en : cur.call.en) : '';
  const clueFr = cur ? (word ? cur.name.fr : cur.call.fr) : undefined;
  const typed = useTyped(clue, 25);
  const left = host.pool.length;
  const secs = host.set.auto ? Math.max(0, Math.ceil(host.set.auto - (Date.now() - (host.calledAt || Date.now())) / 1000)) : 0;
  const remain = !cur || host.revealed ? 0 : Math.max(0, Math.ceil((8000 - (Date.now() - host.calledAt)) / 1000));
  return (
    <>
      <section className="bh-panel bh-stage" aria-label="Caller">
        <Drum size={Math.min(320, Math.round(window.innerWidth * 0.17))} />
        <div className={`bh-center ${showCard ? 'shown' : ''}`}>
          {!cur && <div className="nm" style={{ fontSize: 'calc(var(--k) * 2.4)', textAlign: 'center' }}>Press <b>Call next</b> to draw the first clue</div>}
          {cur && !showCard && <div className="bh-ball" key={no} aria-label={`Clue number ${no}`}><b>{no}</b></div>}
          {cur && showCard && <CardFace key={cur.id} item={cur} pack={pack} />}
        </div>
        <div className="bh-clue" aria-live="polite">
          {cur ? <><span>{typed}</span>{clueFr && <span className="fr">{clueFr}</span>}{host.revealed && cur.extra?.en && !word && <small>{cur.extra.en}</small>}</> : <span style={{ opacity: .6 }}>…</span>}
        </div>
        <div className="bh-actions">
          <button type="button" className="bg-btn big" disabled={left === 0 || !!host.winner} onClick={() => host.callNext()}>Call next ({left} left)</button>
          <button type="button" className="bg-btn alt big" disabled={!cur || host.revealed} onClick={() => host.reveal()}>Reveal{remain ? ` (${remain})` : ''}</button>
          <label className="bh-chk"><input type="checkbox" checked={host.set.showNow} onChange={(e) => host.configure({ showNow: e.target.checked })} /> Picture at once</label>
          <div className="bh-seg" role="group" aria-label="Auto-call">{AUTO_CHOICES.map((n) => <button key={n} type="button" aria-pressed={host.set.auto === n} onClick={() => host.configure({ auto: n })}>{n ? `${n}s` : 'Auto off'}</button>)}</div>
          {host.set.auto > 0 && cur && <span className="bh-badge">next in {secs}s</span>}
        </div>
      </section>
      <div style={{ display: 'grid', gap: 'calc(var(--k) * 2)', alignContent: 'start', minWidth: 0 }}>
        <section className="bh-panel" aria-label="Players"><h2>Players ({host.players.size})</h2><Players host={host} total={host.set.size} /></section>
        <section className="bh-panel" aria-label="History"><h2>Called {no}/{host.pack.items.length}</h2>
          <div className="bh-meter" aria-hidden><i style={{ width: `${(no / Math.max(1, host.pack.items.length)) * 100}%` }} /></div>
          <ul className="bh-hist">{[...host.called].reverse().slice(0, 12).map((id, i) => {
            const it = host.itemOf(id); if (!it) return null;
            return <li key={id} title={it.name.en}>{pack.theme === 'british-royal' ? <Portrait item={it} /> : it.img && <img src={it.img} alt={it.name.en} />}<span>{no - i}</span></li>;
          })}</ul>
        </section>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ winner / podium */
const CONF = ['#C9A54A', '#8C1D2F', '#1F4E8C', '#FFFDF7', '#F6B42C', '#C2185B'];
const ord = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

export function Winner({ host, pack, peer }: { host: BingoHost; pack: BPack; peer: string }) {
  const p = host.players.get(peer);
  if (!p) return null;
  const done = host.winners.length >= 3;
  return (
    <div className="bw" data-theme={pack.theme} role="dialog" aria-label="Bingo winner">
      {pack.theme === 'british-royal' && <><div className="bw-curtain l" aria-hidden /><div className="bw-curtain r" aria-hidden /></>}
      <Confetti count={120} seconds={5} colors={CONF} />
      <div>
        <h1>BINGO!</h1>
        {pack.theme === 'british-royal' && <div className="god">God Save the Bingo!</div>}
        <div className="name">{ord(p.place)} place · {p.name}</div>
        <div className="bh-actions">
          <button type="button" className="bg-btn big" onClick={() => host.dismissWinner()}>{done ? 'Show the podium' : 'Keep playing'}</button>
          {!done && <button type="button" className="bg-btn alt big" onClick={() => { host.dismissWinner(); host.end(); }}>End game</button>}
        </div>
        <Mini host={host} />
      </div>
      <div className="bw-card"><BingoCard pack={pack} ids={p.card} marks={p.marks} disabled /></div>
    </div>
  );
}
function Mini({ host }: { host: BingoHost }) {
  return <div className="bh-url" style={{ marginTop: 16 }}>{host.called.length} clues called · {host.winners.length} winner{host.winners.length === 1 ? '' : 's'}</div>;
}

function Podium({ host, pack }: { host: BingoHost; pack: BPack }) {
  const w = host.winners.map((peer) => host.players.get(peer)).filter(Boolean).slice(0, 3);
  const H = [220, 180, 140];
  const order = [1, 0, 2].filter((i) => w[i]);
  return (
    <div className="bw" data-theme={pack.theme} role="dialog" aria-label="Final podium" style={{ gridTemplateColumns: '1fr' }}>
      {w.length > 0 && <Confetti count={120} seconds={5} colors={CONF} />}
      <div style={{ textAlign: 'center' }}>
        <h1>{w.length ? 'Podium' : 'Game over'}</h1>
        <div className="bw-podium" style={{ justifyContent: 'center' }}>
          {order.map((i) => <div key={i} style={{ height: `calc(var(--k) * ${H[i]! / 19.2 * 1.0})`, animationDelay: `${(2 - i) * 0.25}s` }}><span className="n">{i + 1}</span><span className="w">{w[i]!.name}</span></div>)}
        </div>
        <div className="bh-actions" style={{ justifyContent: 'center', marginTop: 32 }}>
          <button type="button" className="bg-btn big" onClick={() => host.playAgain()}>Play again</button>
          <Link to="/events" className="bg-btn alt big" onClick={() => BingoHost.forget(pack.slug)}>Back to menu</Link>
        </div>
      </div>
    </div>
  );
}
