/* "Classic big screen" host layout: same live engine as Host.tsx (BingoHost), different face.
   Horizontal card carousel, A / B / Y / X controller buttons and the keyboard shortcuts of
   public/modules/diwali/diwali-bingo.html. Students still join with phones (QR in a corner panel). */
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import type { BItem, BPack } from '@/lib/eventBingo/types';
import { shuffle } from '@/lib/eventBingo/types';
import { JoinQr } from '@/components/ui/JoinQr';
import { shortUrl } from '@/features/cluehunt/url';
import type { BingoHost } from './live';
import { Portrait, ThemeIcon } from './Card';
import { Winner, joinLink, Players } from './Host';
import { useLive, useTick } from '../ui';
import { MusicButton, TrackButton, useDuck } from './music';
import { soundtrackBanded, soundtrackBeat, soundtrackSpin } from '../soundtracks';
import { pinCurve } from '@/lib/soundtrack/spin';
import { sfx, sfxEnabled, setSfx, sfxLand, sfxReveal, sfxTick, sfxWhoosh, unlockAudio } from '../audio';
import './classic.css';
import { AppIcon } from '@/components/icons';

/** The printed-card look of the original: cream card, picture on top, name below. */
function Cover({ item, pack }: { item: BItem; pack: BPack }) {
  const royal = pack.theme === 'british-royal';
  return (
    <div className="cl-cover">
      <div className="pic">{royal ? <Portrait item={item} /> : item.img ? <img src={item.img} alt="" draggable={false} /> : null}</div>
      <div className="nm">{item.name.en}</div>
      {item.name.fr && <div className="fr">{item.name.fr}</div>}
      {royal && item.years && <div className="yr">{item.years}</div>}
    </div>
  );
}

const Xb = ({ k, color }: { k: string; color: string }) => <span className="xb" style={{ ['--k' as string]: color }} aria-hidden>{k}</span>;

/* The draw: the speed curve of diwali-bingo.html (slow drift -> accelerate -> race -> long deceleration onto the target). */
const SL = 19;
interface Spin { target: string; k: number; start: number; t0: number; T1: number; T2: number; T3: number; T4: number; P: number; v0: number; va: number; vmax: number; D1: number; dur: number; /** With the band: its own path, whose last ten cards pass on the beat. */ path?: (ms: number) => number }
/** The draw at the pace of the music: it races while the drums roll, the last ten cards pass on the beat and the chosen one stops on the hit. */
function planBeat(ids: string[], pool: string[], off: number, m: { t0: number; ms: number; beat: number }): Spin | null {
  if (!pool.length) return null;
  const target = pool[(Math.random() * pool.length) | 0]!, n = ids.length, z = { T1: 0, T2: 0, T3: 0, T4: 0, P: 0, v0: 0, va: 0, vmax: 0, D1: 0 };
  let k = Math.ceil(off + 10 + (m.ms / m.beat - 4) * 5); while (ids[((k % n) + n) % n] !== target) k++;
  // a card is in the centre from half a card before to half a card after
  const y = pinCurve(off + 0.5, k + 0.5, m.ms, m.beat, true);
  return { target, k, start: off, t0: m.t0, ...z, dur: m.ms / 1000, path: (t) => y(t) - 0.5 };
}
function planSpin(ids: string[], pool: string[], off: number, vel: number): Spin | null {
  if (!pool.length) return null;
  const target = pool[(Math.random() * pool.length) | 0]!;
  const T1 = 1.5, T2 = 1.2, T3 = 1.0, T4 = 3.6, P = 2.4, v0 = Math.max(0.25, vel), va = 0.9, vm0 = 14;
  const D1 = v0 * T1 + (va - v0) * T1 / 3, A = D1 + va * T2 * 0.5, B = T2 * 0.5 + T3 + T4 / (P + 1);
  const est = A + vm0 * B, n = ids.length;
  let k = Math.ceil(off + est); while (ids[((k % n) + n) % n] !== target) k++;
  const vmax = (k - off - A) / B;
  return { target, k, start: off, t0: performance.now(), T1, T2, T3, T4, P, v0, va, vmax, D1, dur: T1 + T2 + T3 + T4 };
}
function spinPos(s: Spin, t: number): [number, number] {
  if (s.path) return [s.path(t * 1000) - s.start, (s.path(t * 1000 + 8) - s.path(t * 1000 - 8)) / 0.016];
  const { T1, T2, T3, T4, P, v0, va, vmax, D1 } = s;
  if (t < T1) return [v0 * t + (va - v0) * t ** 3 / (3 * T1 * T1), v0 + (va - v0) * (t / T1) ** 2];
  const D2 = D1 + va * T2 + (vmax - va) * T2 * 0.5;
  if (t < T1 + T2) { const u = (t - T1) / T2; return [D1 + va * T2 * u + (vmax - va) * T2 * (u ** 3 - u ** 4 / 2), va + (vmax - va) * u * u * (3 - 2 * u)]; }
  const D3 = D2 + vmax * T3;
  if (t < T1 + T2 + T3) return [D2 + vmax * (t - T1 - T2), vmax];
  const u = Math.min(1, (t - T1 - T2 - T3) / T4);
  return [D3 + vmax * T4 * (1 - (1 - u) ** (P + 1)) / (P + 1), vmax * (1 - u) ** P];
}
interface Part { x: number; y: number; vx: number; vy: number; life: number; dec: number; c: string; r: number }

export function ClassicLive({ host, pack, music }: { host: BingoHost; pack: BPack; music: { playing: boolean; toggle: () => void; trackName: string; cycle: () => void } }) {
  useLive(host); useTick(500);
  const fr = pack.langs.includes('fr');
  const L = (en: string, f: string) => (fr ? `${en} · ${f}` : en);
  const BY = useRef(new Map(pack.items.map((i) => [i.id, i]))).current;
  const stage = useRef<HTMLDivElement>(null);
  const shelf = useRef<HTMLDivElement>(null);
  const slotEls = useRef<(HTMLDivElement | null)[]>([]);
  const fx = useRef<HTMLCanvasElement>(null);
  const [order, setOrder] = useState<string[]>(() => shuffle(host.pool.map((i) => i.id)));
  const [base, setBase] = useState(-9);
  const [ov, setOv] = useState<null | 'hist' | 'win'>(null);
  const [rv, setRv] = useState<null | { id: string }>(null);
  const [qr, setQr] = useState(true);
  const [snd, setSnd] = useState(sfxEnabled());
  const [title, setTitle] = useState<string | null>(null);
  const G = useRef({
    order, base: -9, off: 0, mode: 'idle' as 'idle' | 'spin' | 'landed', spin: null as Spin | null, vel: 0, centerK: 0, last: performance.now(), cw: 180,
    slotK: Array<number | null>(SL).fill(null), lastCur: host.current, fresh: false, from: null as DOMRect | null, parts: [] as Part[], rvOpen: false,
  }).current;
  G.order = order; G.base = base;

  const cur = host.current ? host.itemOf(host.current) : null;
  const no = host.called.length;
  const left = host.pool.length;
  const winner = host.winner ? host.players.get(host.winner) : null;
  const url = joinLink(host.code);
  const cardAt = (k: number) => { const n = G.order.length; return n ? BY.get(G.order[((k % n) + n) % n]!) ?? null : null; };

  useEffect(() => { host.onCall = null; host.onWinner = () => sfx('win'); return () => { host.onCall = null; host.onWinner = null; }; }, [host]);

  /* ---- particles (burst at the reveal) ---- */
  const burst = (x: number, y: number, n: number, pw: number) => {
    const PC = (getComputedStyle(stage.current ?? document.body).getPropertyValue('--rv-parts') || '#ffd977,#f6b42c,#ffffff').split(',').map((c) => c.trim()).filter(Boolean);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * pw; G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: 1, dec: 0.008 + Math.random() * 0.012, c: PC[(Math.random() * PC.length) | 0]!, r: 1.5 + Math.random() * 2.5 }); }
  };
  const fxStep = () => {
    const cv = fx.current; if (!cv) return;
    const cx = cv.getContext('2d')!;
    if (!G.parts.length) { if (cv.dataset.d) { cx.clearRect(0, 0, cv.width, cv.height); delete cv.dataset.d; } return; }
    cv.dataset.d = '1'; const d = devicePixelRatio; cx.clearRect(0, 0, cv.width, cv.height); cx.globalCompositeOperation = 'lighter';
    G.parts = G.parts.filter((p) => (p.life -= p.dec) > 0);
    for (const p of G.parts) { p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.06; p.x += p.vx; p.y += p.vy; cx.globalAlpha = p.life; cx.fillStyle = p.c; cx.beginPath(); cx.arc(p.x * d, p.y * d, p.r * d * (0.5 + p.life * 0.5), 0, 7); cx.fill(); }
    cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over';
  };

  /* ---- the shelf ---- */
  const sizeShelf = () => {
    const st = stage.current; if (!st) return;
    const h = st.clientHeight, w = st.clientWidth;
    G.cw = Math.max(70, Math.min(w * 0.12, h * 0.5 / 1.42, 230));
    st.style.setProperty('--sw', G.cw + 'px'); st.style.setProperty('--ch', G.cw * 1.42 * 1.42 + 'px');
  };
  const layout = () => {
    const n = G.order.length, b = Math.floor(G.off) - 9;
    if (b !== G.base) { G.base = b; flushSync(() => setBase(b)); }
    const sp = G.cw * 1.1;
    slotEls.current.forEach((s, j) => {
      if (!s) return;
      const k = b + j;
      if (!n) { s.style.opacity = '0'; return; }
      G.slotK[j] = k;
      const dx = k - G.off, ad = Math.abs(dx), f = Math.max(0, 1 - ad);
      const sc = 1 + 0.42 * f, push = Math.sign(dx) * Math.min(ad, 1) * G.cw * 0.3;
      s.style.transform = `translate(-50%,-50%) translate(${dx * sp + push}px,${-G.cw * 0.18 * f}px) scale(${sc})`;
      s.style.opacity = String(ad > 7.5 ? 0 : Math.min(1, 1 - (ad - 5) * 0.4));
      s.style.zIndex = String(100 - Math.round(ad * 10));
      s.classList.toggle('center', ad < 0.5);
      s.dataset.k = String(k);
    });
  };
  const resetShelf = () => {
    setOrder(shuffle(host.pool.map((i) => i.id)));
    G.off = 0; G.mode = 'idle'; G.spin = null;
    slotEls.current.forEach((s) => s?.classList.remove('hit', 'center'));
    const sh = shelf.current; if (sh) { sh.classList.remove('focus'); sh.style.filter = ''; sh.style.opacity = ''; }
    setTitle(null);
  };
  const landed = (id: string, k: number, onBeat = false) => {
    G.mode = 'landed'; G.lastCur = id; setTitle(id);
    const cs = slotEls.current.find((s) => s && s.dataset.k === String(k));
    cs?.classList.add('hit'); shelf.current?.classList.add('focus'); if (!onBeat) sfxLand(); // the wheel of the band brings its own hit
    const cover = cs?.querySelector('.cl-cover') as HTMLElement | null;
    setTimeout(() => { G.from = cover?.getBoundingClientRect() ?? null; G.fresh = true; G.rvOpen = true; setRv({ id }); }, soundtrackBanded() ? soundtrackBeat() * 1.5 : 750);
  };
  const startSpin = () => {
    if (G.mode !== 'idle' || host.phase !== 'live' || host.winner) return;
    const ids = G.order, pool = host.pool.map((i) => i.id).filter((i) => ids.includes(i));
    if (!pool.length) return;
    unlockAudio(); const m = soundtrackSpin(), sp = m ? planBeat(ids, pool, G.off, m) : planSpin(ids, pool, G.off, G.vel); if (!sp) return;
    G.spin = sp; G.mode = 'spin'; if (!m) sfxWhoosh();
  };
  const closeReveal = () => {
    G.rvOpen = false; setRv(null);
    if (G.fresh) resetShelf();
    G.fresh = false;
  };

  useEffect(() => {
    sizeShelf();
    const rs = () => { sizeShelf(); const cv = fx.current; if (cv) { cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; } };
    rs(); addEventListener('resize', rs);
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - G.last) / 1000); G.last = now;
      if (G.order.length) {
        if (G.mode === 'idle') { G.vel = 0.25; G.off += dt * G.vel; }
        else if (G.mode === 'spin' && G.spin) {
          const sp = G.spin, t = (now - sp.t0) / 1000, [d, v] = spinPos(sp, t);
          G.off = sp.start + d; G.vel = v;
          const ck = Math.round(G.off);
          if (ck !== G.centerK) { G.centerK = ck; const c = cardAt(ck); if (c) setTitle(c.id); if (v > 0.4 && !sp.path) sfxTick(v); }
          if (shelf.current) shelf.current.style.filter = v > 5 ? `blur(${Math.min(2.5, (v - 5) * 0.3)}px)` : '';
          if (t >= sp.dur) {
            G.off = sp.k; G.vel = 0; if (shelf.current) shelf.current.style.filter = '';
            const id = sp.target;
            layout(); // the chosen card in its place first: the hit and the reveal start from it
            if (host.callNext(id)) landed(id, sp.k, !!sp.path); else { G.mode = 'idle'; G.spin = null; }
          }
        }
        layout();
      }
      fxStep(); raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', rs); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A card called without the spin (auto-call): show it landed, then the reveal.
  useEffect(() => {
    if (!host.current || host.current === G.lastCur || G.mode === 'spin') return;
    const id = host.current, n = G.order.length, idx = G.order.indexOf(id);
    if (idx < 0 || !n) { G.lastCur = id; resetShelf(); return; }
    let k = Math.ceil(G.off); while (G.order[((k % n) + n) % n] !== id) k++;
    G.off = k; layout(); landed(id, k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host.current]);

  // reveal overlay: card flies from the shelf to the centre, side panel slides in, burst + sound (as in the original)
  useEffect(() => {
    if (!rv) return;
    const root = document.querySelector('.cl-rv-ov'); if (!root) return;
    const big = root.querySelector('.cl-rv .cl-cover') as HTMLElement | null, side = root.querySelector('.cl-side') as HTMLElement | null, dim = root.querySelector('.dim') as HTMLElement | null;
    if (!big) return;
    const from = G.from;
    if (from) {
      const b = big.getBoundingClientRect(), sx = from.width / b.width, dx = from.left + from.width / 2 - (b.left + b.width / 2), dy = from.top + from.height / 2 - (b.top + b.height / 2);
      big.animate([{ transform: `translate(${dx}px,${dy}px) scale(${sx})` }, { transform: 'translate(0,0) scale(1.04)', offset: 0.75 }, { transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
    } else big.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
    side?.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: from ? 450 : 100, fill: 'backwards', easing: 'ease-out' });
    dim?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 });
    if (shelf.current) { shelf.current.style.transition = 'opacity .4s'; shelf.current.style.opacity = '0'; }
    sfxReveal();
    const t = setTimeout(() => { const r = big.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height * 0.4, 60, 7); }, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rv]);

  const act = useRef({ music: music.toggle, track: music.cycle, ov, rv, winner: false, closeReveal, startSpin, left, setOv, dismiss: () => {}, reveal: () => {} });
  act.current = { music: music.toggle, track: music.cycle, ov, rv, winner: !!host.winner, closeReveal, startSpin, left, setOv, dismiss: () => host.dismissWinner(), reveal: () => host.reveal() };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const a = act.current, k = e.key.toLowerCase();
      if (a.winner) { if (k === ' ' || k === 'enter' || k === 'a') { e.preventDefault(); a.dismiss(); } return; }
      if (k === 'm') { act.current.music(); return; }
      if (k === 't') { act.current.track(); return; }
      if (k === 'escape' || (k === 'b' && (a.rv || a.ov))) { if (a.rv) a.closeReveal(); else a.setOv(null); return; }
      if (a.rv && (k === ' ' || k === 'enter' || k === 'a')) { e.preventDefault(); if (G.fresh && a.left > 0) { a.closeReveal(); setTimeout(a.startSpin, 250); } else a.closeReveal(); return; }
      if (a.rv || a.ov) return;
      if (k === ' ' || k === 'enter' || k === 'a') { e.preventDefault(); a.startSpin(); }
      else if (k === 'b' || k === 'h') { if (G.mode !== 'spin') a.setOv('hist'); }
      else if (k === 'y' || k === 'w') { if (G.mode !== 'spin') a.setOv('win'); }
      else if (k === 'x' || k === 'r') a.reveal();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useDuck(!!rv || (!soundtrackBanded() && !!host.winner));
  const ranking = host.ranking();
  const remain = !cur || host.revealed ? 0 : Math.max(0, Math.ceil((8000 - (Date.now() - host.calledAt)) / 1000));
  const shownTitle = title ? BY.get(title) : null;
  const rvItem = rv ? BY.get(rv.id) : null;
  const canSpin = left > 0 && !host.winner && G.mode === 'idle' && !rv;
  return (
    <div className="cl" onPointerDown={unlockAudio}>
      <header className="cl-head">
        <div className="logo"><ThemeIcon theme={pack.theme} size={34} /> <span>{fr && pack.title.fr ? `${pack.title.en} · ${pack.title.fr}` : pack.title.en}</span></div>
        <div className="cl-chips">
          <span className="chip">Room <b>{host.code}</b></span>
          <span className="chip">{host.players.size} {host.players.size === 1 ? L('player', 'joueur') : L('players', 'joueurs')}</span>
          {host.net !== 'open' && <span className="chip bad" role="status">Connecting…</span>}
        </div>
        <div className="cl-top">
          <MusicButton playing={music.playing} toggle={music.toggle} hotkey="M" label={L('Music', 'Musique')} />
          <TrackButton name={music.trackName} cycle={music.cycle} hotkey="T" label={L('Track', 'Piste')} />
          <button type="button" className="ico" aria-pressed={snd} aria-label="Sound effects" onClick={() => { setSfx(!snd); setSnd(!snd); }}><AppIcon name={snd ? 'speaker' : 'mute'} /></button>
          <Link to={`/bingo/${pack.slug}/host`} className="ico" data-testid="switch-layout"><AppIcon name="phone" /> {L('Phones layout', 'Mode téléphones')}</Link>
          <button type="button" className="ico danger" onClick={() => { if (confirm(L('End the game now?', 'Terminer la partie ?'))) host.end(); }}>{L('End', 'Fin')}</button>
        </div>
      </header>

      <aside className={`cl-qr ${qr ? 'open' : ''}`} aria-label="Join">
        <button type="button" className="tog" aria-expanded={qr} onClick={() => setQr(!qr)}><span><AppIcon name="phone" /> {host.code}</span> <span aria-hidden>{qr ? '▾' : '▸'}</span></button>
        {qr && (
          <div className="body">
            <JoinQr url={url} code={host.code} title={pack.title.en} size={132} label="Show the QR full screen" />
            <div className="url">{shortUrl(url)}</div>
          </div>
        )}
      </aside>

      <main className="cl-stage" ref={stage}>
        <div className="cl-floor" />
        <div className="cl-shelf" ref={shelf} aria-label={L('Cards', 'Cartes')}>
          {Array.from({ length: SL }, (_, j) => {
            const it = order.length ? BY.get(order[(((base + j) % order.length) + order.length) % order.length]!) : null;
            return <div key={j} className="cl-slot" ref={(el) => { slotEls.current[j] = el; }}>{it && <Cover item={it} pack={pack} />}</div>;
          })}
        </div>
        {!cur && !title && <div className="cl-empty on">{L('Press A to draw the first card', 'Appuyez sur A pour tirer la première carte')}</div>}
        {left === 0 && <div className="cl-empty on">{L('All the cards have been called!', 'Toutes les cartes sont sorties !')}</div>}
      </main>

      <footer className="cl-bar">
        <div className="cl-info">
          <div className="gtitle" aria-live="polite">{shownTitle ? <>{shownTitle.name.en}{fr && shownTitle.name.fr && <span> · {shownTitle.name.fr}</span>}</> : pack.title.en}</div>
          <div className="gcount">{no} / {pack.items.length} {L('cards called', 'cartes sorties')} · {left} {L('left', 'restantes')}</div>
        </div>
        <nav className="cl-legend" aria-label="Controls">
          <button type="button" className="lg" disabled={!canSpin} onClick={() => act.current.startSpin()}><Xb k="A" color="#6cc72f" /><span>{L('Next card', 'Carte suivante')}</span></button>
          <button type="button" className="lg" onClick={() => { if (G.mode !== 'spin') setOv('hist'); }}><Xb k="B" color="#e5402f" /><span>{L('History', 'Historique')}</span></button>
          <button type="button" className="lg" onClick={() => { if (G.mode !== 'spin') setOv('win'); }}><Xb k="Y" color="#f2bd12" /><span>{L('Winners', 'Gagnants')}</span></button>
          <button type="button" className="lg" disabled={!cur || host.revealed} onClick={() => host.reveal()}><Xb k="X" color="#2a8be0" /><span>{L('Show picture on phones', 'Image sur les téléphones')}{remain ? ` (${remain})` : ''}</span></button>
          <Link to="/events" className="lg"><Xb k="◀" color="#cfd3e0" /><span>{L('Menu', 'Accueil')}</span></Link>
        </nav>
      </footer>

      {rv && rvItem && (
        <div className="cl-rv-ov" role="dialog" aria-label="Card">
          <div className="dim" /><div className="rays" />
          <div className="cl-rv">
            <div><Cover item={rvItem} pack={pack} /></div>
            <div className="cl-side">
              <div className="num"><small>{L('Card', 'Carte')}</small>#{host.called.indexOf(rvItem.id) + 1}</div>
              <div className="hint"><div className="lbl">{L('To explain', 'Pour expliquer')}</div><p>{rvItem.call.en}</p>{fr && rvItem.call.fr && <p>{rvItem.call.fr}</p>}{rvItem.extra?.en && <p>{rvItem.extra.en}</p>}</div>
              <div className="acts">
                <button type="button" className="btn main" disabled={left === 0} onClick={() => { closeReveal(); setTimeout(startSpin, 250); }}><Xb k="A" color="#3a0d48" />{left ? L('Next card', 'Carte suivante') : L('No cards left', 'Plus de cartes')}</button>
                <button type="button" className="btn" onClick={closeReveal}><Xb k="B" color="#e5402f" />{L('Close', 'Fermer')}</button>
                <button type="button" className="btn" onClick={() => { closeReveal(); setOv('win'); }}><Xb k="Y" color="#f2bd12" />{L('Winners', 'Gagnants')}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {ov === 'hist' && (
        <div className="cl-ov" role="dialog" aria-label="History" onClick={() => setOv(null)}>
          <div className="box" onClick={(e) => e.stopPropagation()}>
            <div className="bh"><h2>{L('History', 'Historique')} {no}/{pack.items.length}</h2><button type="button" className="ico" onClick={() => setOv(null)}><Xb k="B" color="#e5402f" /> {L('Close', 'Fermer')}</button></div>
            <div className="hgrid">
              {host.called.length === 0 && <p className="none">{L('No card yet', 'Aucune carte pour l’instant')}</p>}
              {host.called.map((id, i) => { const it = host.itemOf(id); return it ? <div key={id} className="hc"><span className="n">{i + 1}</span><Cover item={it} pack={pack} /></div> : null; })}
            </div>
          </div>
        </div>
      )}
      {ov === 'win' && (
        <div className="cl-ov" role="dialog" aria-label="Winners" onClick={() => setOv(null)}>
          <div className="box narrow" onClick={(e) => e.stopPropagation()}>
            <div className="bh"><h2>{L('Who got BINGO?', 'Qui a fait Bingo ?')}</h2><button type="button" className="ico" onClick={() => setOv(null)}><Xb k="B" color="#e5402f" /> {L('Close', 'Fermer')}</button></div>
            <p className="note">{L('Students claim BINGO on their phones; the claim is checked here and appears full screen.', 'Les élèves annoncent BINGO sur leur téléphone ; la demande est vérifiée ici.')}</p>
            <Players host={host} total={host.set.size} />
            {ranking.length === 0 && <p className="none">…</p>}
            {host.winners.length > 0 && <button type="button" className="ico big" onClick={() => { setOv(null); host.end(); }}><AppIcon name="trophy" /> {L('Show the podium', 'Voir le podium')}</button>}
          </div>
        </div>
      )}
      {winner && <Winner host={host} pack={pack} peer={winner.peer} />}
      <canvas ref={fx} className="cl-fx" aria-hidden />
    </div>
  );
}
