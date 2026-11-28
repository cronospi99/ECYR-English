import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { makeId } from '@/lib/relay';
import { loadPack, packSlugs } from '@/lib/clueHunt/packs';
import type { HuntCard, HuntCheckpoint, HuntOpts, HuntPack, TeamProg } from '@/lib/clueHunt/types';
import { usesFr, allCards, answerOf, cardsOf, cleanProg, cpDone, cpDoneCount, emptyProg, fiftyFifty, hintCount, hitCount, isUnlocked, lastSolveAt, missCount, score, solvedCount, tryUnlock, trySolve, useHint, type SolveResult } from '@/lib/clueHunt/progress';
import { B, BiText, N, Backdrop, fmtElapsed, fmtTime, useAppReady, useHuntFonts, useLive, useTick } from './ui';
import { EMBLEMS, shortLabel } from './art';
import { THEMES, CpIcon, Emb, Fx, HeroMark, Meter, Shell, useBi, useFr, useTheme } from './themes';
import { HuntClient, cleanName, probeRoom } from './live';
import { sfx, unlockAudio } from './sfx';

const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
const savedName = () => ls.get('hunt:name');
const savedEmb = () => { const e = ls.get('hunt:emb'); return EMBLEMS.some((x) => x.id === e) ? e : 'diya'; };

/* ------------------------------------------------------------------ join */
type Probe = { code: string; state: 'wait' | 'err' | 'ok'; pack?: HuntPack };
export function HuntJoin() {
  useHuntFonts(); useAppReady();
  const { code: param } = useParams();
  const nav = useNavigate();
  const [code, setCode] = useState((param ?? '').toUpperCase());
  const [probe, setProbe] = useState<Probe | null>(() => (/^[A-Z0-9]{4,8}$/.test((param ?? '').toUpperCase()) ? { code: (param ?? '').toUpperCase(), state: 'wait' } : null));
  const [name, setName] = useState(savedName());
  const [emb, setEmb] = useState(savedEmb());
  const [list, setList] = useState<{ slug: string; title: string; level: string }[]>([]);
  useEffect(() => {
    let on = true;
    void Promise.all(packSlugs().map((s) => loadPack(s).then((p) => (p ? { slug: s, title: p.title.en, level: p.level ?? 'A2' } : null)))).then((r) => on && setList(r.filter((x): x is { slug: string; title: string; level: string } => !!x)));
    return () => { on = false; };
  }, []);
  const waitCode = probe?.state === 'wait' ? probe.code : '';
  useEffect(() => {
    if (!waitCode) return;
    return probeRoom(waitCode, (slug) => {
      if (!slug) { setProbe({ code: waitCode, state: 'err' }); return; }
      void loadPack(slug).then((p) => setProbe(p ? { code: waitCode, state: 'ok', pack: p } : { code: waitCode, state: 'err' }));
    });
  }, [waitCode]);
  const codeOk = /^[A-Z0-9]{4,8}$/.test(code);
  const nameOk = cleanName(name).length >= 2;
  const go = () => { if (!nameOk || !probe) return; unlockAudio(); ls.set('hunt:name', cleanName(name)); ls.set('hunt:emb', emb); nav(`/hunt/play/${probe.code}`); };

  if (probe?.state === 'ok' && probe.pack) {
    const pk = probe.pack, diwali = pk.theme === 'diwali' || !pk.theme, fr = usesFr(pk);
    return (
      <Shell pack={pk} className="scroll">
        <Backdrop />
        <main className="ch-page">
          <div className="ch-hero">
            <HeroMark />
            <h1 className="ch-gold">{pk.title.en}</h1>
            {fr && pk.title.fr && <h2>{pk.title.fr}</h2>}
            <p style={{ margin: '8px auto 0' }}><B en={`Room ${probe.code}`} fr={`Salle ${probe.code}`} /></p>
          </div>
          <form className="ch-panel" onSubmit={(e) => { e.preventDefault(); go(); }} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label className="ch-lbl" htmlFor="h-name"><B en="Team name" fr="Nom de l’équipe" /></label>
              <input id="h-name" className="ch-in" value={name} onChange={(e) => setName(e.target.value.slice(0, 18))} placeholder={diwali ? 'Team Lotus' : 'Team Spark'} autoComplete="off" autoFocus />
            </div>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="ch-lbl"><B en="Team emblem" fr="Emblème de l’équipe" /></legend>
              <div className="ch-emgrid">
                {EMBLEMS.map((e) => (
                  <button key={e.id} type="button" className="ch-em" aria-pressed={emb === e.id} aria-label={diwali ? e.name.en : `Emblem ${EMBLEMS.indexOf(e) + 1}`} onClick={() => setEmb(e.id)}>
                    <Emb id={e.id} className="ch-emb ch-embpick" />{diwali && <span>{e.name.en}{fr && <em className="ch-fr" style={{ display: 'block' }}>{e.name.fr}</em>}</span>}
                  </button>
                ))}
              </div>
            </fieldset>
            <button type="submit" className="ch-btn" style={{ minHeight: 60, fontSize: 22 }} disabled={!nameOk}><B en="Join" fr="Rejoindre" /></button>
            <button type="button" className="ch-link" onClick={() => setProbe(null)}><B en="Use a different code" fr="Utiliser un autre code" /></button>
          </form>
        </main>
      </Shell>
    );
  }
  return (
    <Shell neutral className="scroll">
      <main className="ch-page">
        <div className="ch-hero">
          <h1>Join a game</h1>
          <p>Type the room code shown on the big screen.</p>
        </div>
        <form className="ch-panel" onSubmit={(e) => { e.preventDefault(); if (codeOk) setProbe({ code, state: 'wait' }); }} style={{ display: 'grid', gap: 14 }}>
          <div>
            <label className="ch-lbl" htmlFor="h-code">Room code</label>
            <input id="h-code" className="ch-in" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)); if (probe?.state === 'err') setProbe(null); }} placeholder="ABCD" autoCapitalize="characters" autoComplete="off" inputMode="text" autoFocus={!param} style={{ textAlign: 'center', letterSpacing: '.2em', fontSize: 30, fontWeight: 800, minHeight: 64 }} />
          </div>
          {probe?.state === 'wait' && <div role="status" className="ch-pulse" style={{ textAlign: 'center', fontWeight: 700 }}>Connecting to room {probe.code}…</div>}
          {probe?.state === 'err' && <div role="alert" style={{ color: 'var(--bad)', fontWeight: 700 }}>No game found with code {probe.code}. Check the code on the big screen, or ask your teacher to start the game.</div>}
          <button type="submit" className="ch-btn" style={{ minHeight: 60, fontSize: 22 }} disabled={!codeOk || probe?.state === 'wait'}>Continue</button>
        </form>
        {list.length > 0 && (
          <section style={{ marginTop: 22 }} aria-labelledby="hl">
            <h2 id="hl" className="ch-h" style={{ fontSize: 20 }}>No room? Play on this device</h2>
            <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
              {list.map((p) => <Link key={p.slug} to={`/hunt/local/${p.slug}`} className="ch-btn alt ch-localbtn" onClick={unlockAudio}><span>{p.title}</span><b className="ch-lvl">{p.level}</b></Link>)}
              <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 14, margin: 0 }}>Your progress stays on this phone.</p>
            </div>
          </section>
        )}
      </main>
    </Shell>
  );
}

/* ------------------------------------------------------------------ live phone */
export function HuntPlay() {
  useHuntFonts(); useAppReady();
  const { code = '' } = useParams();
  const nav = useNavigate();
  const [client, setClient] = useState<HuntClient | null>(null);
  useEffect(() => {
    const name = savedName();
    if (cleanName(name).length < 2) { nav(`/hunt/join/${code}`, { replace: true }); return; }
    let peer = '';
    try { peer = sessionStorage.getItem('hunt:peer:' + code) ?? ''; } catch { /* ignore */ }
    if (!peer) { peer = 'p' + makeId(); try { sessionStorage.setItem('hunt:peer:' + code, peer); } catch { /* ignore */ } }
    const c = new HuntClient(code.toUpperCase(), peer, cleanName(name), savedEmb());
    setClient(c);
    if (import.meta.env.DEV) (window as unknown as { __hc: unknown }).__hc = c;
    return () => c.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);
  useLive(client); useTick(1000);
  if (!client) return <Shell unknownFr={false}><Backdrop /></Shell>;
  if (client.status !== 'ok') {
    return (
      <Shell unknownFr={false}><Backdrop /><div className="ch-page ch-wait"><div className="big"><B stack en={client.status === 'kicked' ? 'You were removed from the room.' : 'The room is full.'} fr={client.status === 'kicked' ? 'Tu as été retiré de la salle.' : 'La salle est pleine.'} /></div>
        <Link to="/hunt/join" className="ch-btn" style={{ marginTop: 20 }}><B en="Back" fr="Retour" /></Link></div></Shell>
    );
  }
  const ph = client.phase, pack = client.pack;
  const waiting = !client.pub || !pack;
  const finished = !!pack && ph !== 'lobby' && allCards(pack, client.opts).length > 0 && solvedCount(client.prog, pack, client.opts) === allCards(pack, client.opts).length;
  return (
    <Shell pack={pack} className="scroll" unknownFr={false}>
      <Backdrop lanterns={false} />
      <main className="ch-page">
        {client.net !== 'open' && <div role="status" className="ch-chip ch-pulse" style={{ marginBottom: 8 }}><B en="Connecting…" fr="Connexion…" /></div>}
        {waiting && <div className="ch-wait"><div className="big ch-pulse"><B stack en="Joining the room…" fr="Connexion à la salle…" /></div></div>}
        {!waiting && ph === 'lobby' && (
          <div className="ch-wait">
            <Emb id={client.emb} className="ch-bigemb" size={120} style={{ objectFit: 'contain' }} />
            <h1 className="serif" style={{ margin: '8px 0', fontSize: 34 }}>{client.name}</h1>
            <div className="big ch-pulse"><B stack en="Waiting for the teacher to start…" fr="En attente du départ de l’enseignant…" /></div>
            <p style={{ color: 'var(--muted)' }}><><N n={client.pub!.teams.length} en={['team', 'teams']} fr={['équipe', 'équipes']} /> <B en="in the room" fr="dans la salle" /></></p>
            <div className="ch-diyas">{pack!.checkpoints.map((c) => <Meter key={c.id} lit={false} size={44} />)}</div>
          </div>
        )}
        {!waiting && ph !== 'lobby' && (ph === 'ended' || finished) && <Final pack={pack!} prog={client.prog} opts={client.opts} name={client.name} emb={client.emb} total={client.elapsed()} ended={ph === 'ended'} />}
        {!waiting && (ph === 'live' || ph === 'paused') && !finished && (
          <>
            <TopBar name={client.name} emb={client.emb} pack={pack!} prog={client.prog} opts={client.opts} time={fmtTime(client.left())} rank={client.rank()} />
            <Board pack={pack!} prog={client.prog} opts={client.opts} api={{ unlock: (c, t) => client.unlock(c, t), answer: (c, t) => client.answer(c, t), hint: (c) => client.hint(c) }} />
          </>
        )}
      </main>
      {ph === 'paused' && <div className="ch-pause" role="alert"><div><div style={{ fontSize: 60 }} aria-hidden>⏸</div><B stack en="Paused by your teacher" fr="En pause par ton enseignant" /></div></div>}
    </Shell>
  );
}

/* ------------------------------------------------------------------ on this device */
export function HuntLocal() {
  useHuntFonts(); useAppReady();
  const { pack: slug = '' } = useParams();
  const [pack, setPack] = useState<HuntPack | null | undefined>(undefined);
  useEffect(() => { let on = true; void loadPack(slug).then((p) => on && setPack(p)); return () => { on = false; }; }, [slug]);
  if (pack === null) return <Shell><div className="ch-wait" style={{ paddingTop: '30vh' }}><B stack en="Hunt not found" fr="Chasse introuvable" /></div></Shell>;
  if (!pack) return <Shell unknownFr={false}><Backdrop /></Shell>;
  return <LocalGame pack={pack} slug={slug} />;
}
const LOCAL_OPTS: HuntOpts = { codes: false, drafts: false, showText: true };
function LocalGame({ pack, slug }: { pack: HuntPack; slug: string }) {
  const key = `hunt:local:${slug}`;
  const load = () => { try { const v = JSON.parse(ls.get(key) || 'null') as { prog: TeamProg; start: number } | null; return v ? { prog: cleanProg(v.prog), start: Number(v.start) || Date.now() } : { prog: emptyProg(), start: Date.now() }; } catch { return { prog: emptyProg(), start: Date.now() }; } };
  const st = useRef(load());
  const [, force] = useState(0);
  useTick(1000);
  const persist = () => { ls.set(key, JSON.stringify(st.current)); force((n) => n + 1); };
  const api = useMemo(() => ({
    unlock: (cp: string, text: string) => { const ok = tryUnlock(pack, st.current.prog, cp, text); persist(); return ok; },
    answer: (card: string, text: string) => { const r = trySolve(pack, st.current.prog, card, text, LOCAL_OPTS, Date.now() - st.current.start); persist(); return r; },
    hint: (card: string) => { useHint(pack, st.current.prog, card, LOCAL_OPTS); persist(); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [pack]);
  const name = savedName() || 'Your team';
  const emb = savedEmb();
  const total = allCards(pack, LOCAL_OPTS).length, done = solvedCount(st.current.prog, pack, LOCAL_OPTS) === total;
  return (
    <Shell pack={pack} className="scroll">
      <Backdrop lanterns={false} />
      <main className="ch-page">
        {done ? <Final pack={pack} prog={st.current.prog} opts={LOCAL_OPTS} name={name} emb={emb} total={lastSolveAt(st.current.prog)} ended local onReset={() => { st.current = { prog: emptyProg(), start: Date.now() }; persist(); }} />
          : (
            <>
              <TopBar name={name} emb={emb} pack={pack} prog={st.current.prog} opts={LOCAL_OPTS} time={fmtElapsed(Date.now() - st.current.start)} local />
              <Board pack={pack} prog={st.current.prog} opts={LOCAL_OPTS} api={api} />
              <p style={{ textAlign: 'center', color: 'var(--muted)', fontSize: 14 }}><B stack en="Your progress is saved on this device." fr="Ta progression est sauvegardée sur cet appareil." /></p>
            </>
          )}
        <Link to="/hunt/join" className="ch-btn alt" style={{ marginTop: 12, display: 'flex' }}><B en="Back" fr="Retour" /></Link>
      </main>
    </Shell>
  );
}

/* ------------------------------------------------------------------ shared pieces */
function TopBar({ name, emb, pack, prog, opts, time, rank, local }: { name: string; emb: string; pack: HuntPack; prog: TeamProg; opts: HuntOpts; time: string; rank?: number; local?: boolean }) {
  const t = useBi();
  const total = allCards(pack, opts).length, done = solvedCount(prog, pack, opts);
  const hits = hitCount(prog, pack, opts), misses = missCount(prog, pack, opts);
  const choice = allCards(pack, opts).some((c) => c.kind === 'mc' || c.kind === 'tf');
  return (
    <header className="ch-bar" style={{ flexWrap: 'wrap' }}>
      <div className="nm"><Emb id={emb} size={34} /><span>{name}</span></div>
      <span className="ch-chip" aria-label="Points"><b>{score(prog)}</b> pts</span>
      <span className="ch-chip" aria-label={local ? t('Time', 'Temps') : t('Time left', 'Temps restant')}>⏱ {time}</span>
      <div style={{ flexBasis: '100%', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="ch-prog" style={{ flex: 1 }} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label={t('Cards', 'Cartes')}><b style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
        <span style={{ fontWeight: 700, fontSize: 14 }}>{done}/{total} <N n={total} bare en={['card', 'cards']} fr={['carte', 'cartes']} />{rank ? <> · #{rank}</> : null}</span>
        <span style={{ display: 'flex', gap: 2 }}>{pack.checkpoints.map((cp) => <Meter key={cp.id} lit={cpDone(prog, cp, opts)} size={26} />)}</span>
      </div>
      {choice && <div className="ch-score" style={{ flexBasis: '100%' }} aria-label={t(`${hits} right, ${misses} wrong`, `${hits} justes, ${misses} fausses`)}><span className="ok">✓ {hits}</span><span className="no">✗ {misses}</span></div>}
    </header>
  );
}

type Say = (m: string, fx?: 'ok' | 'bad') => void;
interface Api { unlock: (cp: string, text: string) => boolean; answer: (card: string, text: string) => SolveResult; hint: (card: string) => void }

function Board({ pack, prog, opts, api }: { pack: HuntPack; prog: TeamProg; opts: HuntOpts; api: Api }) {
  const theme = useTheme();
  const first = pack.checkpoints.find((c) => isUnlocked(prog, c, opts) && !cpDone(prog, c, opts)) ?? pack.checkpoints[0];
  const [open, setOpen] = useState<string | null>(null);
  const cur = open ?? first?.id ?? null;
  const [toast, setToast] = useState(''), [tbad, setTbad] = useState(false), [ttop, setTtop] = useState<number | undefined>();
  const [fx, setFx] = useState<{ kind: 'ok' | 'bad'; n: number } | null>(null);
  const tm = useRef(0);
  const say = useCallback<Say>((m, kind) => {
    if (kind && theme !== 'diwali') setFx({ kind, n: Date.now() });
    if (kind === 'bad' && theme === 'diwali') return;
    if (!m) return;
    if (theme === 'cellphone-case') setTtop(Math.round((document.querySelector('.ch-bar')?.getBoundingClientRect().bottom ?? 0) + 8));
    setToast(m); setTbad(kind === 'bad'); window.clearTimeout(tm.current); tm.current = window.setTimeout(() => setToast(''), theme === 'cellphone-case' ? 3000 : 2600);
  }, [theme]);
  return (
    <>
      {pack.checkpoints.map((cp, i) => (
        <Checkpoint key={cp.id} cp={cp} index={i} pack={pack} prog={prog} opts={opts} api={api} open={cur === cp.id} onToggle={() => setOpen(cur === cp.id ? '' : cp.id)} say={say} />
      ))}
      <Fx fx={fx} />
      {toast && <div className={`ch-toast ${tbad ? 'bad' : ''}`} role="status" style={ttop ? { top: ttop } : undefined}>{toast}</div>}
    </>
  );
}

function Checkpoint({ cp, index, pack, prog, opts, api, open, onToggle, say }: { cp: HuntCheckpoint; index: number; pack: HuntPack; prog: TeamProg; opts: HuntOpts; api: Api; open: boolean; onToggle: () => void; say: Say }) {
  const theme = useTheme(), fr = useFr(), th = THEMES[theme];
  const unlocked = isUnlocked(prog, cp, opts), done = cpDone(prog, cp, opts), cards = cardsOf(cp, opts);
  const solved = cards.filter((c) => prog.solved[c.id]).length;
  const [code, setCode] = useState(''), [bad, setBad] = useState(false);
  const [story, setStory] = useState(solved === 0);
  const was = useRef(done);
  useEffect(() => { if (done && !was.current) { sfx.diya(); say(fr ? `${th.litMsg.en} · ${th.litMsg.fr}` : th.litMsg.en, 'ok'); } was.current = done; }, [done, say, th, fr]);
  const tryCode = () => {
    unlockAudio();
    if (api.unlock(cp.id, code)) { sfx.unlock(); setStory(true); say(fr ? '🔓 Checkpoint opened! · Étape ouverte !' : '🔓 Checkpoint opened!'); setBad(false); setCode(''); } else { sfx.bad(); setBad(true); }
  };
  const showPassage = unlocked && !!cp.passage?.en && opts.showText !== false;
  return (
    <section className={`ch-cp ${done ? 'done' : ''}`} aria-label={cp.title.en}>
      <button type="button" className="hd" aria-expanded={open} onClick={onToggle}>
        <CpIcon icon={cp.icon} index={index} locked={!unlocked} />
        <span className="tt"><B stack en={cp.title.en} fr={cp.title.fr} /></span>
        <span className="st">{!unlocked ? <B stack en="🔒 Locked" fr="Verrouillé" /> : done ? <B stack en="✓ Done" fr="Terminé" /> : <>{solved}/{cards.length}</>}<Meter lit={done} size={30} /></span>
      </button>
      {open && (
        <div className="body">
          <p style={{ margin: 0, color: 'var(--muted)' }}><BiText v={cp.blurb} stack /></p>
          {!unlocked ? (
            <form className="ch-lock" onSubmit={(e) => { e.preventDefault(); tryCode(); }}>
              <p><B stack en="Find the poster hidden in the room and type its secret word." fr="Trouvez l’affiche cachée dans la salle et tapez son mot secret." /></p>
              <div><label className="ch-lbl" htmlFor={`cd-${cp.id}`}><B en="Secret word" fr="Mot secret" /></label>
                <input id={`cd-${cp.id}`} className="ch-in" value={code} onChange={(e) => { setCode(e.target.value); setBad(false); }} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-invalid={bad} aria-describedby={bad ? `cde-${cp.id}` : undefined} style={{ textTransform: 'uppercase', letterSpacing: '.12em', fontWeight: 800 }} /></div>
              {bad && <div id={`cde-${cp.id}`} role="alert" style={{ color: 'var(--bad)', fontWeight: 700 }}><B stack en="That is not the secret word. Look again!" fr="Ce n’est pas le mot secret. Cherche encore !" /></div>}
              <button type="submit" className="ch-btn" disabled={!code.trim()}><B en="Unlock" fr="Débloquer" /></button>
            </form>
          ) : (
            <>
              {showPassage && (
                <div className="ch-passage" data-open={story}>
                  <button type="button" className="ph" aria-expanded={story} aria-controls={`ps-${cp.id}`} onClick={() => setStory(!story)}>
                    <span aria-hidden>📖</span><B en="Read the story" fr="Lire l’histoire" /><span className="chev" aria-hidden>{story ? '▲' : '▼'}</span>
                  </button>
                  {story && <div id={`ps-${cp.id}`} className="pt" lang="en">{cp.passage!.en.split(/\n+/).filter(Boolean).map((x, k) => <p key={k}>{x}</p>)}{fr && cp.passage!.fr && cp.passage!.fr.split(/\n+/).filter(Boolean).map((x, k) => <p key={'f' + k} className="fr" lang="fr">{x}</p>)}</div>}
                </div>
              )}
              {cards.map((c) => <Card key={c.id} c={c} pack={pack} prog={prog} api={api} say={say} />)}
            </>
          )}
        </div>
      )}
    </section>
  );
}

type Fb = { kind: 'ok' | 'bad' | 'nudge' | 'empty'; n: number } | null;
const LETTERS = ['A', 'B', 'C', 'D'];
function Card({ c, pack, prog, api, say }: { c: HuntCard; pack: HuntPack; prog: TeamProg; api: Api; say: Say }) {
  const fr = useFr(), theme = useTheme();
  const s = prog.solved[c.id];
  const [val, setVal] = useState(''), [fb, setFb] = useState<Fb>(null), [ask, setAsk] = useState(false), [picked, setPicked] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const hinted = prog.hints.includes(c.id);
  const label = s ? c.label : shortLabel(c);
  const choice = c.kind === 'mc' || c.kind === 'tf';
  const ans = answerOf(c);
  const handle = (r: SolveResult) => {
    if (r.ok) { sfx.ok(); setFb(null); say(`+${r.pts} pts ✨`, 'ok'); }
    else if (r.reason === 'miss') { sfx.bad(); setShake(Date.now()); say(fr ? 'Not this time · Pas cette fois' : 'Not this time', 'bad'); }
    else if (r.reason === 'nudge') { sfx.tap(); setFb({ kind: 'nudge', n: Date.now() }); }
    else { sfx.bad(); setShake(Date.now()); setFb({ kind: 'bad', n: Date.now() }); say(fr ? 'Not yet… · Pas encore…' : 'Not yet…', 'bad'); }
  };
  const check = () => {
    unlockAudio();
    if (!val.trim()) { setFb({ kind: 'empty', n: Date.now() }); return; }
    handle(api.answer(c.id, val));
  };
  const choose = (v: string) => { unlockAudio(); setPicked(v); handle(api.answer(c.id, v)); };
  const gone = c.kind === 'mc' && hinted ? new Set(fiftyFifty(c)) : new Set<number>();
  const rightKey = c.kind === 'mc' ? String(c.correct) : String(c.correct === true);
  const choices: { key: string; en: string }[] = c.kind === 'mc'
    ? (c.options ?? []).map((o, i) => ({ key: String(i), en: o }))
    : [{ key: 'true', en: 'True' }, { key: 'false', en: 'False' }];
  const hasHint = !!c.hint?.en;
  return (
    <article className={`ch-card ${s ? (s.miss ? 'missed' : 'solved') : ''} ${shake ? 'shake' : ''}`} key={shake} aria-label={label.en} data-kind={c.kind}>
      <div className="lb"><span>{label.en}{fr && label.fr && <em className="ch-fr"> · {label.fr}</em>}</span>{s && (s.miss ? <span className="pts miss">0</span> : <span className="pts">+{s.pts}</span>)}</div>
      <p className="en" lang="en">{c.prompt.en}</p>
      {fr && c.prompt.fr && <p className="fr" lang="fr">{c.prompt.fr}</p>}
      {choice && (
        <>
          {!s && <div className="ch-once"><B en="One try only. Choose carefully!" fr="Un seul essai. Choisis bien !" /></div>}
          <div className={`ch-opts ${c.kind}`} role="group" aria-label="Options">
            {choices.map((o, i) => {
              const state = s ? (o.key === rightKey ? 'right' : picked === o.key ? 'wrong' : '') : '';
              if (!s && c.kind === 'mc' && gone.has(i)) return null;
              return (
                <button key={o.key} type="button" className={`ch-opt ${state}`} disabled={!!s} aria-pressed={picked === o.key} onClick={() => choose(o.key)}>
                  {c.kind === 'mc' && <span className="lt">{LETTERS[i]}</span>}
                  <span className="tx">{o.en}{c.kind === 'tf' && fr && <em className="ch-fr"> · {o.key === 'true' ? 'Vrai' : 'Faux'}</em>}</span>
                  {state === 'right' && <span className="mk" aria-label="correct">✓</span>}
                  {state === 'wrong' && <span className="mk" aria-label="wrong">✗</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
      {s ? (
        <div className={`ch-ans ${s.miss ? 'miss' : ''}`} role="status">
          {s.miss && <div className="mm"><B en="Not this time." fr="Pas cette fois." /></div>}
          <b>{s.miss ? <B en="The correct answer: " fr="La bonne réponse : " /> : '✓ '}{ans.en}</b>{fr && ans.fr && ans.fr !== ans.en && <em className="ch-fr" style={{ fontFamily: 'var(--font-display)' }}> · {ans.fr}</em>}
          <div className="ff">💡 {c.funFact.en}{fr && c.funFact.fr && <><br /><em>{c.funFact.fr}</em></>}</div>
        </div>
      ) : (
        <>
          {!choice && (
            <>
              <form onSubmit={(e) => { e.preventDefault(); check(); }}>
                <label className="ch-lbl" htmlFor={`a-${c.id}`} style={{ marginTop: 12 }}><B en="Your answer" fr="Ta réponse" /></label>
                <div className="row" style={{ marginTop: 0 }}>
                  <input id={`a-${c.id}`} className="ch-in" value={val} onChange={(e) => { setVal(e.target.value); setFb(null); }} autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="send" />
                  <button type="submit" className="ch-btn"><B stack en="Check" fr="Vérifier" /></button>
                </div>
              </form>
              <div className={`ch-fb ${fb?.kind === 'bad' || fb?.kind === 'empty' ? 'bad' : ''}`} role="status" aria-live="polite">
                {fb?.kind === 'bad' && <B en="Not yet. Try again!" fr="Pas encore. Essaie encore !" />}
                {fb?.kind === 'nudge' && <span style={{ color: 'var(--warn, #7a4a00)' }}><B en="Almost! Write it in English or French" fr="Presque ! Écris-le en anglais ou en français" /></span>}
                {fb?.kind === 'empty' && <B en="Write an answer" fr="Écris une réponse" />}
              </div>
            </>
          )}
          {hinted && (c.kind === 'mc' ? <div className="ch-hint" role="note">💡 <B en="50/50: two wrong answers were removed." fr="50/50 : deux mauvaises réponses ont été retirées." /></div>
            : hasHint ? <div className="ch-hint" role="note">💡 {c.hint!.en}{fr && c.hint!.fr && <><br /><span className="fr">{c.hint!.fr}</span></>}</div> : null)}
          {!hinted && (c.kind !== 'tf' || hasHint) && (ask ? (
            <div className="ch-hint" role="alert">
              <B stack en={`A hint costs ${pack.scoring.hintCost} points. Use it?`} fr={`Un indice coûte ${pack.scoring.hintCost} points. L’utiliser ?`} />
              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <button type="button" className="ch-btn sm" onClick={() => { api.hint(c.id); setAsk(false); }}><B en="Yes" fr="Oui" /></button>
                <button type="button" className="ch-btn sm alt ch-no" onClick={() => setAsk(false)}><B en="No" fr="Non" /></button>
              </div>
            </div>
          ) : (
            <button type="button" className="ch-link" onClick={() => setAsk(true)}>💡 {c.kind === 'mc' ? <B en="50/50" fr="50/50" /> : <B en="Hint" fr="Indice" />} (−{pack.scoring.hintCost})</button>
          ))}
        </>
      )}
      {theme === 'cellphone-case' && <span className="ch-time" aria-hidden>{s ? (s.miss ? '!' : '✓✓') : '…'}</span>}
    </article>
  );
}

function Final({ pack, prog, opts, name, emb, total, ended, local, onReset }: { pack: HuntPack; prog: TeamProg; opts: HuntOpts; name: string; emb: string; total: number; ended: boolean; local?: boolean; onReset?: () => void }) {
  const th = THEMES[useTheme()];
  const done = solvedCount(prog, pack, opts), n = allCards(pack, opts).length;
  const hits = hitCount(prog, pack, opts), misses = missCount(prog, pack, opts);
  const t = lastSolveAt(prog) || total;
  useEffect(() => { if (ended) sfx.win(); }, [ended]);
  const cpn = cpDoneCount(prog, pack, opts), lit = th.lit(cpn);
  return (
    <div className="ch-final" aria-live="polite">
      <div className="ch-diyas">{pack.checkpoints.map((cp) => <Meter key={cp.id} lit={cpDone(prog, cp, opts)} size={56} />)}</div>
      <h1 className="ch-gold ch-ftitle" style={{ margin: 0 }}>{ended ? <B stack en="Well done!" fr="Bien joué !" /> : <B stack en="All cards answered!" fr="Toutes les cartes sont traitées !" />}</h1>
      <Emb id={emb} className="ch-bigemb" size={96} style={{ objectFit: 'contain', marginTop: 8 }} />
      <div className="nm">{name}</div>
      <div className="sc ch-gold">{score(prog)}</div>
      <div style={{ color: 'var(--muted)', fontWeight: 700 }}><B en="points" fr="points" /></div>
      <div className="stats">
        <div><b>{done}/{n}</b><span><N n={n} bare en={['card', 'cards']} fr={['carte', 'cartes']} /></span></div>
        <div><b>{cpn}/{pack.checkpoints.length}</b><span><B stack en={lit.en} fr={lit.fr} /></span></div>
        <div><b>{fmtElapsed(t)}</b><span><B stack en="time" fr="temps" /></span></div>
      </div>
      {(misses > 0 || pack.checkpoints.some((cp) => cp.cards.some((c) => c.kind === 'mc' || c.kind === 'tf'))) && <div className="ch-score" style={{ justifyContent: 'center' }}><span className="ok">✓ {hits}</span><span className="no">✗ {misses}</span></div>}
      <div style={{ color: 'var(--muted)' }}><B en={`${hintCount(prog)} ${hintCount(prog) === 1 ? 'hint' : 'hints'} used`} fr={`${hintCount(prog)} ${hintCount(prog) < 2 ? 'indice utilisé' : 'indices utilisés'}`} /></div>
      <div className="ch-show"><B stack en="Show this screen to your teacher" fr="Montre cet écran à ton enseignant" /></div>
      {local && onReset && <button type="button" className="ch-btn alt" style={{ marginTop: 14 }} onClick={onReset}><B en="Start over" fr="Recommencer" /></button>}
    </div>
  );
}
