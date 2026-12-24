/* The animated tutorial of Border Hop: a real map (same shapes as the game) on the left and, beside it, the piece of
   the screen being explained. Every position comes from the tutorial's clock. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { geoEquirectangular, geoGraticule10, geoPath } from 'd3-geo';
import type { Topology } from 'topojson-specification';
import { t } from '@/lib/gameLang';
import { Tutorial, type SceneProps, type TutorialTheme } from '@/features/tutorials/Tutorial';
import { At, Hand, appear, bump, clamp01, easeOut, pop, ramp, typed } from '@/features/tutorials/kit';
import type { Clock } from '@/features/tutorials/timeline';
import { COUNTRY_INFO } from './data/countryInfo';
import { buildWorld, type World } from './graph';
import { flagUrl } from './Info';
import { borderHopSteps, EXAMPLE } from './tutorialScript';
import { WheelSvg } from './Wheel';

const THEME: TutorialTheme = {
  bg: 'radial-gradient(80% 70% at 30% 10%,#1b3566,#070d1c 70%)',
  panel: '#14213d', line: '#3d5687', ink: '#f6ecd0', dim: '#c9d4ea', accent: '#ffd23f', onAccent: '#1b1400', font: "'Fredoka',Inter,sans-serif",
};
const INK = '#14100c', PAPER = '#f1e4c3';
const COLOR = { start: '#3b82f6', end: '#f43f5e', green: '#22c55e', yellow: '#facc15', gray: '#94a3b8' } as const;
type Mk = keyof typeof COLOR;

const NAME: Record<string, string> = { [EXAMPLE.start]: 'Colombia', [EXAMPLE.end]: 'Spain', [EXAMPLE.green]: 'Brazil', [EXAMPLE.gray]: 'Algeria', [EXAMPLE.yellow]: 'Morocco', [EXAMPLE.last]: 'France' };
/** Where each label (and the route line) sits, [lon, lat]. */
const AT: Record<string, [number, number]> = {
  [EXAMPLE.start]: [-73.5, 3.5], [EXAMPLE.end]: [-3.8, 40], [EXAMPLE.green]: [-52, -10], [EXAMPLE.gray]: [3, 27], [EXAMPLE.yellow]: [-8, 31], [EXAMPLE.last]: [2.5, 47.5],
};
const GUIANA: [number, number] = [-53.2, 4];

/** The colours of the map at this moment (the same results game.ts gives for this example). */
function marksAt(c: Clock): Record<string, Mk> {
  const m: Record<string, Mk> = {};
  if (c.p('goal', 0.05, 0.1) > 0) m[EXAMPLE.start] = 'start';
  if (c.p('goal', 0.3, 0.35) > 0) m[EXAMPLE.end] = 'end';
  if (c.b('colors', 0, 0.25) > 0) m[EXAMPLE.green] = 'green';
  if (c.b('colors', 1, 0.3) > 0) m[EXAMPLE.gray] = 'gray';
  if (c.b('colors', 2, 0.3) > 0) m[EXAMPLE.yellow] = 'yellow';
  if (c.b('colors', 3, 0.4) > 0) m[EXAMPLE.gray] = 'yellow';
  if (c.b('win', 0, 0.05) > 0) m[EXAMPLE.last] = 'green';
  return m;
}

function useMapShapes() {
  const [world, setWorld] = useState<World | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/vendor/countries-110m.json').then((r) => r.json() as Promise<Topology>).then((j) => alive && setWorld(buildWorld(j))).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  return world;
}

function MapArt({ c, w, h, world }: { c: Clock; w: number; h: number; world: World | null }) {
  const geo = useMemo(() => {
    const proj = geoEquirectangular().fitExtent([[14, 14], [w - 14, h - 14]], { type: 'MultiPoint', coordinates: [[-88, -26], [20, 56]] });
    const path = geoPath(proj);
    return { proj, grid: path(geoGraticule10()) ?? '', shapes: (world?.shapes ?? []).map((s) => ({ code: s.code, d: path(s.feature) ?? '' })) };
  }, [world, w, h]);
  const marks = marksAt(c);
  const xy = (p: [number, number]) => geo.proj(p)!;
  const P = (code: string) => xy(AT[code]!);
  // the route that draws itself at the end: Colombia, Brazil, (French Guiana is France), France, Spain
  const route = [P(EXAMPLE.start), P(EXAMPLE.green), xy(GUIANA), P(EXAMPLE.last), P(EXAMPLE.end)];
  const drawn = c.b('win', 0, 0.2, 1.3);
  const goalDash = c.p('goal', 0.55, 0.9) * (1 - c.p('route', 0, 0.1));
  return (
    <svg width={w} height={h} style={{ display: 'block', borderRadius: 34, border: `6px solid ${INK}`, boxShadow: '0 24px 60px rgba(0,0,0,.55)' }}>
      <defs><radialGradient id="bhsea" cx="50%" cy="40%" r="75%"><stop offset="0" stopColor="#22508a" /><stop offset="1" stopColor="#081630" /></radialGradient></defs>
      <rect width={w} height={h} fill="url(#bhsea)" />
      <path d={geo.grid} fill="none" stroke="#fff" strokeOpacity=".08" />
      {geo.shapes.map((s, i) => {
        const mk = s.code ? marks[s.code] : undefined;
        return <path key={i} d={s.d} fill={mk ? COLOR[mk] : '#d8c998'} fillOpacity={mk ? 1 : 0.34} stroke={mk ? INK : '#f1e4c3'} strokeOpacity={mk ? 1 : 0.45} strokeWidth={mk ? 2.5 : 1} />;
      })}
      {goalDash > 0 && <path d={`M${P(EXAMPLE.start)} Q ${xy([-38, 52])} ${P(EXAMPLE.end)}`} fill="none" stroke="#fff" strokeWidth="6" strokeDasharray="2 18" strokeDashoffset={-c.t * 40} strokeLinecap="round" opacity={goalDash} />}
      {drawn > 0 && <path d={`M${route.join(' L')}`} pathLength={1} fill="none" stroke="#fff" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - drawn} style={{ filter: 'drop-shadow(0 0 8px #fff)' }} />}
      {Object.entries(marks).map(([code, mk]) => {
        const [x, y] = P(code), name = NAME[code]!, tw = name.length * 14 + 46;
        // small countries: the label sits beside them so the colour stays in view
        const dy = code === EXAMPLE.last ? -36 : code === EXAMPLE.yellow ? 14 : code === EXAMPLE.gray ? 16 : code === EXAMPLE.end ? -6 : 0;
        const dx = code === EXAMPLE.yellow ? -66 : code === EXAMPLE.gray ? 44 : code === EXAMPLE.end ? -72 : 0;
        return (
          <g key={code} transform={`translate(${Math.min(w - tw / 2 - 10, x + dx)} ${y + dy})`}>
            <rect x={-tw / 2} y={-19} width={tw} height={38} rx={19} fill={PAPER} stroke={INK} strokeWidth="3.5" />
            <circle cx={-tw / 2 + 20} r={9} fill={COLOR[mk]} stroke={INK} strokeWidth="2.5" />
            <text x={11} y={8} textAnchor="middle" fontFamily="Fredoka, Inter, sans-serif" fontWeight="700" fontSize="23" fill={INK}>{name}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** Text is bigger in the narrow column of the wide drawing (a projector read from the back of the class). */
const wide = (w: number) => w < 600; // the side column of the wide drawing
const zoomOf = (w: number) => (wide(w) ? 1.3 : 1);
const Panel = ({ w, h, children, bg = PAPER }: { w: number; h: number; children: ReactNode; bg?: string }) => (
  <div className="flex flex-col items-center justify-center overflow-hidden" style={{ width: w, height: h, padding: 18, background: bg, color: INK, border: `6px solid ${INK}`, borderRadius: 32, boxShadow: `8px 8px 0 ${INK}`, fontFamily: "'Fredoka',Inter,sans-serif", fontWeight: 700 }}>
    <div className="flex w-full flex-col items-center gap-4 text-center" style={{ zoom: zoomOf(w) }}>{children}</div>
  </div>
);
const Big = ({ children, color = INK, size = 40 }: { children: ReactNode; color?: string; size?: number }) => <div style={{ fontFamily: "'Chango',Impact,sans-serif", fontWeight: 400, fontSize: size, lineHeight: 1.1, color }}>{children}</div>;
const Pill = ({ children, on, bg = '#fff', style }: { children: ReactNode; on?: boolean; bg?: string; style?: React.CSSProperties }) => (
  <span className="inline-flex items-center justify-center gap-2" style={{ minHeight: 52, padding: '4px 20px', border: `4px solid ${INK}`, borderRadius: 999, background: on ? '#ffd23f' : bg, fontSize: 25, ...style }}>{children}</span>
);
const Dot = ({ mk }: { mk: Mk }) => <i style={{ width: 24, height: 24, borderRadius: '50%', background: COLOR[mk], border: `3px solid ${INK}`, display: 'inline-block' }} />;
const Input = ({ text, caret }: { text: string; caret: boolean }) => (
  <div className="flex items-center" style={{ width: '100%', height: 72, padding: '0 20px', border: `5px solid ${INK}`, borderRadius: 20, background: '#fff', fontSize: 34 }}>
    {text || <span style={{ opacity: 0.35 }}>{t('Country…', 'País…')}</span>}{caret && <span style={{ width: 4, height: 34, marginLeft: 3, background: INK }} />}
  </div>
);
const Flag = ({ code, w }: { code: string; w: number }) => <img src={flagUrl(COUNTRY_INFO[code]!.iso)} alt="" style={{ width: w, height: w * 0.75, objectFit: 'cover', border: `3px solid ${INK}`, borderRadius: 6, boxShadow: '4px 5px 0 rgba(20,16,12,.35)' }} />;
const WHEEL = ['Ana', 'Leo', 'Sofi', 'Juan', 'Mia', 'Tom'];

/** The tries of this example: an Easy route with 2 countries in between gives 2 + 3 = 5. */
function Tries({ used }: { used: number }) {
  return <div className="flex gap-2.5">{Array.from({ length: 5 }, (_, i) => <i key={i} style={{ width: 34, height: 34, borderRadius: '50%', border: `4px solid ${INK}`, background: i < used ? 'transparent' : '#ffd23f', opacity: i < used ? 0.4 : 1 }} />)}</div>;
}

function Side({ c, id, w, h }: { c: Clock; id: string; w: number; h: number }) {
  if (id === 'goal') return (
    <Panel w={w} h={h}>
      <Big size={46} color="#b3372a">BORDER HOP</Big>
      <div style={appear(c.p('goal', 0.08, 0.25), { y: 24 })}><Pill><Dot mk="start" />Colombia</Pill></div>
      <div style={{ fontSize: 44, ...appear(c.p('goal', 0.55, 0.7), { y: 12 }) }} aria-hidden>↓ ? ↓</div>
      <div style={appear(c.p('goal', 0.32, 0.5), { y: 24 })}><Pill><Dot mk="end" />Spain</Pill></div>
    </Panel>
  );
  if (id === 'route') {
    const free = c.b('route', 1, 0, 0.2);
    return (
      <Panel w={w} h={h}>
        <Big size={34}>{t('Route', 'Ruta')}</Big>
        <div className="grid w-full grid-cols-2 gap-3">
          {['Easy', 'Normal', 'Hard', 'Free'].map((l, i) => <Pill key={l} on={free > 0 ? l === 'Free' : l === 'Easy' && c.b('route', 0, 0.5) > 0} style={{ borderRadius: 20, ...pop(c.p('route', 0.02 + i * 0.04, 0.14 + i * 0.04)) }}>{l}</Pill>)}
        </div>
        <div className="grid w-full gap-3" style={appear(free, { y: 30 })}>
          <Pill on={c.b('route', 1, 0.45) > 0}>South America</Pill>
          <Pill style={{ opacity: c.b('route', 1, 0.7) > 0 ? 1 : 0.4 }}>{c.b('route', 1, 0.7) > 0 ? 'Colombia' : '…'}</Pill>
        </div>
      </Panel>
    );
  }
  if (id === 'turn') {
    const spin = easeOut(c.b('turn', 0, 0, 1)), named = c.b('turn', 0, 0.95, 1.1), type = c.b('turn', 1, 0.15, 0.75);
    const size = Math.min(w / zoomOf(w) - 60, h / zoomOf(w) - 230);
    return (
      <Panel w={w} h={h} bg="#F7D78A">
        <div className="relative" style={{ width: size, height: size }}>
          <div style={{ width: size, height: size, transform: `rotate(${spin * 1080}deg)` }}><WheelSvg names={WHEEL} /></div>
          <span className="absolute" style={{ left: '50%', top: -12, marginLeft: -16, width: 0, height: 0, borderLeft: '16px solid transparent', borderRight: '16px solid transparent', borderTop: `34px solid ${INK}` }} />
        </div>
        <div style={{ height: 56, ...pop(named) }}><Big size={48} color="#b3372a">Ana!</Big></div>
        <div className="w-full" style={appear(c.b('turn', 1, 0, 0.15), { y: 20 })}><Input text={typed('Brazil', type)} caret={type > 0 && type < 1} /></div>
      </Panel>
    );
  }
  if (id === 'colors') {
    const rows: [string, Mk, string, number][] = [
      ['Brazil', 'green', '+3', c.b('colors', 0, 0.25, 0.45)],
      ['Algeria', c.b('colors', 3, 0.4) > 0 ? 'yellow' : 'gray', '+0', c.b('colors', 1, 0.3, 0.5)],
      ['Morocco', 'yellow', '+1', c.b('colors', 2, 0.3, 0.5)],
    ];
    const typing = [0, 1, 2].map((j) => c.b('colors', j, 0, 0.3)), now = typing[2]! > 0 ? 2 : typing[1]! > 0 ? 1 : 0;
    const word = ['Brazil', 'Algeria', 'Morocco'][now]!;
    return (
      <Panel w={w} h={h}>
        <Input text={typing[now]! < 1 ? typed(word, typing[now]!) : ''} caret={typing[now]! < 1} />
        <div className="grid w-full gap-3">
          {rows.map(([n, mk, pts, k]) => (
            <div key={n} className="flex items-center gap-3" style={{ height: 62, padding: '0 18px', border: `4px solid ${INK}`, borderRadius: 18, background: '#fff', fontSize: 30, ...pop(k) }}>
              <Dot mk={mk} /><span className="flex-1 text-left">{n}</span><Big size={28} color="#1f7a3a">{pts}</Big>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1" style={{ fontSize: 20 }}>
          {(['green', 'yellow', 'gray'] as const).map((mk) => <span key={mk} className="inline-flex items-center gap-1.5"><Dot mk={mk} />{mk === 'green' ? t('Best route', 'Ruta óptima') : mk === 'yellow' ? t('Longer route', 'Más larga') : t('Not connected', 'Sin conectar')}</span>)}
        </div>
      </Panel>
    );
  }
  if (id === 'challenge') {
    const open = c.b('challenge', 0, 0.6, 1), ok = c.b('challenge', 2, 0.05) > 0;
    if (open <= 0) return (
      <Panel w={w} h={h}>
        <div style={{ transform: `scale(${1 + 0.05 * Math.sin(c.t * 5) - 0.08 * bump(c.b('challenge', 0, 0.45, 0.65))})` }}>
          <Pill style={{ minHeight: 100, fontSize: 36 }}>Brazil ➜</Pill>
        </div>
        <span style={{ fontSize: 22 }}>{t('Fun fact + challenge', 'Dato curioso + reto')}</span>
      </Panel>
    );
    return (
      <Panel w={w} h={h} bg="#fff">
        <div className="flex items-center gap-4" style={pop(open)}><Flag code={EXAMPLE.green} w={110} /><Big size={46}>Brazil</Big></div>
        <div style={{ fontSize: 29, lineHeight: 1.3 }}>It's very hot and humid in Brazil, so you <span style={{ color: '#b3372a', borderBottom: '5px solid #b3372a', padding: '0 14px' }}>{ok ? 'must' : '?'}</span> drink a lot of water.</div>
        <div className="grid w-full grid-cols-3 gap-3">
          {['can', 'should', 'must'].map((m, i) => <Pill key={m} bg={ok && m === 'must' ? '#22c55e' : PAPER} style={{ borderRadius: 20, minHeight: 68, ...appear(c.b('challenge', 1, i * 0.25, i * 0.25 + 0.3), { y: 20 }) }}>{m}</Pill>)}
        </div>
        <div style={{ height: 52, ...pop(c.b('challenge', 2, 0.35, 0.6)) }}><Big size={44} color="#1f7a3a">+2 Ana</Big></div>
      </Panel>
    );
  }
  if (id === 'help') return (
    <Panel w={w} h={h}>
      <Pill on={c.b('help', 0, 0.45) > 0} style={{ minHeight: 70, fontSize: 32, transform: `scale(${1 - 0.08 * bump(c.b('help', 0, 0.35, 0.6))})` }}>💡 {t('Hint', 'Pista')}</Pill>
      <div style={{ padding: '12px 18px', border: `4px solid ${INK}`, borderRadius: 18, background: '#CFE0EE', fontSize: 25, ...appear(c.b('help', 0, 0.55, 0.85), { y: 20 }) }}>{t('Hint: in Spanish it is «Francia». How do you say it in English?', 'Pista: en español es «Francia». ¿Cómo se dice en inglés?')}</div>
      <div className="flex flex-col items-center gap-3" style={appear(c.b('help', 1, 0, 0.3), { y: 20 })}>
        <span style={{ fontSize: 24 }}>{t('Tries left: 2', 'Intentos: quedan 2')}</span>
        <Tries used={3} />
      </div>
    </Panel>
  );
  if (id === 'again') {
    const open = c.b('again', 0, 0.7, 1), info = COUNTRY_INFO[EXAMPLE.green]!;
    const short = h < 500; // the tall drawing has less room for the card
    const rows: [string, string][] = [[t('Capital', 'Capital'), info.capital!], [t('Language', 'Idioma'), info.languages![0]!], [t('People', 'Población'), info.population!]];
    return (
      <div style={pop(open, 0.3)}>
        <Panel w={w} h={h} bg="#fff">
          <div style={{ transform: `perspective(600px) rotateY(${6 * Math.sin(c.t * 2)}deg)`, ...{ opacity: clamp01(c.b('again', 1, 0, 0.3) * 3 + 0.001) } }}><Flag code={EXAMPLE.green} w={short ? 120 : 170} /></div>
          <Big size={short ? 34 : 40}>Brazil</Big>
          {rows.map(([k, v], i) => (
            <div key={k} className="flex w-full items-center justify-between gap-3" style={{ marginTop: short ? -8 : 0, padding: short ? '2px 16px' : '6px 16px', border: `4px solid ${INK}`, borderRadius: 16, background: PAPER, fontSize: short ? 22 : 23, ...appear(c.b('again', 1, 0.25 + i * 0.2, 0.5 + i * 0.2), { x: 30 }) }}><span style={{ color: '#6a5636' }}>{k}</span><span>{v}</span></div>
          ))}
        </Panel>
      </div>
    );
  }
  return (
    <Panel w={w} h={h} bg="#ffd23f">
      <div style={pop(c.b('win', 0, 0.55, 0.9))}><Big size={wide(w) ? 40 : 52} color="#b3372a">{t('ROUTE COMPLETE!', '¡RUTA LISTA!')}</Big></div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {['Colombia', 'Brazil', 'France', 'Spain'].map((n, i) => <Pill key={n} style={{ fontSize: 23, minHeight: 46, padding: '2px 14px', ...pop(c.b('win', 0, 0.6 + i * 0.12, 0.8 + i * 0.12)) }}>{n}</Pill>)}
      </div>
      <div style={{ fontSize: 26, ...appear(c.b('win', 1, 0.2, 0.6), { y: 16 }) }}>{t('Fewer countries = better class score', 'Menos países = mejor puntaje de la clase')}</div>
    </Panel>
  );
}

const IDS = ['goal', 'route', 'turn', 'colors', 'challenge', 'help', 'again', 'win'];

function makeScene(world: World | null) {
  return function Scene({ c, wide }: SceneProps) {
    const id = [...IDS].reverse().find((x) => c.on(x)) ?? 'goal';
    const map = wide ? { x: 30, y: 26, w: 980, h: 848 } : { x: 14, y: 10, w: 692, h: 540 };
    const side = wide ? { x: 1050, y: 26, w: 510, h: 848 } : { x: 14, y: 566, w: 684, h: 420 };
    // the hand taps Brazil on the map to open its card again
    const proj = geoEquirectangular().fitExtent([[14, 14], [map.w - 20, map.h - 20]], { type: 'MultiPoint', coordinates: [[-88, -26], [20, 56]] });
    const [bx, by] = proj(AT[EXAMPLE.green]!)!;
    const go = c.b('again', 0, 0, 0.55), hand = go > 0 ? 1 - c.b('again', 1, 0, 0.2) : 0;
    // confetti at the end, from the clock so it can go back
    const party = c.b('win', 0, 0.9, 2.6);
    return (
      <>
        <At x={map.x} y={map.y}><MapArt c={c} w={map.w} h={map.h} world={world} /></At>
        <At x={side.x} y={side.y} w={side.w} h={side.h}>
          <div style={appear(ramp(c.p(id, 0, 0.08), 0, 1), { x: wide ? 40 : 0, y: wide ? 0 : 30 })}><Side c={c} id={id} w={side.w} h={side.h} /></div>
        </At>
        <Hand x={map.x + bx + 30 + 200 * (1 - easeOut(go))} y={map.y + by + 36 + 160 * (1 - easeOut(go))} o={hand} press={c.b('again', 0, 0.55, 0.85)} />
        {party > 0 && party < 1 && Array.from({ length: 40 }, (_, i) => (
          <At key={i} x={map.x + ((i * 97) % map.w)} y={map.y + ((i * 53) % 120) + party * (map.h - 200) * (0.6 + (i % 5) / 10)} w={14} h={22} r={i * 37 + party * 720} o={1 - ramp(party, 0.75, 1)}>
            <span className="block h-full w-full" style={{ background: ['#22c55e', '#f43f5e', '#3b82f6', '#ffd23f', '#fff'][i % 5] }} />
          </At>
        ))}
      </>
    );
  };
}

export default function BorderHopTutorial({ onClose }: { onClose: () => void }) {
  const steps = useMemo(() => borderHopSteps(), []);
  const world = useMapShapes();
  const Scene = useMemo(() => makeScene(world), [world]);
  return (
    <Tutorial steps={steps} Scene={Scene} theme={THEME} onClose={onClose} label={t('Border Hop tutorial', 'Tutorial de Border Hop')}
      title={<span style={{ font: "400 clamp(22px,3vw,40px) 'Chango',Impact,sans-serif", color: '#ffd23f' }}>BORDER HOP</span>} />
  );
}
