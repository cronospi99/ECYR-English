/* The animated tutorial of Too Good to Be True (impostor words): the board, a turn with its timer, an impostor
   caught, a real word that costs points, the next board and the podium. The game is an HTML module in an
   iframe (public/modules/two-truths/too-good-to-be-true.html); it asks for this layer with a message, and
   sends the teams and boards the teacher has set up. */
import { useMemo } from 'react';
import { Check, Play, Siren, Timer, Trophy } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { Tutorial, type SceneProps, type TutorialTheme } from './Tutorial';
import type { Clock } from './timeline';
import { Hand, appear, bump, clamp01, easeInOut, easeOut, lerp, pop, ramp } from './kit';
import { CARDS, HIT, MISS, TURN_SECS, tgtbtSteps, type TgtbtSet } from './tgtbtScript';

const FONT = "'Bricolage Grotesque','Baloo 2',Inter,system-ui,sans-serif";
const C = { card: '#22134B', line: '#3E2C7A', ink: '#F6F2FF', dim: '#B3A6D9', blue: '#3D8BFF', red: '#FF4D5E', green: '#2BD67B', gold: '#FFC83D' };
const TEAM = [C.blue, C.red, C.green, C.gold];
const THEME: TutorialTheme = {
  bg: 'radial-gradient(120% 90% at 82% -10%, #3A1C6E 0%, #1D0A39 46%, #1D0A39 100%)',
  panel: C.card, line: '#59419f', ink: C.ink, dim: C.dim, accent: C.gold, onAccent: '#2a1d00', font: FONT,
};

/* ------------------------------------------------------------------ the words (from the game's own bank) */
interface Word { w: string; es?: string; syn?: string; like?: string }
const REAL: Word[] = [
  { w: 'giggle', es: 'reírse', syn: 'laugh, chuckle' }, { w: 'house', es: 'casa' }, { w: 'quiet', es: 'silencioso' }, { w: 'funny', es: 'gracioso' }, { w: 'trip', es: 'viaje' },
  { w: 'wiggle', es: 'menear' }, { w: 'brave', es: 'valiente' }, { w: 'cheap', es: 'barato' }, { w: 'friend', es: 'amigo' }, { w: 'shout', es: 'gritar' },
  { w: 'yummy', es: 'rico' }, { w: 'begin', es: 'comenzar' }, { w: 'famous', es: 'famoso' },
];
const FAKE1: Word[] = [{ w: 'hungery', like: 'hungry' }, { w: 'glimble' }, { w: 'fasty', like: 'fast' }, { w: 'snerfy' }, { w: 'helpen', like: 'help' }, { w: 'trazzle' }, { w: 'lookate', like: 'look' }, { w: 'plonky' }];
const FAKE2 = ['usefull', 'noisey', 'begining', 'intresting', 'furnitures', 'advices', 'untill', 'carefuly'];
const REAL2 = ['journey', 'silly', 'answer', 'cosy', 'empty', 'choose', 'glance', 'strange', 'repair', 'tidy', 'often', 'weird', 'arrive'];
/** Which square each card lands on: impostor 0 and "giggle" sit where the hand reads well. */
const SPOT = [6, 9, 3, 12, 1, 14, 10, 4, 0, 2, 5, 7, 8, 11, 13, 15];

interface Card { word: Word; fake: boolean; n: number }
function dealt(fakes: number): Card[] {
  const f = FAKE1.slice(0, fakes).map((word, n) => ({ word, fake: true, n })), r = REAL.slice(0, CARDS - fakes).map((word, n) => ({ word, fake: false, n }));
  const order = [f[0]!, r[0]!, ...f.slice(1), ...r.slice(1)], out: Card[] = [];
  order.forEach((card, i) => { out[SPOT[i]!] = card; });
  return out;
}

/* ------------------------------------------------------------------ the scores as the tutorial goes */
function scores(c: Clock, teams: number, fakes: number): number[] {
  const s = Array.from({ length: teams }, () => 0);
  if (c.b('hit', 1, 0, 0.1) >= 1) s[0]! += HIT;
  if (c.b('miss', 1, 0.5, 0.6) >= 1) s[1 % teams]! -= MISS;
  for (let k = 1; k < fakes; k++) if (c.p('all', foundAt(k, fakes), foundAt(k, fakes) + 0.02) >= 1) s[(k + 1) % teams]! += HIT;
  return s;
}
/** When the class finds each of the other impostors, as a fraction of the "all" step. */
const foundAt = (k: number, fakes: number) => 0.06 + ((k - 1) / Math.max(1, fakes - 1)) * 0.34;

/** How wide a word is, in letters of ordinary width: m and w take more room, i and l less. */
const wide1 = (s: string) => [...s].reduce((n, ch) => n + (/[mwMW]/.test(ch) ? 1.5 : /[iljtfr]/.test(ch) ? 0.68 : 1), 0);

const box = (w: number, h: number) => ({ width: w, height: h, borderRadius: 20, border: `3px solid ${C.line}`, background: C.card });

function BoardCard({ card, second, c, w, h, i, state }: { card: Card; second: { w: string } | null; c: Clock; w: number; h: number; i: number; state: { open: number; hover: number; sel: number } }) {
  const { open, hover, sel } = state;
  const showFace = open > 0.5 && !second, col = card.fake ? C.red : C.green;
  const deal = c.p('board', 0.02 + i * 0.018, 0.16 + i * 0.018), flip = second ? 1 : open > 0 && open < 1 ? Math.abs(Math.cos(open * Math.PI)) : 1;
  const word = second ? second.w : card.word.w, fs = Math.min(h * 0.27, (w - 22) / (wide1(word) * 0.72));
  return (
    <div style={{
      width: w, height: h, position: 'relative', borderRadius: 20, display: 'grid', placeItems: 'center', alignContent: 'center', textAlign: 'center', padding: '0 8px',
      border: `3px solid ${showFace ? col : sel > 0.05 ? C.gold : hover > 0.3 ? C.blue : C.line}`,
      background: showFace ? (card.fake ? 'linear-gradient(160deg,#6b1220,#2A0910)' : 'linear-gradient(160deg,#11492e,#0A2218)') : 'linear-gradient(160deg,#2C1A5E,#1A0E3C)',
      boxShadow: showFace ? `0 0 34px ${col}66, 0 10px 24px rgba(0,0,0,.35)` : sel > 0 ? `0 0 ${44 * sel}px ${C.gold}88` : '0 8px 18px rgba(0,0,0,.3), inset 0 1px 0 rgba(255,255,255,.08)',
      opacity: clamp01(deal * 2.5), transform: `translateY(${(1 - easeOut(deal)) * -90}px) rotate(${(1 - easeOut(deal)) * (i % 2 ? 9 : -9)}deg) scale(${1 + 0.05 * hover + 0.06 * sel}) scaleX(${Math.max(0.02, flip)})`, zIndex: sel > 0 ? 3 : 1,
    }}>
      {showFace && <span style={{ position: 'absolute', top: 8, right: 10, color: card.fake ? '#FF8F9B' : C.green }}>{card.fake ? <Siren size={24} strokeWidth={2.6} /> : <Check size={24} strokeWidth={3.4} />}</span>}
      <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: fs, lineHeight: 1.05 }}>{word}</span>
      {showFace && <span style={{ marginTop: 6, fontSize: Math.min(20, h * 0.15), lineHeight: 1.12, fontWeight: 700, color: card.fake ? '#ffc4ca' : C.gold }}>{card.fake ? (card.word.like ? `looks like “${card.word.like}”` : 'invented') : card.word.es}</span>}
    </div>
  );
}

function TeamPanel({ name, color, score, on, w, wide, tag = true }: { name: string; color: string; score: number; on: number; w: number; wide: boolean; tag?: boolean }) {
  return (
    <div style={{ width: w, position: 'relative', borderRadius: 22, padding: wide ? '16px 18px' : '10px 14px', background: C.card, border: `4px solid ${on > 0.5 ? color : C.line}`, opacity: lerp(0.5, 1, on), transform: `scale(${1 + 0.05 * on})`, boxShadow: `0 0 0 ${6 * on}px ${color}44, 0 0 ${60 * on}px ${color}88` }}>
      {tag && on > 0.5 && <span style={{ position: 'absolute', top: -19, left: '50%', transform: 'translateX(-50%)', background: color, color: '#12062e', fontWeight: 800, fontSize: wide ? 17 : 14, letterSpacing: '.1em', padding: '4px 13px', borderRadius: 99, whiteSpace: 'nowrap' }}>YOUR TURN</span>}
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: wide ? 27 : 20, lineHeight: 1.05, color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: wide ? 52 : 34, lineHeight: 1.05 }}>{score < 0 ? `−${-score}` : score}<span style={{ fontSize: wide ? 18 : 14, color: C.dim, marginLeft: 6 }}>pts</span></div>
    </div>
  );
}

function TimerBox({ secs, run, press, w, wide }: { secs: number; run: boolean; press: number; w: number; wide: boolean }) {
  return (
    <div style={{ width: w, borderRadius: 20, border: `3px solid ${C.gold}`, background: '#2A1A66', padding: 12, display: 'flex', flexDirection: wide ? 'column' : 'row', gap: 10, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: FONT, fontWeight: 800, fontSize: wide ? 46 : 34, lineHeight: 1, color: C.gold, fontVariantNumeric: 'tabular-nums' }}><Timer size={wide ? 38 : 28} strokeWidth={2.6} /> {secs} s</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, width: wide ? '100%' : undefined, height: 50, padding: '0 18px', borderRadius: 99, background: C.gold, color: '#2a1d00', fontWeight: 800, fontSize: 19, whiteSpace: 'nowrap', transform: `scale(${1 - 0.07 * bump(press)})`, boxShadow: `0 0 ${36 * bump(press)}px ${C.gold}` }}>{run ? 'Pause' : <><Play size={19} fill="currentColor" /> Start timer</>}</div>
    </div>
  );
}

/** The result of a tap, as the game's panel says it. */
function Result({ k, good, title, children, w, h, bottom }: { k: number; good: boolean; title: React.ReactNode; children: React.ReactNode; w: number; h: number; bottom: number }) {
  return (
    <div style={{ position: 'absolute', left: '50%', bottom, width: w, minHeight: h, marginLeft: -w / 2, display: 'flex', flexDirection: 'column', justifyContent: 'center', zIndex: 20, borderRadius: 24, border: `4px solid ${good ? C.red : C.gold}`, background: '#1b0d40', padding: '16px 24px 18px', boxShadow: '0 26px 70px rgba(0,0,0,.65)', ...appear(k, { y: 90 }) }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 36, lineHeight: 1.08, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>{title}</div>
      <div style={{ marginTop: 8, fontSize: 25, lineHeight: 1.3, fontWeight: 600, color: '#dcd3f5' }}>{children}</div>
    </div>
  );
}

function makeScene(set: TgtbtSet) {
  const cards = dealt(set.fakes), many = set.teams.length > 1, nt = set.teams.length;
  const hitI = SPOT[0]!, missI = SPOT[1]!;
  const board2 = (() => { const f = set.next, order = [...FAKE2.slice(0, f), ...REAL2.slice(0, CARDS - f)]; const out: string[] = []; order.forEach((w, i) => { out[SPOT[i]!] = w; }); return out; })();
  return function TgtbtScene({ c, wide, W, H }: SceneProps) {
    // layout: teams at the sides (wide) or on top (tall), the 4×4 board in the middle
    const side = wide && many ? 250 : 0, gap = wide ? 16 : 10, topH = wide ? 84 : many ? 170 : 150;
    const bx = wide ? side + (many ? 70 : 170) : 20, bw = W - bx * 2, by = topH, bh = wide ? H - topH - 20 : 620;
    const cw = (bw - gap * 3) / 4, ch = (bh - gap * 3) / 4;
    const centre = (i: number) => ({ x: bx + (i % 4) * (cw + gap) + cw / 2, y: by + Math.floor(i / 4) * (ch + gap) + ch / 2 });

    const pts = scores(c, nt, set.fakes);
    const missOn = c.on('miss'), swap = c.p('miss', 0, 0.08);
    const secondK = set.boards > 1 ? c.p('all', 0.62, 0.8) : 0;
    const turnK = c.p('turn', 0, 0.14);
    // who plays now: team 1, then team 2, then they alternate while they clear the board
    const step = c.on('all') ? 1 + Array.from({ length: set.fakes - 1 }, (_, k) => c.p('all', foundAt(k + 1, set.fakes), foundAt(k + 1, set.fakes) + 0.03) >= 1).filter(Boolean).length : missOn && swap > 0.5 ? 1 : 0;
    const lit = (i: number) => (many && turnK > 0 ? (i === step % nt ? 1 : 0) * clamp01(turnK) : 0);
    // the clock: starts when the button is pressed
    const press = many ? c.b('turn', 1, 0, 0.3) : c.b('turn', 0, 0.3, 0.9), started = press > 0.5 && !c.on('hit');
    const secs = c.on('hit') ? TURN_SECS : Math.max(1, Math.round(TURN_SECS - (many ? c.b('turn', 1, 0.3, 2) : c.b('turn', 1)) * 4 - c.p('pick') * 5));
    const left = set.fakes - (c.p('hit', 0, 0.05) >= 1 ? 1 : 0) - Array.from({ length: set.fakes - 1 }, (_, k) => c.p('all', foundAt(k + 1, set.fakes), foundAt(k + 1, set.fakes) + 0.02) >= 1).filter(Boolean).length;
    const win = c.p('win', 0, 0.16);

    const openOf = (i: number) => {
      const card = cards[i]!;
      if (i === hitI) return c.p('hit', 0, 0.1);
      if (i === missI) return c.b('miss', 1, 0.05, 0.3);
      return card.fake ? c.p('all', foundAt(card.n, set.fakes) - 0.02, foundAt(card.n, set.fakes) + 0.05) : 0;
    };
    // the hand: the timer's button → reads a few words → the impostor; later the real word
    const timerAt = wide ? (many ? { x: 24 + side / 2, y: 246 + Math.ceil(nt / 2) * 157 } : { x: W - 85, y: 440 }) : { x: 460, y: by + bh + 54 };
    let hand: { x: number; y: number; o: number; press: number } | null = null;
    const path = [timerAt, centre(1), centre(4), centre(hitI)];
    if (c.on('turn') && c.p('hit', 0, 0.16) < 1) {
      const go = c.b('pick', 0, 0, 1.05) * (path.length - 1), k = Math.min(path.length - 2, Math.floor(go)), a = path[k]!, b = path[k + 1]!, m = easeInOut(ramp(go - k, 0.15, 0.85));
      const inn = easeOut(many ? c.b('turn', 0, 0.35, 1.1) : c.p('turn', 0.02, 0.14));
      hand = { x: lerp(a.x, b.x, m) + (1 - inn) * 160, y: lerp(a.y, b.y, m) + (1 - inn) * 160, o: Math.min(inn, 1 - c.p('hit', 0.06, 0.16)), press: c.on('pick') ? c.b('pick', 1, 0, 0.8) : press };
    } else if (missOn && c.b('miss', 1, 0.35, 0.6) < 1) {
      const m = easeOut(c.b('miss', 0, 0, 0.7)), p = centre(missI);
      hand = { x: p.x + (1 - m) * 200, y: p.y + (1 - m) * 200, o: Math.min(m * 2, 1 - c.b('miss', 1, 0.35, 0.6), 1), press: c.b('miss', 0, 0.75, 1.5) };
    }
    const hoverOf = (i: number) => { if (!hand || !c.on('pick') || c.on('hit')) return 0; const p = centre(i); return Math.abs(hand.x - p.x) < cw * 0.42 && Math.abs(hand.y - p.y) < ch * 0.42 ? 1 : 0; };
    // while the narrator explains impostors, a searchlight goes over the board
    const scan = c.p('board', 0.36, 0.97);
    const hitK = c.p('hit', 0.1, 0.22) * (1 - c.p('hit', 0.96, 1)), missK = c.b('miss', 1, 0.45, 0.75) * (1 - c.p('miss', 0.97, 1));
    const doneK = c.p('all', 0.44, 0.52) * (1 - (set.boards > 1 ? c.p('all', 0.6, 0.66) : 0)) * (1 - win);

    // the result covers exactly the last row (wide) or the timer (tall): no half words behind it
    const note = wide ? { w: bw + 12, h: ch + 10, bottom: H - by - bh - 5 } : { w: 688, h: H - by - bh - 16, bottom: 4 };
    const panel = (i: number, w: number) => <TeamPanel key={i} name={set.teams[i]!} color={TEAM[i]!} score={pts[i]!} on={lit(i)} w={w} wide={wide} />;
    return (
      <div className="absolute inset-0" style={{ color: C.ink, fontFamily: 'Inter,system-ui,sans-serif' }}>
        <div className="absolute inset-0" style={{ opacity: 1 - win, transform: `scale(${1 - 0.06 * win})` }}>
          {/* the game's bar */}
          <div className="absolute flex items-center justify-center gap-3" style={{ left: 0, right: 0, top: wide ? 14 : 6, height: 50, fontWeight: 800, fontSize: wide ? 21 : 18, letterSpacing: '.06em', textTransform: 'uppercase', ...appear(c.p('board', 0, 0.1), { y: -30 }) }}>
            <span style={{ border: `2px solid ${C.line}`, background: C.card, borderRadius: 99, padding: '8px 18px' }}>Board {secondK > 0.5 ? 2 : 1} of {set.boards}</span>
            <span style={{ background: C.red, borderRadius: 99, padding: '9px 20px', transform: `scale(${1 + 0.12 * bump(c.b('board', 2, 0, 0.5))})`, boxShadow: `0 0 ${50 * bump(c.b('board', 2, 0, 0.5))}px ${C.red}` }}>{secondK > 0.5 ? set.next : left} of {secondK > 0.5 ? set.next : set.fakes} impostors left</span>
          </div>

          {/* teams and timer */}
          {many && wide && [0, 1].map((col) => (
            <div key={col} className="absolute flex flex-col" style={{ gap: 34, top: 150, [col ? 'right' : 'left']: 24, width: side, ...appear(c.p('board', 0.04, 0.2), { x: col ? 60 : -60 }) }}>
              {set.teams.map((_, i) => (i % 2 === col ? panel(i, side) : null))}
              {turnK > 0 && step % 2 === col && <div style={pop(clamp01(turnK * 1.2))}><TimerBox secs={secs} run={started} press={press} w={side} wide /></div>}
            </div>
          ))}
          {many && !wide && <div className="absolute flex justify-center" style={{ gap: 12, left: 14, right: 14, top: 76 }}>{set.teams.map((_, i) => panel(i, (W - 28 - (nt - 1) * 12) / nt))}</div>}
          {!wide && turnK > 0 && <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: by + bh + 16, ...pop(clamp01(turnK * 1.2)) }}><TimerBox secs={secs} run={started} press={press} w={430} wide={false} /></div>}
          {!many && wide && (
            <>
              <div className="absolute" style={{ left: 14, top: 170 }}><TeamPanel name={set.solo ? 'You' : 'The class'} color={C.blue} score={pts[0]!} on={0.8} tag={false} w={146} wide={false} /></div>
              {turnK > 0 && <div className="absolute" style={{ right: 10, top: 300, width: 150, ...pop(clamp01(turnK)) }}><SideTimer secs={secs} run={started} press={press} /></div>}
            </>
          )}
          {!many && !wide && <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: 62 }}><TeamPanel name={set.solo ? 'You' : 'The class'} color={C.blue} score={pts[0]!} on={0.8} tag={false} w={230} wide={false} /></div>}

          {/* the board */}
          <div className="absolute" style={{ left: bx, top: by, width: bw, height: bh, display: 'grid', gridTemplateColumns: `repeat(4, ${cw}px)`, gap }}>
            {cards.map((card, i) => {
              const s = secondK > 0 ? c.p('all', 0.62 + i * 0.008, 0.7 + i * 0.008) : 0;
              const open = openOf(i), sel = i === hitI ? bump(c.b('pick', 1, 0, 1)) + hitK : i === missI ? bump(c.b('miss', 0, 0.75, 1.6)) + missK : 0;
              return (
                <div key={i} style={{ transform: s > 0 && s < 1 ? `scaleX(${Math.max(0.02, Math.abs(Math.cos(s * Math.PI)))})` : undefined, position: 'relative', zIndex: sel > 0 ? 3 : 1 }}>
                  <BoardCard card={card} second={s > 0.5 ? { w: board2[i]! } : null} c={c} w={cw} h={ch} i={i} state={{ open, hover: hoverOf(i), sel: clamp01(sel) }} />
                </div>
              );
            })}
          </div>
          {scan > 0 && scan < 1 && <div className="absolute" style={{ zIndex: 10, left: bx - 30, top: by - 20, width: bw + 60, height: bh + 40, overflow: 'hidden', borderRadius: 30, opacity: Math.min(1, scan * 8, (1 - scan) * 8) }}>
            <div className="absolute rounded-full" style={{ width: 330, height: 330, left: lerp(-60, bw - 210, 0.5 - 0.5 * Math.cos(scan * Math.PI * 3)), top: lerp(-60, bh - 260, scan), border: `6px solid ${C.gold}`, background: 'radial-gradient(circle, rgba(255,200,61,.05) 40%, rgba(255,200,61,.24))', boxShadow: `0 0 60px ${C.gold}66, 0 0 0 1400px rgba(18,6,46,.5)` }}>
              <span className="absolute grid place-items-center" style={{ inset: 0, fontFamily: FONT, fontWeight: 800, fontSize: 120, color: C.gold, opacity: 0.32 }}>?</span>
            </div>
          </div>}

          {/* what each tap did */}
          {hitK > 0 && <Result k={hitK} good {...note} title={<><Siren size={42} color={C.red} strokeWidth={2.6} /> Impostor caught! <b style={{ color: C.green }}>+{HIT}</b></>}>“{FAKE1[0]!.w}” is not a real word: it imitates “<b style={{ color: C.gold }}>{FAKE1[0]!.like}</b>”.</Result>}
          {missK > 0 && <Result k={missK} good={false} {...note} title={<>“{REAL[0]!.w}” is a real word! <b style={{ color: '#ff8f9b' }}>−{MISS}</b></>}>
            <span style={{ opacity: c.b('miss', 2, 0.35, 0.5) }}>In Spanish: <b style={{ color: C.gold }}>{REAL[0]!.es}</b></span> <span style={{ opacity: c.b('miss', 2, 0.75, 0.9) }}>· Synonyms: <b style={{ color: C.gold }}>{REAL[0]!.syn}</b></span>
          </Result>}
          {doneK > 0 && <div className="absolute inset-0 grid place-items-center" style={{ zIndex: 20, background: `rgba(18,6,46,${0.6 * doneK})` }}><div style={{ textAlign: 'center', margin: '0 24px', padding: wide ? '44px 80px 48px' : '34px 34px 38px', borderRadius: 34, border: `4px solid ${C.gold}`, background: 'linear-gradient(160deg,#321a70,#1b0d40)', boxShadow: `0 30px 90px rgba(0,0,0,.7), 0 0 70px ${C.gold}33`, ...pop(doneK) }}><div style={{ fontFamily: FONT, fontWeight: 800, fontSize: wide ? 76 : 54, lineHeight: 1.02 }}>All the impostors are out!</div><div style={{ marginTop: 14, fontWeight: 800, fontSize: 27, color: C.gold }}>{set.boards > 1 ? `Next board (2 of ${set.boards})` : 'See the winner'}</div></div></div>}
          {hand && <Hand {...hand} color={C.gold} />}
        </div>
        {win > 0 && <Podium c={c} set={set} k={win} wide={wide} H={H} />}
      </div>
    );
  };
}
function SideTimer({ secs, run, press }: { secs: number; run: boolean; press: number }) {
  return (
    <div style={{ ...box(150, 200), border: `3px solid ${C.gold}`, background: '#2A1A66', display: 'grid', placeItems: 'center', padding: 10 }}>
      <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 46, color: C.gold, lineHeight: 1 }}>{secs} s</div>
      <div style={{ width: '100%', borderRadius: 18, background: C.gold, color: '#2a1d00', fontWeight: 800, fontSize: 19, lineHeight: 1.1, padding: '12px 6px', textAlign: 'center', transform: `scale(${1 - 0.07 * bump(press)})` }}>{run ? 'Pause' : 'Start timer'}</div>
    </div>
  );
}

function Podium({ c, set, k, wide, H }: { c: Clock; set: TgtbtSet; k: number; wide: boolean; H: number }) {
  const names = set.teams.length > 1 ? set.teams : [set.solo ? 'You' : 'The class'], final = [650, 500, 350, 200];
  const order = names.length === 1 ? [0] : names.length === 2 ? [1, 0] : names.length === 3 ? [1, 0, 2] : [1, 0, 2, 3];
  const top = ['linear-gradient(180deg,#FFC83D,#E08A00)', 'linear-gradient(180deg,#C9D3E6,#8491AD)', 'linear-gradient(180deg,#E79A62,#A85A28)', 'linear-gradient(180deg,#5B4A99,#3B2C73)'], tall = [0.42, 0.29, 0.2, 0.13];
  const w = wide ? 260 : 162;
  return (
    <div className="absolute inset-0 flex flex-col items-center" style={{ opacity: clamp01(k * 2) }}>
      <div className="flex items-center justify-center gap-4 text-center" style={{ marginTop: wide ? 40 : 60, padding: '0 20px', fontFamily: FONT, fontWeight: 800, fontSize: wide ? 80 : 50, lineHeight: 1.02, ...pop(k) }}><Trophy size={wide ? 74 : 50} color={C.gold} strokeWidth={2.4} />{names.length > 1 ? `${names[0]} wins!` : 'Great job!'}</div>
      <div className="absolute inset-x-0 flex items-end justify-center" style={{ bottom: 20, gap: wide ? 20 : 10 }}>
        {order.map((p) => {
          const at = [0.24, 0.14, 0.06, 0.02][p]!, g = easeOut(c.p('win', at, at + 0.2));
          return (
            <div key={p} className="flex flex-col items-center" style={{ width: w }}>
              <div style={{ textAlign: 'center', ...pop(c.p('win', at + 0.12, at + 0.26)) }}>
                <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: wide ? 36 : 22, lineHeight: 1.05, color: names.length > 1 ? TEAM[p] : C.ink, overflowWrap: 'anywhere' }}>{names[p]}</div>
                <div style={{ fontWeight: 800, fontSize: wide ? 30 : 20, color: C.gold }}>{final[p]} pts</div>
              </div>
              <div style={{ width: '100%', height: H * tall[p]! * g, marginTop: 10, borderRadius: '18px 18px 0 0', background: top[p], overflow: 'hidden', textAlign: 'center', paddingTop: 8 * g, fontFamily: FONT, fontWeight: 800, fontSize: wide ? 64 : 44, lineHeight: 1.1, color: 'rgba(255,255,255,.94)', boxShadow: 'inset 0 7px 0 rgba(255,255,255,.24)' }}>{p + 1}</div>
            </div>
          );
        })}
      </div>
      {Array.from({ length: 46 }, (_, i) => {
        const r = (m: number) => { const v = Math.sin(i * 91.7 + m * 47.3) * 43758.5453; return v - Math.floor(v); }, q = c.p('win', 0.26, 1);
        return <span key={i} className="absolute" style={{ left: `${r(1) * 100}%`, top: `${((r(2) * 60 + q * (110 + r(3) * 90)) % 125) - 12}%`, width: 10, height: 16, borderRadius: 3, background: [C.gold, C.red, C.blue, C.green, '#C77DFF', '#fff'][i % 6], transform: `rotate(${r(4) * 360 + q * 800 * (r(5) - 0.5)}deg)`, opacity: clamp01(q * 8) }} />;
      })}
    </div>
  );
}

export function TgtbtTutorial({ set, onClose }: { set: TgtbtSet; onClose: () => void }) {
  const { steps, Scene } = useMemo(() => ({ steps: tgtbtSteps(set), Scene: makeScene(set) }), [set]);
  return (
    <>
      <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700..800&display=swap" rel="stylesheet" />
      <Tutorial steps={steps} Scene={Scene} theme={THEME} onClose={onClose} label={t('Tutorial: how to play Too Good to Be True', 'Tutorial: cómo jugar Too Good to Be True')}
        title={<div className="flex items-center gap-3"><img src="/modules/two-truths/tgtbt/logo.webp" alt="Too Good to Be True" className="h-12 w-auto md:h-16" /><span className="hidden text-[16px] font-bold md:inline" style={{ color: C.dim }}>{t('How to play', 'Cómo se juega')}</span></div>} />
    </>
  );
}
