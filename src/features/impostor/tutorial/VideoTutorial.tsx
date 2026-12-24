/* The animated tutorial of Impostor's videogame mode (game/engine.ts): join, secret roles, missions on the
   game's own map (MapShot.tsx), the phone addicts' tricks, meetings, the vote, how each side wins and the points. */
import { useEffect, useMemo } from 'react';
import { At, Hand, PhoneFrame, appear, bump, clamp01, easeInOut, easeOut, lerp, pop, ramp } from '@/features/tutorials/kit';
import { COLORS, Lingo } from '../game/Character';
import { POINTS } from '../game/engine';
import type { Pt } from '../game/map';
import { qrDataUrl } from '../game/qr';
import type { Look } from '../game/types';
import { BLACK, BODY, Bubble, Button, C, Confetti, Head, Icon, K, Kicker, MONO, PEOPLE, Rays, Tag, Toon, Zap, hazard, plate } from './art';
import { MAP, MapShot, OpenVent, releaseMapPictures } from './MapShot';
import { ImpostorTutorial, sceneOf, type PartProps } from './Player';
import { videoSteps } from './script';

const [ANA, LEO, MIA, SAM, ZOE, MAX] = PEOPLE as [typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number], typeof PEOPLE[number]];
const CODE = 'K7MP';

/* ---------------------------------------------------------------- places of the map, by id */
const at = (p: Pt) => MAP.nearestFree(p) ?? p;
const roomVent = MAP.vents.find((v) => v.room === 'library') ?? MAP.vents[0]!;
const shelf = MAP.stations.find((s) => s.room === 'library' && s.mission === 'sort') ?? MAP.stations[0]!;
/** Where the phone addict strikes: open floor beside the library's vent. */
const VICTIM = at({ x: roomVent.x + 200, y: roomVent.y - 50 });
/** The way to the mission: in through the library's south door. */
const DOOR = MAP.roomDoors(shelf.room).filter((d) => d.v).sort((a, b) => b.y - a.y)[0];
const SPOT = at({ x: shelf.x, y: shelf.y + 40 });
const START = at(DOOR ? { x: DOOR.x + DOOR.w / 2, y: DOOR.y + DOOR.h + 40 } : { x: SPOT.x, y: SPOT.y + 400 });
const ROUTE = [START, ...(MAP.path(START, SPOT) ?? [SPOT])];
const MATE = at({ x: shelf.x + 210, y: shelf.y + 20 });

function Walker({ at, look, t, name, moving, dir = 1, dead, ghost, scared, happy, red }: { at: { x: number; y: number }; look: Look; t: number; name?: string; moving?: boolean; dir?: number; dead?: boolean; ghost?: boolean; scared?: boolean; happy?: boolean; red?: boolean }) {
  return (
    <g transform={`translate(${at.x},${at.y})`}>
      <Lingo look={look} t={t} seed={name} moving={moving} dir={dir} dead={dead} ghost={ghost} scared={scared} happy={happy} />
      {name && <text y={-124} textAnchor="middle" fontSize={24} fontWeight={800} fontFamily="Archivo,sans-serif" fill={red ? '#ff5a5a' : C.ink} stroke={K} strokeWidth={6} paintOrder="stroke">{name}</text>}
    </g>
  );
}
/** A point along a route, k from 0 to 1, and where it is heading. */
function along(pts: Pt[], k: number) {
  const len = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i]!.x, p.y - pts[i]!.y));
  let d = clamp01(k) * len.reduce((a, b) => a + b, 0), i = 0;
  while (i < len.length - 1 && d > len[i]!) d -= len[i++]!;
  const a = pts[i]!, b = pts[i + 1] ?? a, n = len[i] || 1, f = clamp01(d / n);
  const ux = (b.x - a.x) / n, uy = (b.y - a.y) / n;
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), dir: ux < -0.2 ? -1 : 1, ux, uy };
}
/** The camera follows the walker, a little above the feet. */
const follow = (p: Pt) => ({ x: p.x, y: p.y - 60 });

/* ---------------------------------------------------------------- scenes */
function Join({ c, wide, W, k }: PartProps) {
  const qr = useMemo(() => qrDataUrl(`${location.origin}/impostor/join/${CODE}`, K, C.ink), []);
  const scr = wide ? { x: 70, y: 150, w: 920, h: 500 } : { x: 24, y: 118, w: 672, h: 420 };
  const who = [ANA, LEO, SAM];
  const walk = (i: number) => c.p('join', [0.1, 0.18, 0.7][i]!, [0.36, 0.44, 0.9][i]!);
  const n = who.filter((_, i) => walk(i) > 0.9).length;
  const three = c.b('join', 2, 0.1, 0.4);
  const style = c.b('join', 1, 0.3, 1), steps = Math.floor(style * 3.999);
  const look: Look = { color: [9, 2, 6, 5][steps]!, hat: ['none', 'cap', 'beanie', 'crown'][steps]!, face: ['none', 'glasses', 'none', 'shades'][steps]!, extra: 'none' };
  const press = c.b('join', 1, 0.85, 1.25);
  return (
    <>
      <Head n={1} text="Scan to join" k={k} wide={wide} W={W} />
      <At x={scr.x} y={scr.y} w={scr.w} h={scr.h}>
        <div style={{ ...plate, width: '100%', height: '100%', position: 'relative', ...appear(k, { y: 40 }) }}>
          <div className="absolute flex items-center" style={{ left: 30, right: 30, top: 28, gap: wide ? 46 : 28 }}>
            <img src={qr} alt="" style={{ width: wide ? 320 : 250, border: `6px solid ${K}`, borderRadius: 12, imageRendering: 'pixelated', ...pop(c.p('join', 0.02, 0.12)) }} />
            <div>
              <Kicker size={wide ? 28 : 24}>Room code</Kicker>
              <div style={{ font: `400 ${wide ? 130 : 76}px/1.15 ${BLACK}`, letterSpacing: '.1em', color: C.yellow, textShadow: `5px 5px 0 ${K}` }}>{CODE}</div>
              <div style={{ font: `800 ${wide ? 34 : 28}px ${BODY}` }}>{n} players</div>
            </div>
          </div>
          <div className="absolute flex justify-center" style={{ left: 16, right: 16, bottom: 24 }}>
            <div style={{ padding: '12px 26px', border: `4px solid ${K}`, borderRadius: 14, background: n >= 3 ? C.green : C.orange, color: K, font: `400 ${wide ? 40 : 34}px ${BLACK}`, textTransform: 'uppercase', ...pop(three) }}>3 players or more</div>
          </div>
        </div>
      </At>
      {who.map((p, i) => {
        const w = walk(i), x = wide ? 220 + i * 310 : 120 + i * 240, y = wide ? 825 : 720;
        return (
          <div key={p.name}>
            <Toon x={lerp(x - 90, x, easeOut(w))} y={y} w={wide ? 130 : 100} look={p.look} t={c.t} seed={p.name} moving={w > 0 && w < 1} o={clamp01(w * 3)} happy={w >= 1} />
            <Tag x={x} y={y + 10} text={p.name} o={clamp01((w - 0.8) * 5)} size={26} />
          </div>
        );
      })}
      {wide ? (
        <>
          <At x={1090} y={150} w={400} h={720}>
            <div style={appear(c.p('join', 0.04, 0.15), { x: 90 })}>
              <PhoneFrame w={400} h={720} bg="#22282c">
                <div className="flex h-full flex-col items-center" style={{ padding: '56px 26px', gap: 22 }}>
                  <div style={{ font: `400 30px ${BLACK}`, textTransform: 'uppercase' }}>Your character</div>
                  <div style={{ width: 250, height: 290, border: `4px solid ${K}`, borderRadius: 14, background: 'radial-gradient(circle at 50% 70%,#3b4349,#1b2023)' }} />
                  <div className="flex gap-3">{[9, 2, 6, 5].map((col, i) => <span key={col} style={{ width: 62, height: 62, border: `4px solid ${K}`, borderRadius: 10, background: COLORS[col]!.c, boxShadow: i === steps ? `0 0 0 5px ${C.yellow}` : 'none' }} />)}</div>
                  <Button press={press} size={28} style={{ marginTop: 12 }}>Join the shift</Button>
                </div>
              </PhoneFrame>
            </div>
          </At>
          <Toon x={1290} y={510} w={170} look={look} t={c.t} seed="me" o={c.p('join', 0.1, 0.16)} s={1 + 0.08 * bump((style * 3) % 1)} happy />
        </>
      ) : (
        <>
          <At x={30} y={770} w={660} h={210}>
            <div style={{ ...plate, position: 'relative', height: '100%', ...appear(c.p('join', 0.04, 0.15), { y: 60 }) }}>
              <div className="absolute flex flex-col items-start gap-5" style={{ left: 230, top: 30 }}>
                <div style={{ font: `400 34px ${BLACK}`, textTransform: 'uppercase' }}>Your character</div>
                <Button press={press} size={30}>Join the shift</Button>
              </div>
            </div>
          </At>
          <Toon x={145} y={955} w={135} look={look} t={c.t} seed="me" o={c.p('join', 0.1, 0.16)} s={1 + 0.08 * bump((style * 3) % 1)} happy />
        </>
      )}
      {press > 0 && press < 1 && <Hand {...(wide ? { x: 1350, y: 740 } : { x: 520, y: 900 })} press={press} color={C.yellow} />}
    </>
  );
}

function RoleCard({ bad, w, h, wide }: { bad: boolean; w: number; h: number; wide: boolean }) {
  return (
    <div style={{ width: w, height: h, boxSizing: 'border-box', border: `5px solid ${K}`, borderRadius: 16, background: bad ? C.rust : C.plate, boxShadow: `0 10px 0 ${K}`, overflow: 'hidden', textAlign: 'center' }}>
      <div style={{ height: 18, background: hazard(14, bad ? C.orange : C.yellow) }} />
      <div className="flex flex-col items-center" style={{ padding: wide ? '26px 24px' : '14px 18px', gap: wide ? 20 : 18 }}>
        <div className="flex flex-col items-center" style={{ flexDirection: wide ? 'column' : 'row', gap: wide ? 18 : 20 }}>
          <Icon name={bad ? 'phone' : 'books'} size={wide ? 150 : 76} color={bad ? C.orange : C.green} />
          <div style={{ font: `400 ${wide ? 52 : 40}px/1.08 ${BLACK}`, textTransform: 'uppercase', color: bad ? C.orange : C.green, textShadow: `3px 3px 0 ${K}`, maxWidth: wide ? undefined : 470 }}>{bad ? 'Addicted to phone student' : 'Good student'}</div>
        </div>
        <div style={{ font: `700 ${wide ? 34 : 35}px/1.3 ${BODY}`, textWrap: 'balance' }}>{bad ? 'Stop the good students. Do not get caught!' : 'Finish your English missions. Find the addicts!'}</div>
      </div>
    </div>
  );
}
function Role({ c, wide, W, k }: PartProps) {
  const good = c.b('role', 1, 0, 0.35), bad = c.b('role', 2, 0, 0.3);
  const seal = c.b('role', 0, 0.1, 0.5);
  const cards = wide ? [{ x: 180, y: 140, w: 590, h: 500 }, { x: 830, y: 140, w: 590, h: 500 }] : [{ x: 30, y: 125, w: 660, h: 300 }, { x: 30, y: 455, w: 660, h: 300 }];
  const who = [ANA, MIA, LEO, SAM, ZOE, MAX];
  return (
    <>
      <Head n={2} text="Your secret role" k={k} wide={wide} W={W} />
      {cards.map((r, i) => {
        const f = i ? bad : good, open = f > 0.5;
        return (
          <At key={i} x={r.x} y={r.y} w={r.w} h={r.h}>
            <div style={{ ...appear(seal, { y: 60 }) }}>
              <div style={{ transform: `scaleX(${Math.max(0.03, Math.abs(Math.cos(f * Math.PI)))})` }}>
                {open ? <RoleCard bad={!!i} w={r.w} h={r.h} wide={wide} />
                  : <div className="grid place-items-center" style={{ width: r.w, height: r.h, boxSizing: 'border-box', border: `5px solid ${K}`, borderRadius: 16, background: 'repeating-linear-gradient(45deg,#3b4349 0 22px,#2b3236 22px 44px)', boxShadow: `0 10px 0 ${K}`, font: `400 ${wide ? 150 : 110}px ${BLACK}`, color: C.yellow }}>?</div>}
              </div>
            </div>
          </At>
        );
      })}
      {who.map((p, i) => {
        const imp = p === LEO && bad > 0.6;
        const x = wide ? 250 + i * 220 : 75 + i * 114, y = wide ? 866 : 930, w = wide ? 130 : 100;
        return <Toon key={p.name} x={x} y={y - (imp ? 14 * bump(c.b('role', 2, 0.4, 1)) : 0)} w={w} look={p.look} t={c.t} seed={p.name} o={c.p('role', 0.02 + i * 0.015, 0.1 + i * 0.015)} happy={!imp && good > 0.5} scared={imp} s={imp ? 1.2 : 1} />;
      })}
    </>
  );
}

const WORDS = [{ w: 'apple', shelf: 0 }, { w: 'dog', shelf: 1 }, { w: 'bread', shelf: 0 }, { w: 'cat', shelf: 1 }];
function Walk({ c, wide, W, k }: PartProps) {
  const walk = c.p('walk', 0.06, 0.4), moving = walk > 0 && walk < 1;
  const me = along(ROUTE, walk);
  const panel = c.b('walk', 1, 0.05, 0.3);
  const sorted = WORDS.map((_, i) => c.b('walk', 1, 0.3 + i * 0.16, 0.48 + i * 0.16));
  const done = sorted.every((v) => v >= 1);
  const fake = c.b('walk', 2, 0, 0.3);
  const view = wide ? { x: 60, y: 140, w: 940, h: 730 } : { x: 20, y: 112, w: 680, h: 500 };
  const vw = wide ? 760 : 660, vh = (vw * view.h) / view.w;
  const cam = follow(me);
  /* everything the camera will see on the way, painted once */
  const region = useMemo(() => {
    const cams = ROUTE.map(follow), xs = cams.map((p) => p.x), ys = cams.map((p) => p.y);
    const x = Math.min(...xs) - vw / 2 - 10, y = Math.min(...ys) - vh / 2 - 10;
    return { x, y, w: Math.max(...xs) + vw / 2 + 10 - x, h: Math.max(...ys) + vh / 2 + 10 - y };
  }, [vw, vh]);
  const side = wide ? { x: 1050, w: 490 } : { x: 20, w: 680 };
  const joyK = c.b('walk', 0, 0, 0.3);
  return (
    <>
      <Head n={3} text="Walk and work" k={k} wide={wide} W={W} />
      <div style={appear(k, { y: 40 })}>
        <MapShot view={view} cx={cam.x} cy={cam.y} vw={vw} region={region}>
          <Walker at={MATE} look={LEO.look} t={c.t} name="Leo" dir={-1} />
          {/* the game's mission marker: a ring on the floor and a bouncing pin */}
          <g transform={`translate(${SPOT.x},${SPOT.y})`}>
            <ellipse rx={38 + Math.sin(c.t * 5) * 3} ry={24 + Math.sin(c.t * 5) * 2} fill={done ? C.green : C.yellow} fillOpacity={0.18} stroke={done ? C.green : C.yellow} strokeWidth={6} />
            {!done && (
              <g transform={`translate(0,${-150 + Math.sin(c.t * 4) * 5})`}>
                <path d="M 0 20 C -6 8 -21 2 -21 -14 A 21 21 0 0 1 21 -14 C 21 2 6 8 0 20 Z" fill={C.yellow} stroke={K} strokeWidth={4} />
                <text y={-4} textAnchor="middle" fontSize={28} fontFamily={BLACK} fill={K}>!</text>
              </g>
            )}
          </g>
          <Walker at={me} look={MIA.look} t={c.t} name="You" moving={moving} dir={me.dir} happy={done} />
          {fake > 0 && (
            <g transform={`translate(${MATE.x},${MATE.y - 204}) scale(${easeOut(fake)})`}>
              <rect x={-105} y={-42} width={210} height={66} rx={20} fill={C.orange} stroke={K} strokeWidth={5} />
              <path d="M -10 24 L 0 42 L 10 24" fill={C.orange} stroke={K} strokeWidth={5} strokeLinejoin="round" />
              <text y={4} textAnchor="middle" fontSize={30} fontWeight={800} fontFamily="Archivo,sans-serif" fill={K}>Pretending…</text>
            </g>
          )}
        </MapShot>
      </div>
      {/* the thumb that drives */}
      {(() => {
        const jx = view.x + 130, jy = view.y + view.h - 120, dx = moving ? me.ux * 44 : 0, dy = moving ? me.uy * 44 : 0;
        const o = joyK * (1 - c.p('walk', 0.42, 0.48));
        if (o <= 0) return null;
        return (
          <>
            <div className="absolute rounded-full" style={{ left: jx - 75, top: jy - 75, width: 150, height: 150, opacity: o, border: '6px solid rgba(242,239,230,.8)', background: 'rgba(14,17,19,.45)', zIndex: 10 }} />
            <div className="absolute rounded-full" style={{ left: jx - 34 + dx, top: jy - 34 + dy, width: 68, height: 68, opacity: o, background: C.yellow, border: `5px solid ${K}`, zIndex: 11 }} />
            <Hand x={jx + dx} y={jy + dy} o={o} color={C.yellow} />
          </>
        );
      })()}
      <At x={side.x} y={wide ? 140 : 636} w={side.w} h={wide ? 110 : 90}>
        <div className="flex items-center gap-4" style={{ ...plate, height: '100%', padding: '0 20px', ...appear(c.p('walk', 0.04, 0.14), { x: 60 }) }}>
          <span style={{ font: `700 ${wide ? 28 : 28}px ${MONO}`, textTransform: 'uppercase' }}>Missions</span>
          <span style={{ flex: 1, height: 32, border: `4px solid ${K}`, borderRadius: 6, background: C.well, overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: `${lerp(30, 55, c.b('walk', 1, 0.95, 1.2))}%`, background: 'repeating-linear-gradient(45deg,#7bbf5a 0 12px,#5f9a2b 12px 24px)' }} /></span>
        </div>
      </At>
      <At x={side.x} y={wide ? 280 : 752} w={side.w} h={wide ? 590 : 238}>
        <div style={{ ...plate, position: 'relative', height: '100%', ...pop(panel) }}>
          <div className="text-center" style={{ paddingTop: wide ? 24 : 12, font: `400 ${wide ? 40 : 34}px ${BLACK}`, textTransform: 'uppercase', color: C.yellow }}>Shelve the words</div>
          {['Food', 'Animals'].map((s, i) => {
            const bw = (side.w - 8 - 60) / 2;
            return <div key={s} className="absolute flex items-end justify-center" style={{ left: 20 + i * (bw + 20), width: bw, bottom: 18, height: wide ? 270 : 110, border: `4px solid ${K}`, borderRadius: 12, background: '#6b4a2e', paddingBottom: 8, boxSizing: 'border-box', font: `800 ${wide ? 34 : 30}px ${BODY}` }}>{s}</div>;
          })}
          {WORDS.map((w, i) => {
            const f = easeInOut(sorted[i]!), bw = (side.w - 8 - 60) / 2, slot = WORDS.slice(0, i).filter((x) => x.shelf === w.shelf).length;
            const from = { x: 20 + i * ((side.w - 48) / 4), y: wide ? 130 : 62 };
            const to = { x: 20 + w.shelf * (bw + 20) + (wide ? (bw - 130) / 2 : 14 + slot * 150), y: wide ? 328 + slot * 80 : 112 };
            return <span key={w.w} className="absolute text-center" style={{ left: lerp(from.x, to.x, f), top: lerp(from.y, to.y, f), width: wide ? 130 : 140, border: `4px solid ${K}`, borderRadius: 8, background: C.ink, color: K, font: `800 ${wide ? 30 : 28}px/1.6 ${BODY}`, boxSizing: 'border-box', zIndex: 2 }}>{w.w}</span>;
          })}
          {done && <div className="absolute inset-x-0 flex justify-center" style={{ top: wide ? 180 : 62, zIndex: 3, ...pop(c.b('walk', 1, 0.95, 1.2), 2) }}><Kicker bg={C.green} size={wide ? 46 : 34}>✓ +{POINTS.mission}</Kicker></div>}
        </div>
      </At>
    </>
  );
}

function Danger({ c, wide, W, k }: PartProps) {
  const second = c.b('danger', 1, 0, 0.01) > 0, third = c.b('danger', 2, 0, 0.01) > 0;
  const view = wide ? { x: 180, y: 140, w: 1240, h: 730 } : { x: 20, y: 112, w: 680, h: 870 };
  const vent = roomVent, victim = VICTIM;
  const go = c.b('danger', 0, 0.15, 0.7), hit = c.b('danger', 0, 0.75, 1.5), dead = hit > 0.05;
  const hop = c.b('danger', 1, 0.05, 0.5), dark = c.b('danger', 1, 0.5, 0.8);
  const start = { x: victim.x + 260, y: victim.y }, near = { x: victim.x + 85, y: victim.y };
  const leo = hop > 0 ? { x: lerp(near.x, vent.x, hop), y: lerp(near.y, vent.y, hop) - 110 * bump(hop) } : { x: lerp(start.x, near.x, go), y: start.y };
  const vw = wide ? 940 : 560;
  const cx = (vent.x + start.x) / 2, cy = victim.y - (wide ? 40 : 20);
  const holdA = c.b('danger', 2, 0.25, 0.5), holdB = c.b('danger', 2, 0.55, 0.8), fixed = c.b('danger', 2, 0.85, 1.05);
  const secs = 45 - Math.floor(c.b('danger', 2, 0, 1) * 12);
  return (
    <>
      <Head n={4} text={third ? 'Fire alarm!' : second ? 'Lights out!' : 'Danger!'} k={k} wide={wide} W={W} color={C.red} />
      {!third ? (
        <div style={appear(k, { y: 40 })}>
          <MapShot view={view} cx={cx} cy={cy} vw={vw} dark={dark} light={{ x: victim.x - 60, y: victim.y - 50 }}>
            <Walker at={victim} look={ANA.look} t={c.t} name="Ana" dead={dead} dir={1} />
            <OpenVent x={vent.x} y={vent.y} open={bump(c.b('danger', 1, 0.05, 0.75))} />
            {hop < 0.95 && <Walker at={leo} look={LEO.look} t={c.t} name="Leo" red dir={-1} moving={(go > 0 && go < 1) || (hop > 0 && hop < 1)} happy={dead} />}
          </MapShot>
          {hit > 0 && !second && <Zap x={view.x + view.w / 2 + (victim.x - cx) * (view.w / vw)} y={view.y + view.h / 2 + (victim.y - 50 - cy) * (view.w / vw)} k={hit * 0.9} text="ZAP!" size={wide ? 360 : 340} />}
        </div>
      ) : (
        <>
          <At x={wide ? 620 : 210} y={wide ? 135 : 112} w={300} h={wide ? 130 : 110}>
            <div className="flex items-center justify-center" style={{ ...plate, height: '100%', background: C.rust, visibility: fixed > 0 ? 'hidden' : undefined, font: `400 ${wide ? 82 : 68}px ${BLACK}`, color: C.ink, ...pop(c.b('danger', 2, 0, 0.2)) }}>0:{String(secs).padStart(2, '0')}</div>
          </At>
          {MAP.spec.panels.map((pn, i) => {
            const p = { id: pn.id, room: MAP.place(pn.room).en, who: i ? SAM : MIA, hold: i ? holdB : holdA };
            const r = wide ? { x: 130 + i * 710, y: 310, w: 630, h: 560 } : { x: 30, y: 250 + i * 370, w: 660, h: 345 };
            const on = p.hold >= 1, col = on ? C.green : C.red;
            const bx = wide ? r.x + r.w - 210 : r.x + r.w - 190, by = wide ? r.y + 270 : r.y + 180;
            return (
              <div key={p.id}>
                <At x={r.x} y={r.y} w={r.w} h={r.h}>
                  <div style={{ ...plate, position: 'relative', height: '100%', ...appear(c.b('danger', 2, i * 0.08, 0.2 + i * 0.08), { y: 80 }) }}>
                    <div className="text-center" style={{ paddingTop: 16, font: `400 ${wide ? 44 : 36}px ${BLACK}`, textTransform: 'uppercase' }}>Panel {p.id} · {p.room}</div>
                  </div>
                </At>
                <Toon x={r.x + 180} y={r.y + r.h - 34} w={wide ? 220 : 170} look={p.who.look} t={c.t} seed={p.who.name} dir={1} moving={p.hold > 0 && p.hold < 0.5} o={clamp01(p.hold * 2)} happy={fixed > 0.5} />
                <div className="absolute grid place-items-center rounded-full" style={{ left: bx - 100, top: by - 100, width: 200, height: 200, background: col, border: `10px solid ${K}`, boxShadow: `0 0 0 ${10 + (on ? 0 : 8 * Math.abs(Math.sin(c.t * 5)))}px ${col}66`, font: `400 40px ${BLACK}`, color: K, textTransform: 'uppercase', zIndex: 4, opacity: clamp01(c.b('danger', 2, 0.1, 0.25)) }}>{on ? 'Held!' : 'Hold'}</div>
                {p.hold > 0 && <Hand x={bx + 40} y={by + 60} press={on ? 0 : p.hold} o={p.hold * (1 - fixed)} color={C.yellow} size={100} />}
              </div>
            );
          })}
          <At x={0} y={wide ? 150 : 122} w={W} z={20}>
            <div className="flex justify-center" style={pop(fixed, 2)}><Kicker bg={C.green} size={wide ? 62 : 48}>Saved!</Kicker></div>
          </At>
        </>
      )}
    </>
  );
}

function Splash({ text, icon, color, bg, k, t, wide, W, H, caller, body }: { text: string; icon: 'megaphone' | 'bell'; color: string; bg: string; k: number; t: number; wide: boolean; W: number; H: number; caller: Look; body?: Look }) {
  return (
    <div className="absolute" style={{ left: 0, top: wide ? 120 : 110, width: W, bottom: 0, zIndex: 25, opacity: clamp01(k * 3) }}>
      <div className="absolute" style={{ left: 30, right: 30, top: 14, bottom: 24, borderRadius: 24, border: `5px solid ${K}`, background: bg, overflow: 'hidden' }}>
        <Rays x={(W - 70) / 2} y={(H - 170) / 2} r={wide ? 900 : 700} t={t} o={1} color="#ffffff" />
      </div>
      <Toon x={W / 2 - (wide ? 320 : 200)} y={wide ? 430 : 440} w={wide ? 220 : 160} look={caller} t={t} seed="caller" scared={!!body} />
      <div className="absolute" style={{ left: W / 2 - (wide ? 90 : 75), top: wide ? 200 : 230, color, transform: `rotate(${Math.sin(t * 22) * 12 * (1 - clamp01(k - 0.3))}deg)`, scale: String(0.6 + 0.4 * easeOut(k)) }}><Icon name={icon} size={wide ? 180 : 150} /></div>
      {body && <Toon x={W / 2 + (wide ? 320 : 200)} y={wide ? 420 : 430} w={wide ? 200 : 150} look={body} t={t} seed="body" dead />}
      <div className="absolute text-center" style={{ left: 60, right: 60, top: wide ? 500 : 520, font: `400 ${wide ? 100 : 72}px/1.05 ${BLACK}`, textTransform: 'uppercase', color, textShadow: `6px 6px 0 ${K}`, textWrap: 'balance', ...pop(k, 0.5) }}>{text}</div>
    </div>
  );
}
function Meet({ c, wide, W, H, k }: PartProps) {
  const bell = c.b('meet', 1, 0, 0.01) > 0, talk = c.b('meet', 2, 0, 0.01) > 0;
  const view = wide ? { x: 180, y: 140, w: 1240, h: 730 } : { x: 20, y: 112, w: 680, h: 870 };
  const body = VICTIM, ring = MAP.spec.bell, sam = at({ x: ring.x - 150, y: ring.y + 40 });
  const tap = c.b('meet', 1, 0.25, 0.55), alarm = c.b('meet', 1, 0.55, 0.95);
  const press = c.b('meet', 0, 0.3, 0.7), splash = c.b('meet', 0, 0.7, 1.2);
  const talkers = [
    { p: MIA, say: 'I saw Leo near the body.', at: c.b('meet', 2, 0.05, 0.3) },
    { p: LEO, say: 'I was in the Library.', at: c.b('meet', 2, 0.45, 0.65) },
    { p: SAM, say: 'Where were you, Leo?', at: c.b('meet', 2, 0.75, 0.95) },
  ];
  return (
    <>
      <Head n={5} text={talk ? 'Discuss!' : bell ? 'The bell' : 'Report!'} k={k} wide={wide} W={W} color={C.orange} />
      {!bell && (
        <>
          <div style={appear(k, { y: 40 })}>
            <MapShot view={view} cx={body.x} cy={body.y - 10} vw={wide ? 940 : 560}>
              <Walker at={body} look={ANA.look} t={c.t} name="Ana" dead />
              <Walker at={{ x: body.x - 140 + 30 * easeOut(c.b('meet', 0, 0, 0.4)), y: body.y + 30 }} look={MIA.look} t={c.t} name="Mia" scared dir={1} moving={c.b('meet', 0, 0, 0.4) < 1} />
            </MapShot>
          </div>
          <At x={wide ? 1000 : 190} y={wide ? 710 : 800} w={340}>
            <div className="flex justify-center" style={pop(c.b('meet', 0, 0, 0.3))}><Button press={press} bg={C.red} size={54} style={{ color: C.ink }}>Report</Button></div>
          </At>
          {press > 0 && press < 1 && <Hand x={wide ? 1210 : 420} y={wide ? 755 : 850} press={press} color={C.yellow} size={110} />}
          {splash > 0 && <Splash text="Dead body reported!" icon="megaphone" color="#ff8f6a" bg="#7d2f16" k={splash} t={c.t} wide={wide} W={W} H={H} caller={MIA.look} body={ANA.look} />}
        </>
      )}
      {bell && !talk && (
        <>
          <MapShot view={view} cx={ring.x - 40} cy={ring.y - 40} vw={wide ? 940 : 560}>
            <circle cx={ring.x} cy={ring.y} r={110 + Math.sin(c.t * 8) * 8} fill="none" stroke={C.yellow} strokeWidth={7} />
            <Walker at={sam} look={SAM.look} t={c.t} name="Sam" />
          </MapShot>
          <At x={wide ? 1000 : 190} y={wide ? 710 : 800} w={340}>
            <div className="flex justify-center"><Button press={tap} size={54}>Bell</Button></div>
          </At>
          {tap > 0 && tap < 1 && <Hand x={wide ? 1210 : 420} y={wide ? 755 : 850} press={tap} color={C.yellow} size={110} />}
          {alarm > 0 && <Splash text="Emergency meeting!" icon="bell" color={C.yellow} bg="#7a5a00" k={alarm} t={c.t} wide={wide} W={W} H={H} caller={SAM.look} />}
        </>
      )}
      {talk && talkers.map(({ p, say, at }, i) => {
        if (wide) {
          const x = [290, 800, 1310][i]!;
          return (
            <div key={p.name}>
              <Toon x={x} y={800} w={200} look={p.look} t={c.t} seed={p.name} dir={i === 2 ? -1 : 1} scared={p === LEO && talkers[2]!.at > 0.5} />
              <Tag x={x} y={812} text={p.name} size={30} />
              <Bubble x={x} y={800 - 200 * 1.24 + 4} w={460} k={at} size={46} bg={p === LEO ? C.orange : C.ink}>{say}</Bubble>
            </div>
          );
        }
        const y = 150 + i * 280, left = i !== 1;
        return (
          <div key={p.name}>
            <Toon x={left ? 92 : 628} y={y + 180} w={130} look={p.look} t={c.t} seed={p.name} dir={left ? 1 : -1} scared={p === LEO && talkers[2]!.at > 0.5} />
            <Tag x={left ? 92 : 628} y={y + 188} text={p.name} size={26} />
            <At x={left ? 180 : 20} y={y + 30} w={520} h={170}>
              <div className="flex h-full items-center">
                <div style={{ width: '100%', border: `4px solid ${K}`, borderRadius: 24, background: p === LEO ? C.orange : C.ink, color: K, padding: '22px', font: `800 42px/1.22 ${BODY}`, textAlign: 'center', textWrap: 'balance', ...pop(at, 0.3) }}>{say}</div>
              </div>
            </At>
          </div>
        );
      })}
    </>
  );
}

const BALLOTS = [{ who: ANA, at: 0.35 }, { who: MIA, at: 0.6 }, { who: SAM, at: 0.85 }];
function Vote({ c, wide, W, k }: PartProps) {
  const out = c.b('vote', 1, 0, 0.01) > 0, ghost = c.b('vote', 2, 0, 0.01) > 0;
  const press = c.b('vote', 0, 0.05, 0.3);
  const place = (i: number) => (wide ? { x: 70 + i * 372, y: 180, w: 344, h: 480 } : { x: 20 + (i % 2) * 350, y: 120 + Math.floor(i / 2) * 372, w: 330, h: 350 });
  const who = [ANA, LEO, MIA, SAM];
  const fly = c.b('vote', 1, 0.15, 0.9);
  return (
    <>
      <Head n={6} text={ghost ? 'Ghosts' : out ? 'Ejected!' : 'Vote!'} k={k} wide={wide} W={W} color={ghost ? C.purple : C.yellow} />
      {!out && who.map((p, i) => {
        const r = place(i), mine = i === 1, landed = mine ? BALLOTS.map((b) => c.b('vote', 0, b.at - 0.2, b.at)) : [];
        const n = landed.filter((v) => v >= 1).length;
        return (
          <div key={p.name}>
            <At x={r.x} y={r.y} w={r.w} h={r.h}>
              <div style={{ ...plate, position: 'relative', height: '100%', background: mine && press > 0.5 ? C.rust : plate.background, ...appear(c.p('vote', 0.01 + i * 0.02, 0.08 + i * 0.02), { y: 70 }) }}>
                <div className="absolute inset-x-0 text-center" style={{ top: wide ? 270 : 178, font: `400 ${wide ? 42 : 34}px ${BLACK}`, textTransform: 'uppercase' }}>{p.name}</div>
                {mine && <div className="absolute" style={{ right: 16, top: 12, font: `400 ${wide ? 64 : 52}px ${BLACK}`, color: C.orange }}>{n}</div>}
              </div>
            </At>
            <Toon x={r.x + r.w / 2} y={r.y + (wide ? 250 : 170)} w={wide ? 170 : 115} look={p.look} t={c.t} seed={p.name} o={c.p('vote', 0.02 + i * 0.02, 0.09 + i * 0.02)} scared={mine && n > 1} />
            {landed.map((v, b) => v > 0 && (
              <Toon key={b} x={lerp(r.x + r.w / 2, r.x + r.w * (0.22 + b * 0.28), v)} y={lerp(r.y + 10, r.y + r.h - (wide ? 30 : 22), v * v)} w={wide ? 74 : 62} look={BALLOTS[b]!.who.look} t={c.t} seed={BALLOTS[b]!.who.name} />
            ))}
          </div>
        );
      })}
      {!out && <At x={0} y={wide ? 710 : 888} w={W}><div className="flex justify-center" style={pop(c.b('vote', 0, 0.3, 0.5))}><Button bg="#4a5359" size={wide ? 46 : 38} style={{ color: C.ink }}>Skip vote</Button></div></At>}
      {!out && press > 0 && press < 1 && (() => { const r = place(1); return <Hand x={r.x + r.w * 0.62} y={r.y + r.h * 0.45} press={press} color={C.yellow} size={110} />; })()}
      {out && !ghost && (
        <>
          <At x={wide ? 150 : 24} y={wide ? 160 : 130} w={wide ? 1300 : 672} h={wide ? 690 : 830}>
            <div style={{ width: '100%', height: '100%', border: `5px solid ${K}`, borderRadius: 16, background: 'radial-gradient(circle at 50% 40%,#3b4349,#141a1d)', boxShadow: `0 10px 0 ${K}` }} />
          </At>
          <div className="absolute inset-0" style={{ transformOrigin: `${lerp(wide ? 800 : 360, W + 200, easeInOut(fly))}px ${420 - 120 * bump(fly)}px`, transform: `rotate(${fly * 720}deg)` }}>
            <Toon x={lerp(wide ? 800 : 360, W + 200, easeInOut(fly))} y={520 - 120 * bump(fly)} w={wide ? 240 : 200} look={LEO.look} t={c.t} seed="Leo" scared />
          </div>
          <div className="absolute text-center" style={{ left: wide ? 200 : 50, right: wide ? 200 : 50, top: wide ? 560 : 600, font: `400 ${wide ? 74 : 56}px/1.1 ${BLACK}`, textTransform: 'uppercase', textWrap: 'balance', textShadow: `5px 5px 0 ${K}`, ...pop(c.b('vote', 1, 0.4, 0.65), 2) }}>Leo was addicted to his phone!</div>
        </>
      )}
      {ghost && (
        <>
          <At x={wide ? 150 : 24} y={wide ? 160 : 130} w={wide ? 1300 : 672} h={wide ? 690 : 830}>
            <div style={{ width: '100%', height: '100%', border: `5px solid ${K}`, borderRadius: 16, background: 'radial-gradient(circle at 50% 50%,#3d3460,#171a2a)', boxShadow: `0 10px 0 ${K}` }} />
          </At>
          <Toon x={lerp(wide ? 330 : 140, wide ? 720 : 235, easeInOut(c.b('vote', 2, 0, 0.6)))} y={wide ? 700 : 640} w={wide ? 320 : 250} look={ANA.look} t={c.t} seed="Ana" ghost />
          <Tag x={wide ? 1150 : 510} y={wide ? 690 : 750} text="Mission done ✓" size={wide ? 38 : 34} bg={C.green} color={K} o={c.b('vote', 2, 0.65, 0.8)} />
          <div className="absolute grid place-items-center" style={{ left: (wide ? 1150 : 530) - 110, top: wide ? 380 : 420, width: 220, height: 220, borderRadius: '50%', border: `8px solid ${C.yellow}`, background: C.well, font: `400 140px ${BLACK}`, color: C.yellow, transform: `scale(${1 + 0.05 * Math.sin(c.t * 5)})`, opacity: clamp01(c.b('vote', 2, 0.1, 0.3)) }}>{c.b('vote', 2, 0.65, 0.8) > 0.5 ? '✓' : '!'}</div>
        </>
      )}
    </>
  );
}

function Win({ c, wide, W, k }: PartProps) {
  const good = c.b('win', 0, 0, 0.3), bar = c.b('win', 0, 0.3, 0.6), gone = c.b('win', 0, 0.65, 0.95);
  const bad = c.b('win', 1, 0, 0.3), alarm = c.b('win', 2, 0, 0.3);
  const L = wide ? { x: 60, y: 140, w: 720, h: 730 } : { x: 24, y: 112, w: 672, h: 430 };
  const R = wide ? { x: 820, y: 140, w: 720, h: 730 } : { x: 24, y: 562, w: 672, h: 430 };
  const Panel = ({ r, title, color, on }: { r: typeof L; title: string; color: string; on: number }) => (
    <At x={r.x} y={r.y} w={r.w} h={r.h}>
      <div style={{ ...plate, height: '100%', overflow: 'hidden', ...appear(on, { y: 70 }) }}>
        <div className="text-center" style={{ padding: wide ? '22px 10px' : '14px 10px', background: color, color: K, borderBottom: `4px solid ${K}`, font: `400 ${wide ? 46 : 36}px/1.15 ${BLACK}`, textTransform: 'uppercase' }}>{title}</div>
      </div>
    </At>
  );
  const secs = Math.max(0, 45 - Math.floor(c.b('win', 2, 0.2, 1) * 45));
  return (
    <>
      <Head n={7} text="Who wins?" k={k} wide={wide} W={W} />
      {Panel({ r: L, title: 'Good students win', color: C.green, on: good })}
      {Panel({ r: R, title: 'Phone addicts win', color: C.orange, on: bad })}
      {good > 0.5 && (
        <>
          <At x={L.x + 40} y={L.y + (wide ? 140 : 100)} w={L.w - 80}>
            <div style={{ font: `800 ${wide ? 36 : 30}px ${BODY}`, marginBottom: 10 }}>All missions done</div>
            <div style={{ height: wide ? 56 : 44, border: `4px solid ${K}`, borderRadius: 8, background: C.well, overflow: 'hidden' }}><div style={{ height: '100%', width: `${lerp(20, 100, bar)}%`, background: 'repeating-linear-gradient(45deg,#7bbf5a 0 14px,#5f9a2b 14px 28px)' }} /></div>
          </At>
          <At x={L.x} y={L.y + (wide ? 320 : 215)} w={L.w}><div className="text-center" style={{ font: `400 ${wide ? 48 : 34}px ${BLACK}`, color: C.yellow, opacity: clamp01(gone * 3) }}>OR: no more addicts</div></At>
          <Toon x={L.x + L.w / 2} y={L.y + L.h - (wide ? 50 : 24)} w={wide ? 200 : 115} look={LEO.look} t={c.t} seed="Leo" o={clamp01(gone * 3)} scared />
          <div className="absolute" style={{ left: L.x + L.w / 2 - (wide ? 110 : 70), top: L.y + L.h - (wide ? 190 : 115), width: wide ? 220 : 140, height: 20, borderRadius: 10, background: C.red, border: `5px solid ${K}`, transform: `rotate(-35deg) scale(${easeOut(ramp(gone, 0.5, 1))})`, zIndex: 6 }} />
        </>
      )}
      {bad > 0.5 && (
        <>
          {[0, 1].map((i) => (
            <Toon key={i} x={R.x + (i ? R.w * 0.78 : R.w * 0.22)} y={R.y + (wide ? 370 : 280)} w={wide ? 170 : 125} look={i ? ANA.look : LEO.look} t={c.t} seed={i ? 'Ana' : 'Leo'} happy={!i} scared={!!i} dir={i ? -1 : 1} />
          ))}
          <At x={R.x} y={R.y + (wide ? 250 : 170)} w={R.w}><div className="text-center" style={{ font: `400 ${wide ? 90 : 76}px ${BLACK}`, color: C.orange, textShadow: `4px 4px 0 ${K}`, ...pop(c.b('win', 1, 0.4, 0.65)) }}>1 = 1</div></At>
          <At x={R.x + 40} y={R.y + (wide ? 440 : 298)} w={R.w - 80} h={wide ? 240 : 110}>
            <div className={wide ? 'flex h-full flex-col items-center justify-center gap-3' : 'flex h-full items-center justify-center gap-5'} style={{ border: `4px solid ${K}`, borderRadius: 14, background: C.rust, ...pop(alarm) }}>
              <Icon name="siren" size={wide ? 70 : 60} color={C.ink} />
              <span style={{ font: `400 ${wide ? 96 : 66}px/1 ${BLACK}` }}>0:{String(secs).padStart(2, '0')}</span>
            </div>
          </At>
        </>
      )}
    </>
  );
}

function Points({ c, wide, W, H, k }: PartProps) {
  const chips = [
    { name: 'Mission', pts: `+${POINTS.mission}`, icon: 'books' as const },
    { name: 'Good vote', pts: `+${POINTS.vote}`, icon: 'target' as const },
    { name: 'Win', pts: `+${POINTS.crewWin} / +${POINTS.impostorWin}`, icon: 'trophy' as const },
  ];
  const party = c.b('points', 1, 0, 0.3);
  const who = [ANA, LEO, MIA, SAM, ZOE];
  return (
    <>
      <Head n={8} text="Points" k={k} wide={wide} W={W} />
      {chips.map((p, i) => {
        const g = c.b('points', 0, i * 0.28, 0.25 + i * 0.28);
        return (
          <At key={p.name} x={wide ? 90 + i * 490 : 60} y={wide ? 160 : 130 + i * 180} w={wide ? 440 : 600} h={wide ? 290 : 160}>
            <div className={wide ? 'flex flex-col items-center justify-center gap-4' : 'flex items-center justify-between'} style={{ ...plate, height: '100%', padding: '0 30px', ...pop(g) }}>
              <Icon name={p.icon} size={wide ? 90 : 74} color={C.yellow} />
              <span style={{ font: `400 ${wide ? 42 : 36}px ${BLACK}`, textTransform: 'uppercase' }}>{p.name}</span>
              <span style={{ font: `400 ${wide ? 62 : 40}px ${BLACK}`, color: C.green, textShadow: `3px 3px 0 ${K}`, whiteSpace: 'nowrap' }}>{p.pts}</span>
            </div>
          </At>
        );
      })}
      {who.map((p, i) => {
        const x = wide ? 290 + i * 255 : 90 + i * 135, y = wide ? 720 : 830, jump = party > 0 ? Math.abs(Math.sin(c.t * 5 + i)) * 40 * party : 0;
        return <Toon key={p.name} x={x} y={y - jump} w={wide ? 160 : 110} look={p.look} t={c.t} seed={p.name} o={k} happy={party > 0.2} />;
      })}
      <At x={0} y={wide ? 772 : 880} w={W}><div className="flex justify-center" style={pop(party)}><Button size={wide ? 62 : 52}>Let's play!</Button></div></At>
      <Confetti k={c.b('points', 1, 0, 2.6)} W={W} H={H} />
    </>
  );
}

export default function VideoTutorial({ onClose }: { onClose: () => void }) {
  useEffect(() => releaseMapPictures, []);
  const { steps, Scene } = useMemo(() => {
    const steps = videoSteps();
    return { steps, Scene: sceneOf(steps, { join: Join, role: Role, walk: Walk, danger: Danger, meet: Meet, vote: Vote, win: Win, points: Points }) };
  }, []);
  return <ImpostorTutorial steps={steps} Scene={Scene} mode="video" onClose={onClose} />;
}
