import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Music, VolumeX, Volume2 } from 'lucide-react';
import { relayConfigured } from '@/lib/relay';
import { loadPack } from '@/lib/clueHunt/packs';
import type { HuntPack } from '@/lib/clueHunt/types';
import { cardsOf } from '@/lib/clueHunt/progress';
import { JoinQr } from '@/components/ui/JoinQr';
import { B, BiText, N, Backdrop, Stage, useAppReady, useHuntFonts, useLive, useTick } from './ui';
import { HuntHost, MAX_TEAMS, type PubTeam } from './live';
import { THEMES, Emb, Meter, Shell, themeOf, useFr, useTheme } from './themes';
import { joinUrl, shortUrl } from './url';
import { AnswerKeyButton } from './AnswerKey';
import { Fireworks } from './Fireworks';
import { openBand, soundtrackBanded, soundtrackScene } from '@/features/events/soundtracks';
import { duckMusic, isMuted, musicOn, setMuted, sfx, startMusic, stopMusic, unlockAudio } from './sfx';

export default function HostRoute() {
  useHuntFonts(); useAppReady();
  const { pack: slug = '' } = useParams();
  const [pack, setPack] = useState<HuntPack | null | undefined>(undefined);
  const [host, setHost] = useState<HuntHost | null>(null);
  useEffect(() => { let on = true; void loadPack(slug).then((p) => on && setPack(p)); return () => { on = false; }; }, [slug]);
  useEffect(() => {
    if (!pack || !relayConfigured()) return;
    const h = new HuntHost(slug, pack, HuntHost.restore(slug));
    setHost(h);
    if (import.meta.env.DEV) (window as unknown as { __hh: unknown }).__hh = h;
    return () => { h.close(); stopMusic(); };
  }, [pack, slug]);
  if (pack === null) return <Shell><div className="ch-wait" style={{ paddingTop: '30vh' }}><B stack en="Hunt not found" fr="Chasse introuvable" /></div></Shell>;
  if (pack && !relayConfigured()) return <Shell pack={pack}><Backdrop /><div className="ch-wait" style={{ position: 'relative', paddingTop: '28vh' }}><div className="big"><B stack en="The live server is not configured." fr="Le serveur en direct n’est pas configuré." /></div><p style={{ color: 'var(--muted)' }}><B stack en="Set VITE_RELAY_URL, or use the Bingo mode." fr="Définissez VITE_RELAY_URL, ou utilisez le mode Bingo." /></p><Link className="ch-btn" to={`/hunt/${slug}`}><B en="Back" fr="Retour" /></Link></div></Shell>;
  if (!pack || !host) return <Shell pack={pack}><Backdrop /></Shell>;
  return <Shell pack={pack}><HostScreen host={host} slug={slug} /></Shell>;
}

function HostScreen({ host, slug }: { host: HuntHost; slug: string }) {
  useLive(host); useTick(250);
  const fr = useFr();
  const [, force] = useState(0);
  const p = host.pack, ph = host.phase;
  const seen = useRef(host.feed.reduce((n, f) => Math.max(n, f.id), 0));
  // sounds for what the teams do
  useEffect(() => {
    for (const f of host.feed) if (f.id > seen.current) { seen.current = f.id; if (f.kind === 'solve') sfx.ok(); else if (f.kind === 'miss') sfx.bad(); else if (f.kind === 'diya') sfx.diya(); else if (f.kind === 'join') sfx.join(); else if (f.kind === 'unlock') sfx.unlock(); }
  });
  const was = useRef(ph);
  useEffect(() => { if (was.current !== 'ended' && ph === 'ended') sfx.win(); was.current = ph; }, [ph]);
  useEffect(() => openBand(themeOf(p)), [p]);
  useEffect(() => { soundtrackScene(ph === 'lobby' ? 'theme' : ph === 'ended' ? 'party' : 'calm'); }, [ph]);
  useEffect(() => { duckMusic(ph === 'ended' && !soundtrackBanded()); return () => duckMusic(false); }, [ph]); // podium: music sits under the fanfare
  return (
    <div className="ch-hostroot" onPointerDown={unlockAudio}>
      <Backdrop lanterns={false} />
      <Stage>
        <div className="ch-host">
          <div className={`ch-hh ${ph === 'lobby' ? '' : 'compact'}`}>
            <div className="ttl">{ph !== 'ended' && <><h1 className="ch-gold">{p.title.en}</h1>{fr && p.title.fr && <h2>{p.title.fr}</h2>}</>}</div>
            {ph !== 'lobby' && ph !== 'ended' && <Controls host={host} />}
            <div className="ch-ctl">
              <button type="button" className="ch-btn alt" aria-pressed={musicOn()} onClick={() => { unlockAudio(); if (musicOn()) stopMusic(); else startMusic(p.theme); force((n) => n + 1); }}><Music size={20} /><B en="Music" fr="Musique" /></button>
              <button type="button" className="ch-btn alt" aria-label="Sound · Son" aria-pressed={!isMuted()} onClick={() => { setMuted(!isMuted()); force((n) => n + 1); }}>{isMuted() ? <VolumeX size={22} /> : <Volume2 size={22} />}</button>
              <AnswerKeyButton pack={p} />
              <Link to={`/hunt/${slug}`} className="ch-btn alt"><B en="Exit" fr="Quitter" /></Link>
            </div>
          </div>
          {ph === 'lobby' && <Lobby host={host} />}
          {(ph === 'live' || ph === 'paused') && <Live host={host} />}
          {ph === 'ended' && <End host={host} slug={slug} />}
        </div>
      </Stage>
    </div>
  );
}

function Controls({ host }: { host: HuntHost }) {
  return (
    <div className="ch-ctl">
      {host.phase === 'live'
        ? <button type="button" className="ch-btn alt" onClick={() => host.pause()}><B en="Pause" fr="Pause" /></button>
        : <button type="button" className="ch-btn" onClick={() => host.resume()}><B en="Resume" fr="Reprendre" /></button>}
    </div>
  );
}

function Lobby({ host }: { host: HuntHost }) {
  const url = joinUrl(host.code);
  const teams = host.list, many = teams.length > 12;
  return (
    <div className="ch-main ch-lobby">
      <div className="ch-panel ch-qrp">
        <div className="ch-h" style={{ fontSize: 34 }}><B stack en="Scan to join" fr="Scannez pour rejoindre" /></div>
        <JoinQr url={url} code={host.code} title={host.pack.title.en} size={360} label="QR" />
        <div className="code" aria-label={`Room code ${host.code.split('').join(' ')}`}>{host.code}</div>
        <div className="url">{shortUrl(joinUrl())}</div>
        <div style={{ fontSize: 20, color: 'var(--muted)' }}>{host.net === 'open' ? <B en="Server connected" fr="Serveur connecté" /> : <span className="ch-pulse"><B en="Connecting…" fr="Connexion…" /></span>}</div>
      </div>
      <div className="ch-panel" style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div className="ch-h" style={{ fontSize: 34 }}><><N n={teams.length} bare en={['Team', 'Teams']} fr={['Équipe', 'Équipes']} /> {teams.length}/{MAX_TEAMS}</></div>
        {!teams.length && <div className="ch-pulse" style={{ margin: 'auto', textAlign: 'center', fontSize: 30, color: 'var(--muted)' }}><B stack en="Waiting for teams to join…" fr="En attente des équipes…" /></div>}
        <div className="ch-teams" style={many ? { gridTemplateColumns: 'repeat(3,1fr)' } : undefined}>
          {teams.map((t) => (
            <div key={t.peer} className={`ch-team ${t.online ? '' : 'off'}`} style={many ? { height: 46, fontSize: 20 } : undefined}>
              <Emb id={t.emb} style={many ? { width: 32, height: 32 } : undefined} />
              <span className="nm">{t.name}</span>
              <button type="button" className="x" onClick={() => host.kick(t.peer)} aria-label={`Remove ${t.name} · Retirer ${t.name}`}>✕</button>
            </div>
          ))}
        </div>
        <button type="button" className="ch-btn" style={{ minHeight: 96, fontSize: 38, marginTop: 'auto' }} disabled={!teams.some((t) => t.online)} onClick={() => { unlockAudio(); host.start(); }}><B en="Start" fr="Commencer" /></button>
      </div>
    </div>
  );
}

function Live({ host }: { host: HuntHost }) {
  const fr = useFr();
  const p = host.pack, cp = host.cp, rank = host.ranking(), total = host.pub().roundTotal;
  const cards = cardsOf(cp, host.opts);
  const clues = cards.filter((c) => c.hint?.en);
  const hasPassage = !!cp.passage?.en;
  const all = host.allDone, last = host.isLast;
  const n = rank.length, dense = n > 8;
  return (
    <div className="ch-main ch-round">
      <div className="ch-panel ch-clue">
        <h2 className="ch-roundtt ch-gold" data-testid="round-title">
          <B en={`Round ${host.round + 1} of ${host.rounds} — ${cp.title.en}`} fr={cp.title.fr ? `Manche ${host.round + 1} sur ${host.rounds} — ${cp.title.fr}` : undefined} />
        </h2>
        <div className="ch-cluebox" data-testid="clue-area">
          {hasPassage ? (
            <>
              {cp.passage!.en.split(/\n+/).filter(Boolean).map((x, k) => <p key={k} lang="en">{x}</p>)}
              {fr && cp.passage!.fr && cp.passage!.fr.split(/\n+/).filter(Boolean).map((x, k) => <p key={'f' + k} className="fr" lang="fr">{x}</p>)}
            </>
          ) : (
            <>
              <p lang="en">{cp.blurb.en}</p>
              {fr && cp.blurb.fr && <p className="fr" lang="fr">{cp.blurb.fr}</p>}
              {clues.length > 0 && (
                <>
                  <h3><B en="Clues" fr="Indices" /></h3>
                  <ol>{clues.map((c) => <li key={c.id}>{c.hint!.en}{fr && c.hint!.fr && <em className="fr"> · {c.hint!.fr}</em>}</li>)}</ol>
                </>
              )}
            </>
          )}
        </div>
      </div>
      <div className="ch-panel ch-side">
        <div className="ch-h" style={{ fontSize: 28 }}><B en="Progress" fr="Progression" /> · {p.checkpoints.length > 0 ? `${host.round + 1}/${host.rounds}` : ''}</div>
        {!n && <div style={{ margin: 'auto', fontSize: 26 }}><B stack en="No teams yet" fr="Aucune équipe" /></div>}
        <div className={`ch-mini ${dense ? 'dense' : ''}`} data-testid="round-board">
          {rank.map((t) => {
            const done = t.rd >= total && total > 0;
            return (
              <div key={t.peer} className={`ch-minirow ${done ? 'done' : ''}`} style={t.online ? undefined : { opacity: 0.55 }}>
                <Emb id={t.emb} />
                <span className="nm">{t.name}</span>
                <span className="pr">{t.rd}/{total}{done ? ' ✓' : ''}</span>
                <span className="sc">{t.score}</span>
              </div>
            );
          })}
        </div>
        <button type="button" className={`ch-btn ch-next ${all ? 'ready' : ''}`} data-testid="next-round" onClick={() => { unlockAudio(); host.next(); }}>
          {last ? <B en="Finish → podium" fr="Terminer → podium" /> : <B en="Next round ▶" fr="Manche suivante ▶" />}
        </button>
      </div>
    </div>
  );
}

function End({ host, slug }: { host: HuntHost; slug: string }) {
  const rank = host.ranking(), top = rank.slice(0, 3), rest = rank.slice(3), cps = host.pack.checkpoints;
  const th = THEMES[useTheme()], fr = useFr();
  const order = [top[1], top[0], top[2]].map((t, i) => (t ? { t, place: [2, 1, 3][i]! } : null)).filter(Boolean) as { t: PubTeam; place: number }[];
  return (
    <div className="ch-end">
      <Fireworks theme={useTheme()} />
      <h1 className="ch-gold ch-endtitle">{th.endTitle.en}{fr && <em>{th.endTitle.fr}</em>}</h1>
      <div style={{ display: 'flex', gap: 22, margin: '18px 0 0', position: 'relative', zIndex: 2 }}>{cps.map((cp) => <div key={cp.id} style={{ textAlign: 'center' }}><Meter lit size={96} /></div>)}</div>
      <div className="ch-podium">
        {order.map(({ t, place }) => (
          <div key={t.peer} className={`ch-pod p${place}`}>
            <div className="pl">{place}</div>
            <Emb id={t.emb} />
            <div className="nm">{t.name}</div>
            <div className="sc">{t.score}</div>
            <div style={{ fontSize: 22, color: 'var(--muted)' }}>{t.solved}/{host.totalCards()} <N n={host.totalCards()} bare en={['card', 'cards']} fr={['carte', 'cartes']} /> · <N n={t.hints} en={['hint', 'hints']} fr={['indice', 'indices']} /></div>
          </div>
        ))}
        {!order.length && <div className="ch-panel" style={{ fontSize: 34 }}><B stack en="No teams played" fr="Aucune équipe n’a joué" /></div>}
      </div>
      {rest.length > 0 && <div className="ch-rest">{rest.slice(0, 14).map((t, i) => <span key={t.peer} className="ch-chip"><b>{i + 4}</b><Emb id={t.emb} />{t.name} · {t.score}</span>)}</div>}
      <div className="ch-ctl" style={{ position: 'absolute', bottom: 0, right: 0, zIndex: 3 }}>
        <button type="button" className="ch-btn" onClick={() => { HuntHost.forget(slug); location.reload(); }}><B en="New hunt" fr="Nouvelle chasse" /></button>
        <Link to={`/hunt/${slug}`} className="ch-btn alt"><B en="Back to hub" fr="Retour" /></Link>
      </div>
      <BiText v={host.pack.title} className="ch-sr" />
    </div>
  );
}
