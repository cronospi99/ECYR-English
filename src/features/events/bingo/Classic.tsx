/* "Classic big screen" host layout: same live engine as Host.tsx (BingoHost), different face.
   Horizontal card carousel, A / B / Y / X controller buttons and the keyboard shortcuts of
   public/modules/diwali/diwali-bingo.html. Students still join with phones (QR in a corner panel). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { BItem, BPack } from '@/lib/eventBingo/types';
import { shuffle } from '@/lib/eventBingo/types';
import { JoinQr } from '@/components/ui/JoinQr';
import { shortUrl } from '@/features/cluehunt/url';
import type { BingoHost } from './live';
import { Portrait, Crown } from './Card';
import { Winner, joinLink, Players } from './Host';
import { Confetti, useLive, useTick, useTyped, usePrefersReduced } from '../ui';
import { sfx, sfxEnabled, setSfx, unlockAudio } from '../audio';
import './classic.css';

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

export function ClassicLive({ host, pack }: { host: BingoHost; pack: BPack }) {
  useLive(host); useTick(500);
  const reduced = usePrefersReduced();
  const fr = pack.langs.includes('fr');
  const L = (en: string, f: string) => (fr ? `${en} · ${f}` : en);
  const deck = useMemo(() => shuffle(pack.items), [pack]);
  const scroller = useRef<HTMLDivElement>(null);
  const [ov, setOv] = useState<null | 'hist' | 'win'>(null);
  const [qr, setQr] = useState(true);
  const [snd, setSnd] = useState(sfxEnabled());
  const [landed, setLanded] = useState(false);
  const cur = host.current ? host.itemOf(host.current) : null;
  const no = host.called.length;
  const left = host.pool.length;
  const winner = host.winner ? host.players.get(host.winner) : null;
  const url = joinLink(host.code);

  useEffect(() => {
    host.onCall = () => sfx('ball'); host.onWinner = () => sfx('win');
    return () => { host.onCall = null; host.onWinner = null; };
  }, [host]);

  // Centre the current card (or the middle of the shelf while idle) with a smooth scroll.
  useEffect(() => {
    setLanded(false);
    const sc = scroller.current; if (!sc) return;
    const id = host.current ?? deck[Math.floor(deck.length / 2)]?.id;
    const el = sc.querySelector<HTMLElement>(`[data-id="${CSS.escape(id ?? '')}"]`);
    if (el) sc.scrollTo({ left: el.offsetLeft - (sc.clientWidth - el.offsetWidth) / 2, behavior: reduced ? 'auto' : 'smooth' });
    const t = setTimeout(() => setLanded(true), 900);
    return () => clearTimeout(t);
  }, [host.current, no, deck, reduced, host]);

  const word = pack.theme === 'diwali' && host.set.mode === 'word';
  const clue = cur ? cur.call.en : '';
  const typed = useTyped(clue, 25);
  const canCall = left > 0 && !host.winner;
  const remain = !cur || host.revealed ? 0 : Math.max(0, Math.ceil((8000 - (Date.now() - host.calledAt)) / 1000));

  const act = useRef({ call: () => {}, reveal: () => {}, ov, setOv, winner: false, dismiss: () => {} });
  act.current = {
    call: () => { if (canCall) { unlockAudio(); host.callNext(); } },
    reveal: () => host.reveal(), ov, setOv, winner: !!host.winner, dismiss: () => host.dismissWinner(),
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const a = act.current, k = e.key.toLowerCase();
      if (a.winner) { if (k === ' ' || k === 'enter' || k === 'a') { e.preventDefault(); a.dismiss(); } return; }
      if (k === 'escape' || (k === 'b' && a.ov)) { a.setOv(null); return; }
      if (a.ov) return;
      if (k === 'm') { setSfx(!sfxEnabled()); setSnd(sfxEnabled()); }
      else if (k === ' ' || k === 'enter' || k === 'a') { e.preventDefault(); a.call(); }
      else if (k === 'b' || k === 'h') a.setOv('hist');
      else if (k === 'y' || k === 'w') a.setOv('win');
      else if (k === 'x' || k === 'r') a.reveal();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  const ranking = host.ranking();
  return (
    <div className="cl" onPointerDown={unlockAudio}>
      <header className="cl-head">
        <div className="logo">{pack.theme === 'british-royal' ? <Crown size={34} /> : <img src="/modules/diwali/img/diya.webp" alt="" width={38} height={32} />} <span>{fr && pack.title.fr ? `${pack.title.en} · ${pack.title.fr}` : pack.title.en}</span></div>
        <div className="cl-chips">
          <span className="chip">Room <b>{host.code}</b></span>
          <span className="chip">{host.players.size} {host.players.size === 1 ? L('player', 'joueur') : L('players', 'joueurs')}</span>
          {host.net !== 'open' && <span className="chip bad" role="status">Connecting…</span>}
        </div>
        <div className="cl-top">
          <button type="button" className="ico" aria-pressed={snd} onClick={() => { setSfx(!snd); setSnd(!snd); }}>{snd ? '🔊' : '🔇'} <span>M</span></button>
          <Link to={`/bingo/${pack.slug}/host`} className="ico" data-testid="switch-layout">📱 {L('Phones layout', 'Mode téléphones')}</Link>
          <button type="button" className="ico danger" onClick={() => { if (confirm(L('End the game now?', 'Terminer la partie ?'))) host.end(); }}>{L('End', 'Fin')}</button>
        </div>
      </header>

      <aside className={`cl-qr ${qr ? 'open' : ''}`} aria-label="Join">
        <button type="button" className="tog" aria-expanded={qr} onClick={() => setQr(!qr)}>📱 {host.code} <span aria-hidden>{qr ? '▾' : '▸'}</span></button>
        {qr && (
          <div className="body">
            <JoinQr url={url} code={host.code} title={pack.title.en} size={132} label="Show the QR full screen" />
            <div className="url">{shortUrl(url)}</div>
          </div>
        )}
      </aside>

      <main className="cl-stage">
        <div className="cl-shelf" ref={scroller} tabIndex={0} aria-label={L('Cards', 'Cartes')}>
          <div className="pad" aria-hidden />
          {deck.map((it) => {
            const isCur = it.id === host.current, was = host.called.includes(it.id);
            return (
              <div key={it.id} data-id={it.id} className={`cl-slot ${isCur ? 'center' : ''} ${isCur && landed ? 'hit' : ''} ${was && !isCur ? 'was' : ''} ${cur && !isCur ? 'dim' : ''}`}>
                <Cover item={it} pack={pack} />
                {was && <span className="cl-no">{host.called.indexOf(it.id) + 1}</span>}
              </div>
            );
          })}
          <div className="pad" aria-hidden />
        </div>
        {!cur && <div className="cl-empty">{L('Press A to draw the first card', 'Appuyez sur A pour tirer la première carte')}</div>}
        {left === 0 && <div className="cl-empty">{L('All the cards have been called!', 'Toutes les cartes sont sorties !')}</div>}
      </main>

      <footer className="cl-bar">
        <div className="cl-info">
          <div className="gtitle" aria-live="polite">{cur ? <>{cur.name.en}{fr && cur.name.fr && <span> · {cur.name.fr}</span>}</> : pack.title.en}</div>
          {cur && (
            <div className="hint">
              <p className="en">{word ? cur.name.en : typed}</p>
              {fr && cur.call.fr && <p className="frp">{cur.call.fr}</p>}
              {host.revealed && cur.extra?.en && <p className="xtra">{cur.extra.en}</p>}
            </div>
          )}
          <div className="gcount">{no} / {pack.items.length} {L('cards called', 'cartes sorties')} · {left} {L('left', 'restantes')}</div>
        </div>
        <nav className="cl-legend" aria-label="Controls">
          <button type="button" className="lg" disabled={!canCall} onClick={() => act.current.call()}><Xb k="A" color="#6cc72f" /><span>{L('Next card', 'Carte suivante')}</span></button>
          <button type="button" className="lg" onClick={() => setOv('hist')}><Xb k="B" color="#e5402f" /><span>{L('History', 'Historique')}</span></button>
          <button type="button" className="lg" onClick={() => setOv('win')}><Xb k="Y" color="#f2bd12" /><span>{L('Winners', 'Gagnants')}</span></button>
          <button type="button" className="lg" disabled={!cur || host.revealed} onClick={() => host.reveal()}><Xb k="X" color="#2a8be0" /><span>{L('Show picture on phones', 'Image sur les téléphones')}{remain ? ` (${remain})` : ''}</span></button>
          <Link to="/events" className="lg"><Xb k="◀" color="#cfd3e0" /><span>{L('Menu', 'Accueil')}</span></Link>
        </nav>
      </footer>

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
            {host.winners.length > 0 && <button type="button" className="ico big" onClick={() => { setOv(null); host.end(); }}>🏆 {L('Show the podium', 'Voir le podium')}</button>}
          </div>
        </div>
      )}
      {winner && <Winner host={host} pack={pack} peer={winner.peer} />}
      {cur && landed && no > 0 && <Confetti key={no} count={26} seconds={1.6} burst colors={['#F6B42C', '#FFD977', '#C2185B', '#C9A54A']} />}
    </div>
  );
}
