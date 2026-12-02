import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EVENTS, LEVELS, type EventItem } from '@/content/events/catalog';
import { Ball, Mascot, Drum } from '../art/hose';
import { Cover, Envelope } from './covers';
import { Confetti, FONTS_MENU, useAppReady, useFonts, usePrefersReduced } from '../ui';
import { sfx, unlockAudio, sfxEnabled } from '../audio';
import { musicPref, musicPlaying, setMusicPref, startMusic, stopMusic } from './music';
import './menu.css';

const GRAIN_COLS = ['#C4412F', '#E8B93C', '#5B7C99', '#6E9C8F', '#FBF6E6'];

/** Film layers: grain canvas (3), scratches/stripes (4), vignette + exposure flicker (5), title-card frame (6). */
function FilmFx({ onFlicker }: { onFlicker: (on: boolean) => void }) {
  const gr = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReduced();
  useEffect(() => {
    const el = gr.current; if (!el) return;
    const S = window.innerWidth < 700 ? 128 : 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d')!, im = g.createImageData(S, S);
    for (let i = 0; i < im.data.length; i += 4) { const v = 90 + Math.random() * 165; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    el.style.backgroundImage = `url(${c.toDataURL('image/png')})`; el.style.backgroundSize = `${S}px ${S}px`;
  }, []);
  useEffect(() => {
    if (reduced) return;
    let t: ReturnType<typeof setTimeout>, t2: ReturnType<typeof setTimeout>;
    const loop = () => { t = setTimeout(() => { onFlicker(true); t2 = setTimeout(() => onFlicker(false), 90); loop(); }, 2500 + Math.random() * 3500); };
    loop();
    return () => { clearTimeout(t); clearTimeout(t2); onFlicker(false); };
  }, [reduced, onFlicker]);
  return (
    <>
      <div ref={gr} className="ev-grain" aria-hidden />
      <div className="ev-stripes" aria-hidden><i className="s1" /><i className="s2" /></div>
      <div className="ev-vig" aria-hidden />
      <div className="ev-frame" aria-hidden>
        {[['tl', 0], ['tr', 90], ['br', 180], ['bl', 270]].map(([n, r]) => (
          <svg key={n as string} className={`co ${n}`} viewBox="0 0 48 48" style={{ transform: `rotate(${r}deg)` }}><path d="M6,6 H40 M6,6 V40" stroke="#F1E4C3" strokeWidth="3" strokeLinecap="round" /><path d="M14,14 l7,7 l-7,7 l-7,-7z" fill="#E8B93C" stroke="#14100C" strokeWidth="2.5" strokeLinejoin="round" /></svg>
        ))}
        <div className="bulbs">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 140}ms` }} />)}</div>
      </div>
    </>
  );
}

const Lupa = () => <svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden><circle cx="20" cy="20" r="13" fill="#FBF6E6" stroke="#14100C" strokeWidth="5" /><path d="M30,30 L43,43" stroke="#14100C" strokeWidth="8" strokeLinecap="round" /><path d="M13,16 a8,8 0 0 1 7,-5" stroke="#5B7C99" strokeWidth="3" fill="none" strokeLinecap="round" /></svg>;
const Wavy = () => <svg className="ev-wavy" viewBox="0 0 400 14" preserveAspectRatio="none" aria-hidden><path d="M0,7 Q25,-3 50,7 T100,7 T150,7 T200,7 T250,7 T300,7 T350,7 T400,7" fill="none" stroke="#14100C" strokeWidth="4" strokeLinecap="round" /></svg>;

function BingoCard({ ev, go, level }: { ev: EventItem; go: (to: string) => void; level: string | null }) {
  const fr = ev.lang.includes('FR');
  const vs = ev.versions ?? [];
  const [sel, setSel] = useState<string | null>(null);
  const pick = vs.find((v) => v.level === (level ?? sel)) ?? vs.find((v) => v.level === sel) ?? vs[0];
  const route = pick?.route ?? ev.route, classic = pick?.classicRoute ?? ev.classicRoute!;
  const lv = pick?.level ?? ev.level;
  return (
    <div className={`ev-card ${ev.kind} two`} role="group" aria-label={`${ev.title}. Bingo, level ${lv}, language ${ev.lang}. ${ev.blurb} Choose how to play.`}>
      <div className="ev-cover"><Cover kind={ev.cover} />{ev.age ? <span className="ev-age" aria-hidden>+{ev.age}</span> : null}</div>
      <h3>{ev.title}</h3>
      <p>{ev.blurb}</p>
      <div className="ev-chips"><span className="lv">{lv}</span><span className="lg">{ev.lang}</span>{ev.qr && <span className="qr">QR</span>}</div>
      {vs.length > 1 && !level && <div className="ev-vers" role="group" aria-label="Level versions">{vs.map((v) => <button key={v.id} type="button" className="ev-ver" aria-pressed={pick?.id === v.id} data-level={v.level} aria-label={`${ev.title}, level ${v.level}`} onClick={() => setSel(v.level)}>{v.level}</button>)}</div>}
      <div className="ev-modes">
        <Link to={route} className="ev-mode phones" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(route); }}><span aria-hidden>📱</span> Phones + QR{fr && <small>Téléphones + QR</small>}</Link>
        <Link to={classic} className="ev-mode classic" onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(classic); }}><span aria-hidden>🖥️</span> Classic big screen{fr && <small>Grand écran classique</small>}</Link>
      </div>
    </div>
  );
}

function HuntCard({ ev, go, level }: { ev: EventItem; go: (to: string) => void; level: string | null }) {
  const vs = ev.versions ?? [];
  const pick = level ? vs.find((v) => v.level === level) : undefined;
  const main = pick?.route ?? ev.route;
  const nav = (to: string) => (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(to); };
  return (
    <div className={`ev-card ${ev.kind} two`} role="group" aria-label={`${ev.title}.${ev.age ? ` For ages ${ev.age} and up.` : ''} Clue hunt, ${vs.map((v) => v.level).join(', ')}, language ${ev.lang}. ${ev.blurb}`}>
      <div className="ev-cover"><Cover kind={ev.cover} /><Envelope />{ev.age ? <span className="ev-age" aria-hidden>+{ev.age}</span> : null}</div>
      <h3>{ev.title}</h3>
      <p>{ev.blurb}</p>
      <div className="ev-chips"><span className="lv">{pick ? pick.level : vs.map((v) => v.level).join(' · ')}</span><span className="lg">{ev.lang}</span>{ev.qr && <span className="qr">QR</span>}</div>
      <div className="ev-modes">
        {!level && vs.length > 1 && <div className="ev-vers" role="group" aria-label="Level versions">{vs.map((v) => <Link key={v.id} to={v.route} className="ev-ver" aria-label={`${ev.title}, level ${v.level}`} onClick={nav(v.route)}>{v.level}</Link>)}</div>}
        <Link to={main} className="ev-play" onClick={nav(main)}>{level || vs.length <= 1 ? 'Play' : `Play ${vs[0]!.level}`}</Link>
      </div>
    </div>
  );
}

function Card({ ev, go }: { ev: EventItem; go: (to: string) => void }) {
  return (
    <Link to={ev.route} className={`ev-card ${ev.kind}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(ev.route); }}
      aria-label={`${ev.title}.${ev.age ? ` For ages ${ev.age} and up.` : ''} ${ev.kind === 'bingo' ? 'Bingo' : 'Clue hunt'}, level ${ev.level}, language ${ev.lang}. ${ev.blurb} Play.`}>
      <div className="ev-cover"><Cover kind={ev.cover} />{ev.kind === 'hunt' && <Envelope />}{ev.age ? <span className="ev-age" aria-hidden>+{ev.age}</span> : null}</div>
      <h3>{ev.title}</h3>
      <p>{ev.blurb}</p>
      <div className="ev-chips"><span className="lv">{ev.level}</span><span className="lg">{ev.lang}</span>{ev.qr && <span className="qr">QR</span>}</div>
      <span className="ev-play" aria-hidden>Play</span>
    </Link>
  );
}

function JoinDialog({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const [code, setCode] = useState('');
  const ok = /^[A-Z0-9]{4,8}$/.test(code);
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onClose]);
  const go = (kind: 'bingo' | 'hunt') => { if (ok) nav(`/${kind}/join/${code}`); };
  return (
    <div className="ev-modal" onClick={onClose}>
      <div className="ev-dialog" role="dialog" aria-modal="true" aria-labelledby="ev-jt" onClick={(e) => e.stopPropagation()}>
        <h2 id="ev-jt">Join with a code</h2>
        <label htmlFor="ev-code">Room code on the big screen</label>
        <input id="ev-code" value={code} autoFocus autoComplete="off" autoCapitalize="characters" placeholder="ABCD" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} onKeyDown={(e) => { if (e.key === 'Enter') go('bingo'); }} />
        <div className="ev-dbtns">
          <button type="button" className="ev-btn red" disabled={!ok} onClick={() => go('bingo')}>Bingo</button>
          <button type="button" className="ev-btn blue" disabled={!ok} onClick={() => go('hunt')}>Clue Hunt</button>
        </div>
        <button type="button" className="ev-btn ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

export default function EventsMenu() {
  useFonts('menu', FONTS_MENU); useAppReady();
  const nav = useNavigate();
  const reduced = usePrefersReduced();
  const [level, setLevel] = useState<string | null>(null);
  const [flick, setFlick] = useState(false);
  const [music, setMusic] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [join, setJoin] = useState(false);
  const [intro, setIntro] = useState(true);
  const have = useMemo(() => new Set(EVENTS.flatMap((e) => (e.versions ? e.versions.map((v) => v.level) : [e.level]))), []);
  const shown = EVENTS.filter((e) => !level || (e.versions ? e.versions.some((v) => v.level === level) : e.level === level));
  const bingo = shown.filter((e) => e.kind === 'bingo'), hunt = shown.filter((e) => e.kind === 'hunt');

  useEffect(() => { const t = setTimeout(() => setIntro(false), reduced ? 250 : 1700); return () => clearTimeout(t); }, [reduced]);
  // saved preference: music starts after the first gesture (browsers need one)
  useEffect(() => {
    if (!musicPref()) return;
    const f = () => { unlockAudio(); startMusic(); setMusic(true); window.removeEventListener('pointerdown', f); };
    window.addEventListener('pointerdown', f);
    return () => window.removeEventListener('pointerdown', f);
  }, []);
  useEffect(() => () => stopMusic(), []);
  const toggleMusic = () => {
    unlockAudio();
    if (musicPlaying()) { stopMusic(); setMusicPref(false); setMusic(false); } else { startMusic(); setMusicPref(true); setMusic(true); }
  };
  const go = (to: string) => {
    if (sfxEnabled()) sfx('pop');
    stopMusic();
    if (reduced) { nav(to); return; }
    setLeaving(true); setTimeout(() => nav(to), 600);
  };
  const title = [['BINGO', '&'], ['CLUE', 'HUNT']];
  let li = 0;

  return (
    <div className={`ev ${intro ? 'intro' : ''} ${leaving ? 'leaving' : ''} ${flick ? 'flick' : ''}`} onPointerDown={unlockAudio}>
      <div className="ev-scroll">
        <header className="ev-head">
          <div className="ev-mascot"><Mascot /></div>
          <div className="ev-titlebox">
            <h1 className="ev-title" aria-label="Bingo and Clue Hunt">
              {title.map((line, r) => (
                <span key={r} className="ln" aria-hidden>{line.map((w, wi) => (
                  <span key={wi} className={`w ${w === '&' ? 'amp' : ''}`}>{[...w].map((ch) => <span key={li} className="lt" style={{ '--i': li++ } as CSSProperties}>{ch}</span>)}</span>
                ))}</span>
              ))}
            </h1>
            <p className="ev-sub">English with Bola Bo</p>
          </div>
          <div className="ev-drumbox"><Drum size={340} /></div>
        </header>

        <div className="ev-bar">
          <div className="ev-levels" role="group" aria-label="Level">
            <span className="lbl">Level</span>
            {LEVELS.map((l) => {
              const has = have.has(l), on = level === l;
              return (
                <button key={l} type="button" className={`ev-chip ${on ? 'on' : ''} ${has ? '' : 'empty'}`} aria-pressed={on} title={has ? undefined : `No activities at ${l} yet`} onClick={() => setLevel(on ? null : l)}>{l}{on && <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden><path d="M2,6 L5,9 L10,3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</button>
              );
            })}
            {level && <button type="button" className="ev-clear" onClick={() => setLevel(null)}>All levels</button>}
          </div>
          <button type="button" className="ev-btn blue ev-joinbtn" onClick={() => setJoin(true)}>Join with a code</button>
        </div>

        <main className="ev-secs">
          {level && bingo.length + hunt.length === 0 && <p className="ev-soon" role="status">No activities at {level} yet — coming soon <button type="button" className="ev-clear" onClick={() => setLevel(null)}>Show all levels</button></p>}
          <section hidden={!!level && bingo.length + hunt.length === 0} className="ev-sec bingo" aria-labelledby="sec-bingo">
            <div className="ev-sech"><span className="ic"><Ball size={64} num="B7" seed={2} /></span><h2 id="sec-bingo">BINGO</h2></div><Wavy />
            <div className="ev-grid">{bingo.map((e) => e.classicRoute ? <BingoCard key={e.slug + e.kind} ev={e} go={go} level={level} /> : <Card key={e.slug + e.kind} ev={e} go={go} />)}{bingo.length === 0 && <p className="ev-none">No bingo at this level yet.</p>}</div>
          </section>
          <section hidden={!!level && bingo.length + hunt.length === 0} className="ev-sec hunt" aria-labelledby="sec-hunt">
            <div className="ev-sech"><span className="ic lupa"><Lupa /></span><h2 id="sec-hunt">CLUE HUNT</h2></div><Wavy />
            <div className="ev-grid">{hunt.map((e) => <HuntCard key={e.slug + e.kind} ev={e} go={go} level={level} />)}{hunt.length === 0 && <p className="ev-none">No clue hunt at this level yet.</p>}</div>
          </section>
        </main>
        <footer className="ev-foot"><Link to="/games" className="ev-btn ghost">Back to games</Link></footer>
      </div>

      <div className="ev-floor" aria-hidden>
        {GRAIN_COLS.slice(0, 5).map((c, i) => <span key={i} className={`b b${i}`} style={{ '--d': `${i * 180}ms` } as CSSProperties}><Ball size={100} color={c === '#FBF6E6' ? '#C4412F' : c} num={['B7', 'I22', 'N38', 'G51', 'O69'][i]} seed={i} /></span>)}
      </div>
      <FilmFx onFlicker={setFlick} />
      <button type="button" className="ev-mute" aria-pressed={music} aria-label={music ? 'Turn the music off' : 'Turn the music on'} onClick={toggleMusic}>
        <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden><path d="M12,24 V8 L26,5 V21" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><circle cx="9" cy="24" r="4" fill="currentColor" /><circle cx="23" cy="21" r="4" fill="currentColor" />{!music && <path d="M3,29 L29,3" stroke="#C4412F" strokeWidth="3.5" strokeLinecap="round" />}</svg>
      </button>
      {!reduced && intro && <Confetti count={40} seconds={1.4} burst colors={['#C4412F', '#E8B93C', '#5B7C99', '#6E9C8F']} />}
      {join && <JoinDialog onClose={() => setJoin(false)} />}
    </div>
  );
}
