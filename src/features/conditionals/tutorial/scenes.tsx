/* The drawing of each chapter of script.ts. The boards, the plates and the numbers come
   from a real play (story.ts); the background is the real scene, filmed (Film.tsx). */
import { useSyncExternalStore } from 'react';
import { At, Hand, appear, bump, clamp01, easeInOut, easeOut, lerp, pop, ramp } from '@/features/tutorials/kit';
import type { SceneProps } from '@/features/tutorials/Tutorial';
import type { Clock } from '@/features/tutorials/timeline';
import { t, tx } from '@/lib/gameLang';
import { KINDS, type Kind } from '../rules';
import { lawLine } from '../sentences';
import { condOf } from '../session';
import { BookIcon, Defs, Medallion, Star, TideBar, Tube } from '../ui/Art';
import { GAME_SUBTITLE, GAME_TITLE } from '../ui/Menu';
import { CLIPS, SECONDS, type ClipName } from './clips';
import Film from './Film';
import { Chip, CrewCard, Heading, Machine, Plate, Ribbon, Slotted, Tag, Tides, between, box, cond, layoutFor, middle, res, type Box, type Lay } from './parts';
import { HARD, IMAGINED, STORY, SWEPT, WON, plates, ridersOf } from './story';

const shortScreen = '(max-height: 520px) and (min-width: 600px)';
const watch = (f: () => void) => { const m = matchMedia(shortScreen); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/* ------------------------------------------------------------------ the film under everything */
interface Shot { clip: ClipName; at: number; o: number }
/** Which clip is on, at which second of it, and how much the next one has melted in. */
function shots(c: Clock): Shot[] {
  const cut = (id: string, beat: number, a = -0.1, b = 0.08) => c.b(id, beat, a, b);
  const list: Shot[] = [{ clip: 'river', at: c.t, o: 1 }];
  const add = (clip: ClipName, o: number, at: number) => { if (o > 0) list.push({ clip, o, at }); };
  add('gate', c.p('works', 0, 0.035), 4 * c.b('works', 0, 0, 1.05) + 4 * c.b('works', 1, 0, 1.1));
  add('lost', c.p('tides', 0, 0.04), 3 * c.b('tides', 0, -0.03, 1.05) + 3.2 * c.b('tides', 1, 0, 1) + 1.3 * c.b('tides', 2, 0, 1.2));
  add('crew', c.p('crew', 0, 0.045), c.t);
  add('fire', cut('crew', 1), SECONDS.fire * c.b('crew', 1, 0, 1.05));
  add('crew', cut('crew', 2), c.t);
  add('board', c.p('cross', 0, 0.04), 0.2 + 3.1 * c.b('cross', 0, 0, 1.05) + 2.6 * c.b('cross', 1, 0, 1.08)); // at its real pace
  add('cross', cut('cross', 2, -0.08, 0.04), SECONDS.cross * c.b('cross', 2, 0, 1.15));
  add('river', c.p('powers', 0, 0.035), c.t);
  add('imagine', cut('powers', 1, -0.06, 0.06), c.t);
  add('rewind', cut('powers', 2, -0.06, 0.04), SECONDS.rewind * c.b('powers', 2, 0, 0.95));
  add('win', c.p('win', 0, 0.04), SECONDS.win * c.p('win', 0, 0.72));
  const top = list.length - 1;
  return list[top]!.o >= 1 || top === 0 ? [list[top]!] : [{ ...list[top - 1]!, o: 1 }, list[top]!];
}
function Background({ c, l }: { c: Clock; l: Lay }) {
  const now = shots(c), on = now[now.length - 1]!.clip, next = CLIPS[CLIPS.indexOf(on) + 1];
  // the next clip is already waiting, so nothing flashes; the crew and the river come back later
  const list: (Shot | { clip: ClipName; at: number; o: 0 })[] = [...now];
  for (const clip of [next, on === 'fire' ? 'crew' as const : undefined, on === 'cross' ? 'river' as const : undefined]) if (clip && !list.some((s) => s.clip === clip)) list.push({ clip, at: 0, o: 0 });
  const dark = Math.max(c.p('powers', 0, 0.06) * (1 - c.b('powers', 1, -0.08, 0.05)), c.b('win', 2, -0.05, 0.35) * 0.8);
  const near = on === 'river' && !c.on('powers') ? 1.03 + 0.03 * Math.sin(c.t / 5) : 1;
  // the machine hides the lower half: the raft that fills up is brought above it
  const lift = on === 'board' && l.kind !== 'tall' ? easeInOut(clamp01(crossUp(c))) : 0, zoom = l.kind === 'short' ? 0.35 : 0.2;
  const move = lift > 0 ? `translateY(${-lift * (l.kind === 'short' ? 244 : 116)}px) scale(${1 + zoom * lift})` : near === 1 ? undefined : `scale(${near})`;
  return (
    <div className="absolute overflow-hidden" style={box(l.film)}>
      <div className="absolute inset-0" style={{ transformOrigin: lift > 0 ? '50% 0' : undefined, transform: move, filter: dark > 0.02 ? `blur(${7 * dark}px) brightness(${1 - 0.5 * dark})` : undefined }}>
        {/* one element per clip, always in the same order: none is made again while it is on screen */}
        {CLIPS.map((clip) => { const s = list.findLast((x) => x.clip === clip); return s && <Film key={clip} name={clip} at={s.at} o={s.o} style={{ zIndex: s === now[1] ? 2 : 1 }} />; })}
      </div>
      <div className="cet-shade" style={{ background: l.kind === 'tall' ? 'linear-gradient(transparent 62%, rgba(8, 14, 12, .9))' : 'radial-gradient(120% 110% at 50% 42%, transparent 58%, rgba(6, 12, 10, .62))' }} />
    </div>
  );
}

/* ------------------------------------------------------------------ the hand */
interface Tap { p: { x: number; y: number }; /** Arrives, then presses: both as progress 0–1. */ go: number; press: number }
function Hands({ taps, out }: { taps: Tap[]; out: number }) {
  const live = taps.filter((a) => a.go > 0);
  if (!live.length || out >= 1) return null;
  const now = live[live.length - 1]!, from = live[live.length - 2]?.p ?? { x: now.p.x + 190, y: now.p.y + 210 }, e = easeInOut(now.go);
  return <Hand x={lerp(from.x, now.p.x, e)} y={lerp(from.y, now.p.y, e)} o={Math.min(live.length > 1 ? 1 : now.go * 2, 1 - out)} press={now.press} color="#ffd58c" size={100} />;
}
const tip = (r: Box) => ({ x: r.x + r.w * 0.62, y: r.y + r.h * 0.6 });

/* ------------------------------------------------------------------ goal, move, result, jam, works: the machine */
const offered = STORY.start.offered, chosen = offered.indexOf('close-gate');
const asked = STORY.ask.phase.k === 'predict' ? STORY.ask.phase : null;
const cards = plates(STORY.ask), bad = cards.findIndex((x) => x.kind === 'bad'), yes = cards.findIndex((x) => x.kind === 'yes');
const told = STORY.told.phase.k === 'feedback' ? STORY.told.phase : null;
const done = STORY.done.phase.k === 'feedback' ? STORY.done.phase : null;

/** How much of the machine is on the table. The second time it is for a false prediction. */
const again = (c: Clock) => c.on('works') && c.b('works', 1, -0.08, 0) > 0;
const machineUp = (c: Clock) => (c.on('tides') ? 0 : again(c) ? c.b('works', 1, -0.08, 0.12) * (1 - c.p('works', 0.95, 1)) : c.b('goal', 2, 0.02, 0.5) * (1 - easeInOut(c.b('works', 0, 0.3, 0.52))));
const crossUp = (c: Clock) => (c.on('cross') ? c.p('cross', 0, 0.09) * (1 - easeInOut(c.b('cross', 2, -0.14, 0.02))) : 0);
const crewUp = (c: Clock) => (c.on('crew') ? c.p('crew', 0.02, 0.14) * (1 - c.p('cross', 0, 0.05)) * (1 - c.b('crew', 1, -0.05, 0.12) * (1 - c.b('crew', 2, -0.1, 0.08))) : 0);
/** Upright, the film goes down to the middle when nothing else is on the table. */
const LOWER = 168;
function settle(c: Clock, l: Lay): Lay {
  if (l.kind !== 'tall') return l;
  const y = LOWER * (1 - easeInOut(clamp01(Math.max(machineUp(c), crossUp(c), crewUp(c)))));
  return { ...l, film: { ...l.film, y: l.film.y + y }, ribbon: { ...l.ribbon, y: l.ribbon.y + y } };
}

function TheMachine({ c, l }: { c: Clock; l: Lay }) {
  if (c.on('tides')) return null;
  const why = again(c), up = machineUp(c);
  const four = l.rack(offered.length), three = l.rack(cards.length);

  const pickGo = c.b('move', 0, 0.45, 1), pick = c.b('move', 1, 0.05, 0.55), fly = c.b('move', 1, 0.5, 1.05);
  const deal2 = c.p('result', 0, 0.16), gone4 = ramp(fly, 0.2, 0.8);
  const scan = c.b('result', 1, 0, 1), on = scan > 0 && scan < 1 ? Math.min(cards.length - 1, Math.floor(scan * cards.length)) : -1;
  const badGo = c.b('result', 1, 0.7, 1.1), badPress = c.b('jam', 0, 0, 0.28), badFly = c.b('jam', 0, 0.22, 0.52), jam = c.b('jam', 0, 0.5, 0.56), box1 = c.b('jam', 0, 0.62, 0.85);
  const yesGo = c.b('jam', 1, 0.45, 0.85), yesPress = c.b('jam', 1, 0.86, 1.14), yesFly = c.p('works', 0, 0.075);
  const alarm = why ? 0 : jam * (1 - yesFly), lit = why ? 1 : ramp(yesFly, 0.85, 1);
  const shake = alarm > 0 ? Math.sin(c.b('jam', 0, 0.5, 0.95) * 34) * 12 * (1 - c.b('jam', 0, 0.5, 0.95)) : 0;
  const line = l.kind === 'short' ? l.f - 2 : l.f;
  const both: Box = { x: l.head.x, y: l.head.y + l.fh + 16, w: l.head.w, h: l.machine.y + l.machine.h - l.head.y - l.fh - 52 };

  return (
    <>
      <Machine l={l} up={up} alarm={alarm} lit={lit} turn={c.b('goal', 2, 0.3, 1) * 0.5 + fly * 0.5 + yesFly * 0.75 + (why ? 0.3 : 0)} shake={shake} waiting={why ? 'none' : fly < 0.9 ? 'cond' : badFly > 0 && yesFly <= 0 ? 'none' : 'result'}>
        {why && told ? (
          <>
            <Slotted from={l.cond} to={l.cond} k={1} f={line}>{told.sentence!.en.split(', ')[0]},</Slotted>
            <Slotted from={l.result} to={l.result} k={1} f={line}>{told.sentence!.en.split(', ').slice(1).join(', ')}</Slotted>
            <Heading l={l} k={c.b('works', 1, 0, 0.2)}>{t('That’s not what happened', 'Eso no fue lo que pasó')}</Heading>
            <div className="cet-why" style={box(both, { fontSize: l.f + (l.kind === 'tall' ? 5 : 11), alignItems: 'center', textAlign: 'center', ...appear(c.b('works', 1, 0.08, 0.3), { y: 30 }) })} lang="en">
              <span><span className="cet-strike" style={{ backgroundSize: `${100 * easeInOut(c.b('works', 1, 0.2, 0.5))}% .13em` }}>{told.crossed}</span></span>
            </div>
          </>
        ) : (
          <>
            {/* the condition */}
            {c.on('move') && fly < 1 && <Heading l={l} k={c.p('move', 0, 0.12)}>{t('What will you try?', '¿Qué vas a intentar?')}</Heading>}
            {fly < 1 && offered.map((id, i) => (i === chosen && fly > 0 ? null
              : <Plate key={id} r={four[i]!} n={i + 1} f={l.f} k={Math.min(c.p('move', 0.02 + i * 0.03, 0.16 + i * 0.03), 1 - gone4)} press={i === chosen ? pick : 0} glow={i === chosen ? pickGo : 0} tone={i === chosen && pick > 0 ? 'lit' : undefined}>{cond(condOf('easy', id).en)}</Plate>))}
            <Slotted from={four[chosen]!} to={l.cond} k={fly} f={line}>{cond(asked!.cond.en)}</Slotted>
            {/* the result */}
            {c.on('result') && <Heading l={l} k={deal2}>{t('What will happen?', '¿Qué pasará?')}</Heading>}
            {c.on('result') && cards.map((card, i) => {
              if ((i === bad && badFly > 0) || (i === yes && yesFly > 0)) return null;
              const look = i === on ? 1 : i === bad ? badGo * (1 - jam) : i === yes ? yesGo : 0;
              return <Plate key={card.line.en} r={three[i]!} n={i + 1} f={l.f} k={c.p('result', 0.02 + i * 0.06, 0.24 + i * 0.06)} glow={look} press={i === bad ? badPress : i === yes ? yesPress : 0} tone={look > 0.5 && i !== on ? 'lit' : undefined} dim={on >= 0 && i !== on ? 0.5 : box1 * (i === yes ? 1 - yesGo : 0.6)}>{res(card.line.en)}</Plate>;
            })}
            <Slotted from={three[bad]!} to={l.result} k={yesFly > 0 ? 0 : badFly} f={line} tone={jam > 0.5 ? 'red' : undefined}>{res(cards[bad]!.line.en)}</Slotted>
            {box1 > 0 && (
              <div className="cet-why" style={box(three[bad]!, { fontSize: l.kind === 'wide' ? l.f - 3 : l.f - (l.kind === 'short' ? 5 : 2), zIndex: 31, ...pop(box1, 0.7), boxShadow: `0 0 ${20 + 26 * bump(c.b('jam', 1, 0, 0.5))}px rgba(255, 90, 70, .6)` })}>
                <span><strong>{t('The machine jams.', 'La máquina se atasca.')}</strong> {tx(cards[bad]!.why!)}</span>
              </div>
            )}
            <Slotted from={three[yes]!} to={l.result} k={yesFly} f={line} tone={lit > 0.5 ? 'lit' : undefined}>{res(cards[yes]!.line.en)}</Slotted>
          </>
        )}
      </Machine>
      {!why && (
        <Hands out={Math.max(ramp(c.b('move', 1, 0.6, 0.9), 0, 1) * (c.b('result', 1, 0.7, 0.71) > 0 ? 0 : 1), c.p('works', 0.02, 0.07))}
          taps={c.b('result', 1, 0.7, 0.71) > 0
            ? [{ p: tip(three[bad]!), go: badGo, press: badPress }, { p: tip(three[yes]!), go: yesGo, press: yesPress }]
            : [{ p: tip(four[chosen]!), go: pickGo, press: pick }]} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ goal: what there is in the river */
/** Places of the film (1280×720) where the labels hang. */
const SPOTS = { bridge: [0.5, 0.3], river: [0.47, 0.6], people: [0.18, 0.36], door: [0.845, 0.25] } as const;
function Goal({ c, l }: { c: Clock; l: Lay }) {
  const out = c.b('goal', 2, 0, 0.25);
  if (out >= 1 || !c.on('goal') || c.on('move')) return null;
  const z = Math.max(l.film.w / 1280, l.film.h / 720); // the film fills its place, and what is left over is cut
  const at = ([x, y]: readonly [number, number]) => ({ x: l.film.x + l.film.w / 2 + (x - 0.5) * 1280 * z, y: l.film.y + l.film.h / 2 + (y - 0.5) * 720 * z });
  const big = l.kind === 'short' ? 46 : l.kind === 'wide' ? 36 : 29, a = at(SPOTS.bridge), b = at(SPOTS.river), from = at(SPOTS.people), to = at(SPOTS.door);
  const go = easeInOut(c.b('goal', 1, 0.1, 1));
  return (
    <div className="absolute inset-0" style={{ opacity: 1 - out }}>
      <Tag {...a} f={big} k={c.b('goal', 0, 0.12, 0.4) * (1 - c.b('goal', 1, -0.05, 0.1))}>{t('broken bridge', 'puente roto')}</Tag>
      <Tag {...b} f={big} k={c.b('goal', 0, 0.62, 0.85) * (1 - c.b('goal', 1, -0.05, 0.1))}>{t('fast river', 'río con fuerza')}</Tag>
      {go > 0 && (
        <>
          <svg className="absolute inset-0" width={l.W} height={l.H} style={{ zIndex: 14 }}>
            <path d={`M${from.x} ${from.y}Q${(from.x + to.x) / 2} ${from.y - l.film.h * 0.34} ${to.x} ${to.y}`} pathLength={1} fill="none" stroke="#ffd58c" strokeWidth={9} strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - go} style={{ filter: 'drop-shadow(0 0 10px rgba(255, 190, 90, .9))' }} />
          </svg>
          {KINDS.map((k, i) => {
            const e = clamp01(go * 1.25 - i * 0.12), x = lerp(lerp(from.x, (from.x + to.x) / 2, e), lerp((from.x + to.x) / 2, to.x, e), e), y = lerp(lerp(from.y, from.y - l.film.h * 0.34, e), lerp(from.y - l.film.h * 0.34, to.y, e), e), s = l.kind === 'tall' ? 74 : 104;
            return <At key={k} x={x - s / 2} y={y - s / 2} w={s} h={s} z={16} s={0.7 + 0.3 * easeOut(clamp01(go * 4))} o={clamp01(go * 5)}><Medallion kind={k} /></At>;
          })}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ works and tides: what it costs */
/** From a poor finish to the best one, in tides. */
const POOR = WON.best + 8;
function Cost({ c, l }: { c: Clock; l: Lay }) {
  const inn = c.p('move', 0, 0.14), out = c.p('crew', 0, 0.06);
  if (!c.on('move') || out >= 1) return null;
  const start = STORY.start.state.tides, closed = STORY.done.state.tides;
  const lost = c.b('tides', 1, 0.45, 1), swept = c.on('tides') ? lerp(start, start + SWEPT.extra, easeInOut(lost)) : lerp(start, closed, easeInOut(c.b('works', 0, 0.5, 0.8)));
  const count = c.b('tides', 2, 0, 0.85), few = Math.round(lerp(POOR, WON.best, easeInOut(count))), stars = WON.starsFor(few), panel = c.b('tides', 2, -0.12, 0.1);
  const size = l.kind === 'tall' ? 112 : l.kind === 'short' ? 190 : 168, f = l.kind === 'tall' ? 30 : l.kind === 'short' ? 46 : 36, big = c.b('tides', 0, 0, 0.35) * (1 - c.b('tides', 1, -0.05, 0.2));
  const gx = l.kind === 'tall' ? 20 : 44, gy = l.kind === 'tall' ? 18 : 40;
  const extra = l.kind === 'tall' ? { x: gx + 62, y: gy + size + 34 } : l.kind === 'wide' ? { x: gx + 62, y: gy + size + 44 } : { x: gx + size + f * 6.4, y: gy + size / 2 };
  const card: Box = l.kind === 'tall' ? { x: 24, y: 480, w: 672, h: 470 } : l.kind === 'short' ? { x: 320, y: 130, w: 960, h: 640 } : { x: 400, y: 180, w: 800, h: 520 };
  const s = l.kind === 'tall' ? 170 : l.kind === 'short' ? 244 : 204;
  return (
    <div className="absolute inset-0" style={{ opacity: 1 - out }}>
      <Tides value={swept} best={WON.best} x={gx} y={gy} size={size * (1 + 0.45 * easeInOut(big))} f={f * (1 + 0.3 * big)} k={inn * (1 - panel)} beat={c.on('tides') ? c.b('tides', 0, 0.35, 0.6) : c.b('works', 0, 0.6, 1)} />
      <Chip x={extra.x + 60} y={extra.y} f={f} k={c.b('jam', 1, 0.5, 0.75) * (1 - c.p('works', 0, 0.05))} colour="#9ae5cd" border="#62cfbb">{t('0 tides', '0 mareas')}</Chip>
      <Chip x={extra.x + 60} y={extra.y} f={f} k={Math.max(c.b('works', 0, 0.6, 0.8) * (1 - c.b('works', 1, -0.1, 0)), c.b('works', 1, 0.55, 0.75) * (1 - c.p('works', 0.95, 1)))} colour="#ffd58c">{t('+1 tide', '+1 marea')}</Chip>
      <Chip x={extra.x + 90} y={extra.y} f={f} k={c.b('tides', 1, 0.5, 0.75) * (1 - panel)} colour="#ffa394" border="#ff7562">{t(`${SWEPT.extra} extra tides`, `${SWEPT.extra} mareas más`)}</Chip>
      <Ribbon l={l} k={c.b('works', 0, 0.42, 0.58) * (1 - c.b('works', 1, -0.12, -0.02))} tone="lit">{done!.sentence!.en}</Ribbon>
      <Ribbon l={l} k={c.b('tides', 1, 0.02, 0.2) * (1 - panel)} tone="red">{SWEPT.sentence}</Ribbon>
      {panel > 0 && (
        <div className="cet-panel" style={box(card, { zIndex: 28, ...pop(panel, 0.8) })}>
          <div className="absolute flex justify-center" style={{ left: 0, right: 0, top: l.kind === 'tall' ? 30 : 34, gap: 22 }}>
            {[1, 2, 3].map((n) => <span key={n} style={{ width: s, height: s, transform: `scale(${n <= stars ? 1 + 0.14 * bump(ramp(count, [0, 0.35, 0.72][n - 1]!, [0.15, 0.6, 1][n - 1]!)) : 0.86})`, filter: n <= stars ? 'drop-shadow(0 0 22px rgba(255, 210, 120, .7))' : undefined }}><Star on={n <= stars} /></span>)}
          </div>
          <div className="absolute flex flex-col items-center" style={{ left: 0, right: 0, bottom: l.kind === 'tall' ? 46 : 42, gap: 16 }}>
            <div style={{ fontSize: l.kind === 'short' ? 78 : l.kind === 'tall' ? 62 : 70, fontWeight: 700, lineHeight: 1, color: '#ffd58c' }}>{few} <span style={{ fontSize: '.62em', color: '#f4eedb' }}>{t('tides', 'mareas')}</span></div>
            <TideBar tides={few} best={WON.best} />
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ crew: who, and never together */
function Crew({ c, l }: { c: Clock; l: Lay }) {
  if (!c.on('crew') || c.p('cross', 0, 0.05) >= 1) return null;
  const inn = (i: number) => c.p('crew', 0.02 + i * 0.05, 0.14 + i * 0.05) * (1 - c.p('cross', 0, 0.05));
  const fire = c.b('crew', 1, -0.05, 0.12), over = c.b('crew', 2, -0.1, 0.08), away = fire * (1 - over);
  const row = l.kind === 'wide' ? { y: 690, h: 168, w: 440, g: 36 } : l.kind === 'short' ? { y: 636, h: 236, w: 496, g: 24 } : { y: 506, h: 330, w: 216, g: 14 };
  const x0 = (l.W - row.w * 3 - row.g * 2) / 2, f = l.kind === 'wide' ? 36 : l.kind === 'short' ? 44 : 28;
  const place = (i: number): Box => ({ x: x0 + i * (row.w + row.g), y: row.y + away * (l.kind === 'tall' ? 520 : 420), w: row.w, h: row.h });
  const say = (k: Kind) => (k === 'X' ? bump(c.b('crew', 0, 0.05, 0.6)) : k === 'Z' ? bump(c.b('crew', 0, 0.5, 1.15)) : 0) + (k !== 'Z' ? c.b('crew', 2, 0.1, 0.4) * 0.8 : 0);
  const clash = c.b('crew', 1, 0.02, 0.3) * (1 - over), cy = l.kind === 'tall' ? 84 : l.kind === 'short' ? 250 : 236, s = l.kind === 'tall' ? 150 : l.kind === 'short' ? 210 : 180, hit = easeOut(c.b('crew', 1, 0.05, 0.35));
  const cx = l.kind === 'tall' ? 196 : l.W * 0.78;
  return (
    <div className="absolute inset-0">
      {KINDS.map((k, i) => <CrewCard key={k} kind={k} r={place(i)} f={f} k={inn(i)} ring={say(k)} dim={k === 'Z' ? c.b('crew', 2, 0.3, 0.6) : 0} mark={{ ok: k !== 'Z', k: c.b('crew', 2, (k === 'Z' ? 0.5 : i * 0.14) + 0.1, (k === 'Z' ? 0.5 : i * 0.14) + 0.35) }} />)}
      {clash > 0 && (
        <div className="absolute inset-0" style={{ zIndex: 25, opacity: clamp01(clash * 2) }}>
          {(['X', 'Z'] as const).map((k, i) => <At key={k} x={cx - s / 2 + (i ? 1 : -1) * lerp(s * 1.5, s * 0.66, hit)} y={cy - s / 2} w={s} h={s} r={(i ? 1 : -1) * 6 * (1 - hit)}><Medallion kind={k} /></At>)}
          <div className="absolute" style={{ left: cx - s * 0.42, top: cy - s * 0.42, width: s * 0.84, height: s * 0.84, ...pop(c.b('crew', 1, 0.3, 0.55), 2) }}>
            <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#2a1412" stroke="#ff7562" strokeWidth="7" /><path d="M28 28 72 72M72 28 28 72" stroke="#ff7562" strokeWidth="12" strokeLinecap="round" /></svg>
          </div>
        </div>
      )}
      <Ribbon l={l} k={c.b('crew', 1, 0.35, 0.6) * (1 - over)} tone="red">{lawLine('fire', 'easy').en}</Ribbon>
    </div>
  );
}

/* ------------------------------------------------------------------ cross: who gets on, the sentence, the trip */
const load = STORY.trips[0]!, riders = ridersOf(load);
const question = STORY.asked.phase.k === 'cross' ? STORY.asked.phase.prompt! : null;
const verbs = plates(STORY.asked), verb = verbs.findIndex((x) => x.kind === 'yes');
const returned = STORY.back.phase.k === 'cross' ? STORY.back.phase.message! : null;
function Cross({ c, l }: { c: Clock; l: Lay }) {
  if (!c.on('cross') || c.on('powers')) return null;
  const up = crossUp(c), ask = c.b('cross', 1, -0.08, 0.1);
  const m = l.machine, tall = l.kind === 'tall', inner: Box = { x: l.head.x, y: m.y + (l.kind === 'short' ? 50 : 44), w: l.head.w, h: m.h - (l.kind === 'short' ? 84 : 78) };
  const headY = inner.y + 4, rowY = headY + l.fh + (tall ? 18 : 22), rowH = inner.y + inner.h - rowY;
  // seats on the left, people in the middle, the button on the right (upright: one under the other)
  const low = l.kind === 'short', ps = tall ? 112 : low ? 200 : rowH * 0.56, seat = (i: number): Box => (tall ? { x: inner.x + inner.w / 2 - ps - 14 + i * (ps + 28), y: rowY, w: ps, h: ps } : { x: inner.x + 24 + i * (ps + 24), y: rowY + 14, w: ps, h: ps });
  const ty = tall ? rowY + ps + 26 : rowY, tx0 = tall ? inner.x : inner.x + ps * 2 + 92, tw = tall ? (inner.w - 20) / 3 : (inner.w - (tx0 - inner.x) - 20 - (low ? 0 : 290)) / 3, th = tall ? 168 : rowH;
  const token = (i: number): Box => ({ x: tx0 + i * (tw + 10), y: ty, w: tw, h: th });
  const button: Box = tall ? { x: inner.x + 120, y: inner.y + inner.h - 78, w: inner.w - 240, h: 78 } : low ? { x: inner.x + 12, y: rowY + rowH - 132, w: ps * 2 + 48, h: 124 } : { x: inner.x + inner.w - 290, y: rowY + rowH / 2 - 48, w: 290, h: 96 };
  const on = riders.map((_, i) => c.b('cross', 0, 0.14 + i * 0.22, 0.34 + i * 0.22)), aboard = on.filter((x) => x > 0.5).length;
  const press = c.b('cross', 0, 0.82, 1.06), answer = c.b('cross', 1, 0.72, 0.98), filled = answer > 0.5;
  const three: Box[] = Array.from({ length: verbs.length }, (_, i) => (tall ? { x: inner.x, y: rowY + 176 + i * 78, w: inner.w, h: 72 } : { x: inner.x + i * ((inner.w - 24) / 3 + 12), y: rowY + rowH * 0.52, w: (inner.w - 24) / 3, h: rowH * 0.48 }));
  const [a, b] = question!.frame.en.split('___');
  return (
    <>
      <Machine l={l} up={up} sockets={false} lit={filled ? 1 : 0}>
        {ask < 1 && (
          <div className="absolute inset-0" style={{ opacity: 1 - ask }}>
            <Heading l={l} y={headY} k={c.p('cross', 0.04, 0.12)}>{t('Who crosses?', '¿Quién cruza?')}</Heading>
            {[0, 1].map((i) => <div key={i} className="cet-seat" style={box(seat(i), { fontSize: ps * 0.5 })}>+</div>)}
            {KINDS.map((k, i) => <CrewCard key={k} kind={k} r={token(i)} f={tall ? 21 : low ? 42 : 27} k={1} ring={riders.includes(k) ? bump(on[riders.indexOf(k)]!) : 0} />)}
            {riders.map((k, i) => { const r = between(token(KINDS.indexOf(k)), seat(i), easeInOut(on[i]!)); return on[i]! > 0 && <At key={k} x={middle(r).x - ps / 2} y={middle(r).y - ps / 2 - 40 * bump(on[i]!)} w={ps} h={ps} z={24}><Medallion kind={k} /></At>; })}
            <div className="cet-btn" style={box(button, { fontSize: l.f + 2, opacity: aboard ? 1 : 0.45, transform: `scale(${1 - 0.06 * bump(press)})`, filter: press > 0 ? 'drop-shadow(0 0 16px rgba(255, 213, 140, .9))' : undefined })}>{t('Cross', 'Cruzar')} ({aboard}/{riders.length})</div>
          </div>
        )}
        {ask > 0 && (
          <div className="absolute inset-0" style={{ opacity: ask }}>
            <Heading l={l} y={headY} k={1}>{t('New situation: complete the sentence', 'Situación nueva: completa la oración')}</Heading>
            <div lang="en" style={{ position: 'absolute', left: inner.x, top: rowY, width: inner.w, padding: '8px 18px', borderLeft: '7px solid #d2a971', background: '#0f130e', fontSize: l.f + (tall ? 1 : 3), fontWeight: 700, lineHeight: 1.2 }}>
              {a}<span style={{ color: filled ? '#ffd58c' : '#f4eedb', borderBottom: filled ? 'none' : '4px solid #d2a971', padding: '0 .2em' }}>{filled ? verbs[verb]!.line.en : '\u00a0'.repeat(9)}</span>{b}
            </div>
            {verbs.map((v, i) => <Plate key={v.line.en} r={three[i]!} n={i + 1} f={l.f + 2} k={c.b('cross', 1, 0.02 + i * 0.07, 0.2 + i * 0.07)} glow={i === verb ? c.b('cross', 1, 0.5, 0.7) : 0} press={i === verb ? answer : 0} tone={i === verb && answer > 0 ? 'lit' : undefined} dim={filled && i !== verb ? 0.7 : 0}>{v.line.en}</Plate>)}
          </div>
        )}
      </Machine>
      <Hands out={Math.max(c.b('cross', 0, 1.05, 1.2) * (ask > 0.9 ? 0 : 1), c.b('cross', 1, 0.95, 1.1))} taps={ask > 0.9
        ? [{ p: tip(three[verb]!), go: c.b('cross', 1, 0.35, 0.7), press: answer }]
        : [...riders.map((k, i) => ({ p: middle(token(KINDS.indexOf(k))), go: c.b('cross', 0, -0.06 + i * 0.24, 0.14 + i * 0.22), press: c.b('cross', 0, 0.1 + i * 0.22, 0.28 + i * 0.22) })), { p: middle(button), go: c.b('cross', 0, 0.58, 0.8), press }]} />
      <Ribbon l={l} k={c.b('cross', 2, 0.25, 0.45) * (1 - c.p('cross', 0.965, 1))} tone="lit">{returned!.en}</Ribbon>
    </>
  );
}

/* ------------------------------------------------------------------ powers: notebook, What if…?, back in time */
const imagined = IMAGINED.shown.phase.k === 'whatif' ? IMAGINED.shown : null;
const cause = plates(HARD.cause).find((x) => x.kind === 'yes')!;
function Powers({ c, l }: { c: Clock; l: Lay }) {
  if (!c.on('powers') || c.p('win', 0, 0.05) >= 1) return null;
  const book = c.p('powers', 0, 0.09) * (1 - c.b('powers', 1, -0.1, 0.04)), what = c.b('powers', 1, 0.02, 0.2) * (1 - c.b('powers', 2, -0.08, 0.02)), back = c.b('powers', 2, 0, 0.14) * (1 - c.p('win', 0, 0.05));
  const tall = l.kind === 'tall', f = l.kind === 'wide' ? 42 : l.kind === 'short' ? 52 : 33;
  const pages: Box[] = tall ? [{ x: 34, y: 90, w: 652, h: 400 }, { x: 34, y: 512, w: 652, h: 420 }] : l.kind === 'short' ? [{ x: 90, y: 110, w: 700, h: 700 }, { x: 810, y: 110, w: 700, h: 700 }] : [{ x: 180, y: 170, w: 610, h: 560 }, { x: 810, y: 170, w: 610, h: 560 }];
  const item = STORY.jam.review[0]!, laws = [lawLine('fire', 'easy'), lawLine('rower', 'easy')];
  const used = c.b('powers', 1, 0.5, 0.75), tubes = Array.from({ length: IMAGINED.asked.whatIfs }), tw = tall ? 74 : l.kind === 'short' ? 120 : 100, tx0 = tall ? l.W - 3 * (tw + 10) - 20 : l.W - 3 * (tw + 16) - 60;
  const level = (text: string, k: number) => <Chip x={tall ? 150 : 230} y={tall ? 74 : l.kind === 'short' ? 135 : 124} f={tall ? 32 : l.kind === 'short' ? 46 : 38} k={k} colour="#f4e5b9">{text}</Chip>;
  const size = tall ? 112 : l.kind === 'short' ? 190 : 168, gf = tall ? 30 : l.kind === 'short' ? 46 : 36, fell = HARD.fell.state.tides;
  return (
    <div className="absolute inset-0">
      {book > 0 && (
        <div className="absolute inset-0" style={{ zIndex: 22, opacity: clamp01(book * 1.8), transform: `translateY(${(1 - easeOut(book)) * 120}px)` }}>
          <div className="absolute" style={{ ...(tall ? { left: 20, top: 30, width: 680, height: 920 } : { left: pages[0]!.x - 26, top: pages[0]!.y - 26, width: pages[1]!.x + pages[1]!.w - pages[0]!.x + 52, height: pages[0]!.h + 52 }), borderRadius: 16, background: 'linear-gradient(120deg, #4a2413, #2c140a)', boxShadow: '0 0 0 5px #c5aa7d, 0 30px 70px rgba(0,0,0,.7)' }} />
          {tall && <div className="absolute flex items-center justify-center gap-3" style={{ left: 20, right: 20, top: 40, height: 44 }}><span style={{ width: 38 }}><BookIcon /></span><span className="cet-title" style={{ fontSize: 32 }}>{t('Notebook', 'Cuaderno')}</span></div>}
          <div className="cet-page" style={box(pages[0]!, { fontSize: f, padding: tall ? '18px 26px' : '30px 38px' })}>
            <h3>{t('Laws', 'Leyes')}</h3>
            {laws.map((x, i) => <p key={x.en} lang="en" style={{ opacity: c.b('powers', 0, 0.3 + i * 0.16, 0.5 + i * 0.16) }}>• {x.en}</p>)}
          </div>
          <div className="cet-page" style={box(pages[1]!, { fontSize: f, padding: tall ? '18px 26px' : '30px 38px' })}>
            <h3>{t('Corrected', 'Corregidas')}</h3>
            <p lang="en" style={{ opacity: c.b('powers', 0, 0.62, 0.78) }}><s>{item.said}</s></p>
            <p lang="en" style={{ opacity: c.b('powers', 0, 0.78, 0.95) }}>{item.right}</p>
          </div>
        </div>
      )}
      {what > 0 && (
        <>
          {level(t('Medium · Hard', 'Medio · Difícil'), what)}
          <div className="absolute flex" style={{ left: tx0, top: tall ? 16 : 40, gap: tall ? 10 : 16, zIndex: 26, opacity: clamp01(what * 2) }}>
            {tubes.map((_, i) => {
              const empty = i >= imagined!.whatIfs; // the one this question empties
              return <span key={i} className="relative" style={{ width: tw, height: tw * 2.25 }}>
                <svg className="absolute inset-0" width="0" height="0" />
                <span className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full"><Tube full={false} /></span>
                <span className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" style={{ opacity: empty ? 1 - used : 1 }}><Tube full /></span>
              </span>;
            })}
          </div>
          <Ribbon l={l} k={c.b('powers', 1, 0.1, 0.3) * (1 - c.b('powers', 2, -0.08, 0.02))}>
            {`${IMAGINED.cond}, `}<span style={{ color: '#9ff0e2', opacity: c.b('powers', 1, 0.45, 0.6) }}>{plates(IMAGINED.asked).find((x) => x.kind === 'yes')!.line.en}.</span>
          </Ribbon>
          <Chip x={tall ? l.W / 2 : l.W / 2} y={tall ? l.ribbon.y + l.ribbon.h + 46 : l.ribbon.y - (l.kind === 'short' ? 52 : 44)} f={tall ? 30 : l.kind === 'short' ? 42 : 34} k={c.b('powers', 1, 0.72, 0.9) * (1 - c.b('powers', 2, -0.08, 0.02))} colour="#9ae5cd" border="#62cfbb">{t('0 tides', '0 mareas')}</Chip>
        </>
      )}
      {back > 0 && (
        <>
          {level(t('Hard', 'Difícil'), back)}
          <Tides value={lerp(fell, HARD.undone.state.tides, easeInOut(c.b('powers', 2, 0.5, 0.8)))} best={13} x={tall ? l.W - 330 : l.W - size - gf * 6.4} y={tall ? 18 : 40} size={size} f={gf} k={back} beat={c.b('powers', 2, 0.5, 0.9)} />
          <Ribbon l={l} k={c.b('powers', 2, 0.08, 0.26) * (1 - c.p('win', 0, 0.05))} tone="lit" r={tall ? { ...l.ribbon, h: 190 } : undefined}{...(l.kind === 'wide' ? { f: l.f + 4 } : undefined)}>{cause.line.en}</Ribbon>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ win */
function Win({ c, l }: { c: Clock; l: Lay }) {
  if (!c.on('win')) return null;
  const tall = l.kind === 'tall', score = c.b('win', 0, 0.22, 0.5) * (1 - c.b('win', 2, -0.05, 0.2)), name = c.b('win', 2, 0.02, 0.4);
  const s = tall ? 160 : l.kind === 'short' ? 214 : 176, ways = c.b('win', 1, 0.15, 0.5), card: Box = tall ? { x: 24, y: 486, w: 672, h: 470 } : l.kind === 'short' ? { x: 750, y: 60, w: 800, h: 780 } : { x: 860, y: 110, w: 660, h: 640 };
  const f = tall ? 31 : l.kind === 'short' ? 46 : 36, big = l.kind === 'tall' ? 84 : 150;
  return (
    <div className="absolute inset-0">
      {score > 0 && (
        <div className="cet-panel" style={box(card, { zIndex: 24, opacity: clamp01(score * 1.6), transform: `translateX(${tall ? 0 : (1 - easeOut(score)) * 120}px) translateY(${tall ? (1 - easeOut(score)) * 120 : 0}px)` })}>
          <div className="flex h-full flex-col items-center justify-evenly text-center">
            <div className="flex" style={{ gap: 14 }}>{[1, 2, 3].map((n) => <span key={n} style={{ width: s, height: s, ...pop(n <= WON.stars ? c.b('win', 0, 0.3 + n * 0.14, 0.48 + n * 0.14) : 1, 2.2) }}><Star on={n <= WON.stars} /></span>)}</div>
            <div style={{ fontSize: f * 1.3, fontWeight: 700, lineHeight: 1.1 }}><span style={{ color: '#ffd58c' }}>{WON.state.tides}</span> {t('tides', 'mareas')} · {t('best', 'mejor')} <span style={{ color: '#ffd58c' }}>{WON.best}</span></div>
            <div style={{ fontSize: f, lineHeight: 1.3, opacity: ways }}>
              <div style={{ fontFamily: 'var(--f-label)', letterSpacing: '.09em', textTransform: 'uppercase', color: '#cac8a2', fontSize: '1.05em' }}>{t('Ways to win', 'Formas de ganar')} (1/{WON.ways.length})</div>
              {[...WON.ways].sort((a, b) => Number(b === WON.way) - Number(a === WON.way)).map((w) => <div key={w} style={{ color: w === WON.way ? '#9ae5cd' : '#c6cdbd' }}>{w === WON.way ? `✓ ${t('guide rope', 'cuerda guía')}` : `? ${t('not found yet', 'sin descubrir')}`}</div>)}
            </div>
          </div>
        </div>
      )}
      {name > 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ zIndex: 30, ...pop(name, 0.82) }}>
          {GAME_TITLE.split(/ (.*)/).filter(Boolean).map((w) => <span key={w} className="cet-title" style={{ fontSize: big, lineHeight: 1.02, filter: 'drop-shadow(0 4px 0 #0b0f0c) drop-shadow(0 10px 22px rgba(0,0,0,.8))' }}>{w}</span>)}
          <span style={{ marginTop: 22, fontFamily: 'var(--f-label)', letterSpacing: tall ? '.12em' : '.24em', textTransform: 'uppercase', color: '#cac8a2', fontSize: tall ? 30 : 46, opacity: c.b('win', 2, 0.35, 0.65) }}>{GAME_SUBTITLE}</span>
        </div>
      )}
    </div>
  );
}

/** The chapter's name on a small plate, at the top. */
function Chapter({ name, l, k }: { name: string; l: Lay; k: number }) {
  if (k <= 0.004) return null;
  const tall = l.kind === 'tall';
  return <div className="absolute flex justify-center" style={{ left: 0, right: tall ? 20 : 0, top: tall ? 26 : 34, zIndex: 27, justifyContent: tall ? 'flex-end' : 'center', paddingLeft: l.kind === 'short' ? 420 : undefined }}><div className="cet-chip" style={{ position: 'static', borderRadius: 5, fontFamily: 'var(--f-label)', fontWeight: 400, letterSpacing: '.13em', textTransform: 'uppercase', color: '#f0e6c4', fontSize: tall ? 28 : l.kind === 'short' ? 42 : 32, ...pop(k, 0.7) }}>{name}</div></div>;
}

export function makeScene(titles: Readonly<Record<string, readonly [string, string]>>) {
  return function ConsequenceScene({ c, wide, W, H }: SceneProps) {
    const short = useSyncExternalStore(watch, () => matchMedia(shortScreen).matches, () => false);
    const l = settle(c, layoutFor(wide, short, W, H));
    // the chapters that leave the top of the drawing free carry their name there
    const named = (['move', 'result', 'jam', 'works', 'tides', 'crew', 'cross'] as const).filter((id) => titles[id] && c.on(id)).at(-1);
    const gone = Math.max(c.p('powers', 0, 0.02), c.on('tides') ? c.b('tides', 2, -0.12, 0.05) * (1 - c.p('crew', 0, 0.05)) : 0);
    return (
      <div className="cet absolute inset-0 overflow-hidden" data-layout={l.kind}>
        <Defs />
        <Background c={c} l={l} />
        {l.kind === 'tall' && <div className="cet-rim" style={box(l.film)} />}
        <Goal c={c} l={l} />
        <Crew c={c} l={l} />
        <Cost c={c} l={l} />
        <TheMachine c={c} l={l} />
        <Cross c={c} l={l} />
        <Powers c={c} l={l} />
        <Win c={c} l={l} />
        {named && <Chapter name={tx(titles[named]!)} l={l} k={c.p(named, 0, 0.08) * (1 - gone)} />}
        {l.kind !== 'tall' && <div className="cet-edge" />}
      </div>
    );
  };
}
