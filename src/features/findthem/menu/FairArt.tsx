/**
 * Viñetas SVG de Find Them! (120×90; el suelo empieza en y=62): los seis lugares, las estaciones de Wear Them! y los
 * tres juegos. El cielo y el suelo se dibujan muy por fuera del marco: llenan una cabina de cualquier proporción y
 * también la pantalla entera al subirse. Las clases fv-* dan vida a una pieza y solo se mueven en la cabina elegida.
 */
import type { ReactNode } from 'react';
import { INK } from '@/components/game/toy/art';
import type { MapId } from '../realistic/places';
import type { Season } from '../wear/wearData';

const W = '#8a4b1f', W2 = '#b57638', P = '#fff4dc', SUN = '#ffc928', RED = '#c62f3a', BLUE = '#2b55b0', GREEN = '#1f7a3d', SKY = '#7fd0ff', GRASS = '#5fae57', STONE = '#d9b78e';
const thin = { strokeWidth: 1.8 } as const;
const air = (c = '#bfe6ff') => <rect x="-300" y="-400" width="720" height="490" fill={c} stroke="none" />;
const ground = (c: string, y = 62) => <path d={`M-300 ${y}h720v400h-720z`} fill={c} />;
const cloud = (x: number, y: number) => <path d={`M${x} ${y}c-7 0-7-9 0-9 1-8 13-8 15-2 7-3 12 3 9 7 4 1 3 4 0 4z`} fill="#fff" {...thin} />;
const hills = (c: string) => <path d="M-300 62c60-26 210-26 270-8 50-22 100-22 150 4 60-18 220-10 300 4z" fill={c} />;
const balloon = (x: number, y: number, c: string, to: string) => <g key={`${x}${y}`}><path d={`M${x} ${y + 9}${to}`} fill="none" {...thin} /><ellipse cx={x} cy={y} rx="7" ry="8.500" fill={c} /><path d={`M${x - 3} ${y - 3}c1-2 2-3 3-3`} fill="none" stroke="#fff" {...thin} /></g>;
const flower = (x: number, y: number, c: string) => <g key={x}><path d={`M${x} ${y}v7`} stroke={GREEN} {...thin} /><circle cx={x} cy={y} r="3.200" fill={c} {...thin} /></g>;

const PLACES: Record<MapId, ReactNode> = {
  park: (
    <>
      {air()}{cloud(6, 6)}{cloud(74, -4)}{hills('#7cc46b')}{ground(GRASS)}
      <path d="M-300 74h720v16h-720z" fill={STONE} stroke="none" opacity=".9" />
      <path d="M12 42h9l2 26H10z" fill={W} /><path d="M17 4c10-3 17 5 15 12 8 5 5 16-3 18-6 6-18 6-23 0-9-1-11-13-3-18C1 9 8 2 17 4z" fill="#f59ac2" /><path d="M8 20c2-4 5-6 8-6M20 29c4 0 6-2 7-5" stroke="#c2578a" />
      <path d="M100 44h8l2 24H98z" fill={W} /><path d="M104 8c9-3 16 4 14 11 8 5 4 15-3 17-6 6-17 5-22 0-8-2-9-12-2-17-3-7 4-13 13-11z" fill={SUN} /><path d="M96 24c2-4 5-6 8-6" stroke="#c98a00" />
      <ellipse cx="60" cy="78" rx="35" ry="9.500" fill="#fff" /><ellipse cx="60" cy="74" rx="30" ry="7" fill={SKY} />
      <path d="M56 72l2-20h4l2 20z" fill="#fff" /><path d="M42 48h36c0 8-9 11-18 11s-18-3-18-11z" fill="#fff" /><ellipse cx="60" cy="48" rx="18" ry="4" fill={SKY} />
      <path d="M57 47l1-15h4l1 15z" fill="#fff" />
      <g className="fv-spray" fill="none" stroke="#fff" strokeWidth="3.200"><path d="M60 30c-3-14-16-12-17 14" /><path d="M60 30c3-14 16-12 17 14" /><path d="M60 30V14" /></g>
      <g fill="none" stroke={BLUE} strokeWidth="1.500"><path d="M60 28c-4-12-18-10-19 14M60 28c4-12 18-10 19 14" /></g>
    </>
  ),
  fair: (
    <>
      {air()}{cloud(84, 4)}{hills('#7cc46b')}{ground(STONE)}
      <path d="M40 -4L40 8M-300 -2Q-60 26 40 8Q90 28 420 -6" fill="none" {...thin} />
      <path d="M52 10l8 2-6 8zM68 13l8 1-5 8zM84 14l8 0-5 8zM100 13l8-1-4 8z" fill={SUN} {...thin} />
      <path d="M6 70V40h68v30z" fill={P} /><path d="M20 70V40h10v30zM50 70V40h10v30z" fill={RED} {...thin} />
      <path d="M32 70V54c0-6 16-6 16 0v16z" fill="#5a1a22" />
      <path d="M40 10L0 38h80z" fill={P} /><path d="M40 10L14 38h13zM40 10l13 28h13z" fill={RED} {...thin} /><path d="M40 10L0 38h80z" fill="none" />
      <path d="M0 38h80v3c0 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0-1 5-9 5-10 0z" fill={SUN} />
      <g className="fv-flag"><path d="M40 10V-4l13 4-13 5" fill={BLUE} /></g>
      <path d="M84 84h34M90 84l5-16M112 84l-5-16" strokeWidth="4" /><path d="M80 66h42v6H80z" fill={W2} /><path d="M76 74h12v4H76zM114 74h12v4h-12z" fill={W2} />
      <path d="M92 66l-2-13h16l-2 13z" fill="#fff" /><path d="M95 53l1 13M101 53l-1 13" stroke={RED} strokeWidth="2.600" /><path d="M89 53c-3-5 3-8 5-5 1-5 8-5 8 0 4-3 8 2 5 5z" fill={SUN} {...thin} />
      <g className="fv-sway">{balloon(88, 34, RED, 'c2 8 8 10 9 16')}{balloon(102, 26, BLUE, 'c0 10-3 14-4 22')}{balloon(115, 36, SUN, 'c-3 8-11 10-15 14')}</g>
    </>
  ),
  amusement: (
    <>
      {air('#cfe6ff')}{cloud(88, -6)}{hills('#9bd08a')}{ground(GRASS)}<path d="M-300 76h720v14h-720z" fill={STONE} stroke="none" />
      <path d="M50 34L32 76M50 34l18 42" strokeWidth="7" /><path d="M50 34L32 76M50 34l18 42" stroke={P} strokeWidth="2.800" />
      <g className="fv-turn" style={{ transformOrigin: '50px 34px' }}>
        <circle cx="50" cy="34" r="34" fill="none" strokeWidth="6.500" /><circle cx="50" cy="34" r="34" fill="none" stroke={RED} strokeWidth="2.600" />
        {[RED, SUN, GREEN, BLUE, '#e0703a', '#8a4bb5', SKY, P].map((c, i) => { const a = (i / 8) * Math.PI * 2, x = 50 + Math.cos(a) * 34, y = 34 + Math.sin(a) * 34; return <g key={c}><path d={`M50 34L${x.toFixed(1)} ${y.toFixed(1)}`} {...thin} /><circle cx={x.toFixed(1)} cy={y.toFixed(1)} r="6.500" fill={c} strokeWidth="2.200" /></g>; })}
        <circle cx="50" cy="34" r="6" fill={SUN} />
      </g>
      <path d="M84 80V52h34v28z" fill={P} /><path d="M90 78V58M112 78V58" stroke={SUN} strokeWidth="3" /><path d="M96 72c0-8 3-9 5-9l5-5 3 5c4 1 2 7-2 7l-1 6h-6z" fill="#fff" {...thin} />
      <path d="M101 30L80 52h42z" fill={BLUE} /><path d="M101 30l-7 22h14z" fill={P} {...thin} /><path d="M78 51h46v5H78z" fill={RED} /><circle cx="101" cy="28" r="3.500" fill={SUN} />
      <path d="M78 80h46v6H78z" fill={RED} />
    </>
  ),
  hospital: (
    <>
      {air()}{cloud(-2, 2)}{hills('#7cc46b')}{ground('#a9b1bf', 68)}<path d="M-300 62h720v8h-720z" fill={STONE} />
      <path d="M8 64V24h30V8h44v16h30v40z" fill="#fff" /><path d="M8 24h30M82 24h30M38 24h44" {...thin} />
      <path d="M52 10h16v16H52z" fill={RED} {...thin} /><path d="M60 13v10M55 18h10" stroke="#fff" strokeWidth="3.600" />
      {[14, 26, 88, 100].map((x) => <path key={x} d={`M${x} 31h8v9h-8zM${x} 46h8v9h-8z`} fill={SKY} {...thin} />)}
      <path d="M44 32h8v8h-8zM68 32h8v8h-8z" fill={SKY} {...thin} /><path d="M46 64V48h28v16z" fill="#dff3ff" /><path d="M60 48v16" {...thin} /><path d="M40 44h40l3 6H37z" fill={BLUE} />
      <g className="fv-drive"><path d="M22 82V58h38v8h10l9 9v7z" fill="#fff" /><path d="M22 72h55" stroke={RED} strokeWidth="4" /><path d="M63 69h6l5 5H63z" fill={SKY} {...thin} /><path d="M40 60v8M36 64h8" stroke={RED} strokeWidth="3.200" /><path d="M46 58v-5h8v5z" fill={RED} className="fv-blink" /><circle cx="34" cy="83" r="6" fill={INK} /><circle cx="34" cy="83" r="2" fill="#fff" stroke="none" /><circle cx="68" cy="83" r="6" fill={INK} /><circle cx="68" cy="83" r="2" fill="#fff" stroke="none" /></g>
    </>
  ),
  school: (
    <>
      {air()}{cloud(80, 2)}{cloud(-4, -2)}{ground('#c9cdd6', 66)}
      <path d="M4 66V28h76v38z" fill="#d9694a" /><path d="M0 28h84l-6-9H6z" fill="#8e3b2b" />
      <path d="M29 66V16L42 5l13 11v50z" fill="#e8835f" /><circle cx="42" cy="22" r="6.500" fill="#fff" /><path d="M42 22v-4M42 22l3 2" {...thin} />
      <path d="M36 66V46h12v20z" fill={W} /><path d="M42 46v20" {...thin} />
      {[9, 19, 60, 70].map((x) => <path key={x} d={`M${x} 34h7v9h-7zM${x} 49h7v9h-7z`} fill={SKY} {...thin} />)}
      <g className="fv-flag"><path d="M42 5V-14l15 4.500-15 5" fill={SUN} /></g>
      <path d="M99 84V32M89 84l3-46M112 84l-3-46M91 44h18M90 54h20M90 64h20M89 74h22" strokeWidth="2.600" /><path d="M84 38h30v6H84z" fill={BLUE} /><path d="M86 40c-14 6-8 34-26 40l3 6c24-5 18-32 28-40z" fill={SUN} />
      <g className="fv-drive"><path d="M-4 84V62c0-3 2-5 5-5h36c5 0 7 3 9 8l8 4v15z" fill={SUN} /><path d="M2 61h8v8H2zM14 61h8v8h-8zM26 61h8v8h-8zM38 61h3l5 8h-8z" fill="#e8f7ff" {...thin} /><path d="M-4 74h56" {...thin} /><circle cx="10" cy="84" r="5.500" fill={INK} /><circle cx="10" cy="84" r="1.800" fill="#fff" stroke="none" /><circle cx="40" cy="84" r="5.500" fill={INK} /><circle cx="40" cy="84" r="1.800" fill="#fff" stroke="none" /></g>
    </>
  ),
  livingRoom: (
    <>
      {air('#7fb4c9')}{ground('#c98a4b')}
      <path d="M-300 -10Q-60 16 0 0Q60 20 120 0Q180 16 420 -10" fill="none" {...thin} />
      <path d="M4 1l9 3-7 9z" fill={RED} {...thin} /><path d="M20 6l10 2-7 9z" fill={SUN} {...thin} /><path d="M38 9l10 1-6 9z" fill={GREEN} {...thin} /><path d="M56 10l10 0-5 9z" fill={BLUE} {...thin} /><path d="M74 10l10-2-4 10z" fill={P} {...thin} /><path d="M92 7l10-3-3 10z" fill={RED} {...thin} /><path d="M108 3l9-3-2 10z" fill={SUN} {...thin} />
      <ellipse cx="46" cy="82" rx="56" ry="8" fill="#8e2440" />
      <path d="M0 46c0-9 54-9 54 0v26H0z" fill="#1f7f8c" /><path d="M-6 54c0-7 12-7 12 0v24H-6zM48 54c0-7 12-7 12 0v24H48z" fill="#1f7f8c" /><path d="M6 62h42v13H6z" fill="#2c9aa8" /><path d="M27 62v13" {...thin} /><path d="M12 48l12 3-3 11-11-3z" fill={SUN} {...thin} />
      <path d="M70 88V70M112 88V70" strokeWidth="4" /><path d="M64 64h54v8H64z" fill="#fff" /><path d="M64 70h54l-3 7h-6l-3-3-4 3h-8l-3-3-4 3h-8l-3-3-3 3z" fill={RED} {...thin} />
      <path d="M74 64V52h34v12z" fill="#f7b7d0" /><path d="M80 52V41h22v11z" fill="#fff" /><path d="M74 55c4 5 7 0 11 0s7 5 11 0 8 4 12 0" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M85 41v-7M91 41v-8M97 41v-7" stroke={BLUE} strokeWidth="2.600" /><g className="fv-blink" fill={SUN} {...thin}><path d="M85 34c-3-3 0-5 0-7 2 2 3 5 0 7zM91 33c-3-3 0-5 0-7 2 2 3 5 0 7zM97 34c-3-3 0-5 0-7 2 2 3 5 0 7z" /></g>
      <g className="fv-sway">{balloon(12, 26, RED, 'c1 7-4 10-6 18')}{balloon(28, 22, SUN, 'c-2 8-8 12-22 24')}{balloon(43, 28, '#8a4bb5', 'c-3 8-20 12-37 18')}</g>
    </>
  ),
};

const pine = (x: number, y: number, s: number) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-3 0h6v8h-6z" fill={W} /><path d="M0-44L-15-20h7L-20 0h40L8-20h7z" fill="#23753f" /><path d="M0-44l-8 13c5 3 11 3 16 0z" fill="#fff" {...thin} /></g>;
const bits = (c: string, pts: readonly (readonly [number, number])[], d: string) => pts.map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y}${d}`} fill={c} {...thin} />);

const SEASONS: Record<Season | 'all', ReactNode> = {
  winter: (
    <>
      {air('#a9cdee')}<path d="M-300 58c80-20 220-22 300-6 50-16 90-14 130 2 60-14 220-8 300 4v400h-730z" fill="#fff" />{ground('#eef5fc', 70)}
      {pine(16, 62, 1)}{pine(104, 58, 0.85)}
      <circle cx="62" cy="68" r="17" fill="#fff" /><circle cx="62" cy="42" r="12.500" fill="#fff" /><path d="M48 44l-16-9M76 44l15-10M37 38l-1-6M86 38l2-6" stroke={W} strokeWidth="3" fill="none" />
      <path d="M50 51c7 5 17 5 24 0l1 6c-7 4-19 4-26 0z" fill={RED} /><path d="M69 55l6 14-7 2-4-14z" fill={RED} /><path d="M51 33h22v-4H51zM55 29V16h14v13z" fill={INK} /><path d="M55 25h14" stroke={RED} strokeWidth="3" />
      <circle cx="57.500" cy="40" r="1.800" fill={INK} stroke="none" /><circle cx="66.500" cy="40" r="1.800" fill={INK} stroke="none" /><path d="M62 43l11 2-11 2z" fill="#e0703a" {...thin} /><path d="M62 62v.200M62 70v.200" strokeWidth="4" />
      <g className="fv-fall" fill="#fff" {...thin}>{([[8, 8], [34, 18], [88, 12], [110, 26], [48, 2], [22, 36], [96, 40]] as const).map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" />)}</g>
    </>
  ),
  spring: (
    <>
      {air()}{cloud(76, 4)}{hills('#a3dc78')}{ground('#7cc46b')}
      <path d="M30 40h11l3 36H26z" fill={W} /><path d="M35 2c12-4 21 5 19 14 9 6 7 20-4 22-7 8-22 8-28 0-11-1-13-16-4-22C16 7 25-1 35 2z" fill="#f59ac2" />
      <g fill="#fff" stroke="none"><circle cx="26" cy="16" r="3" /><circle cx="42" cy="12" r="3" /><circle cx="36" cy="26" r="3" /><circle cx="48" cy="25" r="3" /><circle cx="20" cy="28" r="3" /></g>
      <path d="M84 56v22c0 5 7 5 7 0" fill="none" strokeWidth="3.200" /><path d="M60 58c2-28 46-28 48 0-5-5-11-5-16 0-5-5-11-5-16 0-5-5-11-5-16 0z" fill={SUN} /><path d="M76 58c0-14 4-21 8-21s8 7 8 21" fill="none" {...thin} /><path d="M84 37v-4" />
      {flower(8, 74, RED)}{flower(56, 78, '#8a4bb5')}{flower(108, 76, RED)}{flower(18, 81, SUN)}{flower(98, 83, '#fff')}
      <g className="fv-flit"><path d="M70 22c-8-9-15 1-6 6-7 3-1 11 6 3 7 8 13 0 6-3 9-5 2-15-6-6z" fill="#8a4bb5" {...thin} /></g>
    </>
  ),
  summer: (
    <>
      {air('#7fd0ff')}<g className="fv-turn" style={{ transformOrigin: '98px 14px' }}><path d="M98-10v9M98 29v9M74 14h9M113 14h9M81-3l6 6M109 25l6 6M115-3l-6 6M87 25l-6 6" stroke={SUN} strokeWidth="4" /></g><circle cx="98" cy="14" r="12" fill={SUN} />
      <path d="M-300 44h720v30h-720z" fill={BLUE} /><path className="fv-wave" d={`M-290 52c8-5 12 5 20 0${'s12 5 20 0'.repeat(34)}`} fill="none" stroke="#fff" strokeWidth="2.800" /><path d="M-300 64c120-6 300 4 720-2v400h-720z" fill="#f3dc9e" />
      <path d="M50 20l10 62" strokeWidth="4.500" /><path d="M50 20l10 62" stroke={P} strokeWidth="1.600" /><path d="M10 40C14 6 74-6 92 26z" fill={P} /><path d="M27 37C26 22 38 12 49 11c-7 6-8 14-6 23zM59 31c-1-8-4-15-10-20 13-3 22 4 27 17z" fill={RED} {...thin} /><path d="M10 40C14 6 74-6 92 26z" fill="none" />
      <path d="M66 80l34-7 6 7-34 7z" fill="#2c9aa8" /><path d="M75 78l6 7M85 76l6 7" stroke="#fff" />
      <g className="fv-hop"><circle cx="24" cy="74" r="9" fill="#fff" /><path d="M24 65c6 5 6 13 0 18-6-5-6-13 0-18z" fill={RED} {...thin} /></g>
    </>
  ),
  autumn: (
    <>
      {air('#fbe0b0')}{cloud(80, 4)}{hills('#d89c58')}{ground('#c98d4b')}
      <path d="M36 42h12l4 34H31z" fill="#5a3b2a" /><path d="M43 0c13-4 23 6 20 16 10 6 8 21-4 24-8 8-24 8-31 0-12-1-14-17-4-24C21 5 32-4 43 0z" fill="#e2672a" /><path d="M31 18c3-6 7-8 12-8M48 32c5 0 9-3 10-7" stroke="#a63c12" />
      <path d="M78 78c-12 0-12-22 0-22 3-3 9-3 12 0 3-3 9-3 12 0 12 0 12 22 0 22-3 3-9 3-12 0-3 3-9 3-12 0z" fill="#f09a2b" /><path d="M84 57c-3 7-3 14 0 21M96 57c3 7 3 14 0 21" fill="none" {...thin} /><path d="M90 55c0-6 3-8 6-8" fill="none" stroke={GREEN} strokeWidth="4" />
      <path d="M8 80c6-7 14-7 20 0zM52 84c6-6 12-6 18 0z" fill="#c9461f" {...thin} />
      <g className="fv-fall">{bits(SUN, [[14, 10], [92, 24]], 'c6-5 11 1 7 7-6 1-9-2-7-7z')}{bits('#c9461f', [[74, 12], [108, 40], [18, 46]], 'c6-5 11 1 7 7-6 1-9-2-7-7z')}</g>
    </>
  ),
  all: (
    <>
      {air()}<path d="M-300-400h360V45h-360z" fill="#a9cdee" /><path d="M60-400h360V45H60z" fill="#f9c9dc" /><path d="M-300 45H60v420h-360z" fill="#fbd08a" /><path d="M60 45h360v420H60z" fill="#9ad9ff" />
      <path d="M60-400V460M-300 45h720" strokeWidth="4" />
      <g stroke="#fff" strokeWidth="7"><path d="M30 6v32M16 14l28 16M44 14L16 30" /></g><g stroke={BLUE} strokeWidth="3"><path d="M30 6v32M16 14l28 16M44 14L16 30" /></g>
      <g className="fv-sway" fill="#e8558f"><circle cx="90" cy="13" r="7" /><circle cx="99" cy="20" r="7" /><circle cx="95.500" cy="31" r="7" /><circle cx="84.500" cy="31" r="7" /><circle cx="81" cy="20" r="7" /><circle cx="90" cy="23" r="5" fill={SUN} /></g>
      <path d="M30 86V60" strokeWidth="3" /><path d="M30 52c4 5 9 0 12 2-1 4-4 6-3 9 4 0 4 4 0 7-3 3-6 4-9 5-3-1-6-2-9-5-4-3-4-7 0-7 1-3-2-5-3-9 3-2 8 3 12-2z" fill="#e2672a" />
      <g className="fv-turn" style={{ transformOrigin: '90px 67px' }}><path d="M90 49v5M90 80v5M72 67h5M103 67h5M77 54l4 4M99 76l4 4M103 54l-4 4M81 76l-4 4" strokeWidth="3.600" stroke="#c98a00" /></g><circle cx="90" cy="67" r="10" fill={SUN} />
    </>
  ),
};

const head = (x: number, y: number, skin: string) => <circle cx={x} cy={y} r="9" fill={skin} />;
const GAMES: Record<'do' | 'look' | 'wear', ReactNode> = {
  do: (
    <>
      {air()}{hills('#7cc46b')}{ground(STONE, 66)}
      {/* quien baila */}
      <g className="fv-dance"><path d="M34 55l-10 23M42 55l11 14 -4 11" fill="none" strokeWidth="9" /><path d="M34 55l-10 23M42 55l11 14 -4 11" fill="none" stroke={BLUE} strokeWidth="4.500" /><path d="M31 37L15 24M45 37l15-15" strokeWidth="8.500" /><path d="M31 37L15 24M45 37l15-15" stroke={RED} strokeWidth="4" /><path d="M29 34h18l-2 24H31z" fill={RED} />{head(38, 23, '#8a5a3a')}<path d="M28 22c-3-14 23-15 21 0-5-1-8-3-10-6-2 3-6 6-11 6z" fill="#2a1a10" /><path d="M35 23v.200M42 23v.200" strokeWidth="3" /><path d="M35.500 27c2 1.800 4 1.800 6 0" fill="none" stroke="#fff" strokeWidth="2.200" /></g>
      <g className="fv-notes" fill={INK} stroke="none"><path d="M61 6v12a4 3.400 0 1 1-2.500-3V3l10-2v13a4 3.400 0 1 1-2.500-3V4z" /></g>
      {/* quien toma la foto */}
      <path d="M86 60v20M96 60v20" strokeWidth="9" /><path d="M86 60v20M96 60v20" stroke="#5b6478" strokeWidth="4.500" /><path d="M80 38h22l1 25H79z" fill={SUN} />{head(91, 27, '#f0c09a')}<path d="M80 27c-3-17 25-17 22 1-3-1-5-4-6-6-5 3-10 4-16 5z" fill="#8a4b1f" />
      <path d="M84 45l-14-8M98 45L82 36" strokeWidth="7.500" /><path d="M84 45l-14-8M98 45L82 36" stroke="#f0c09a" strokeWidth="3" /><path d="M62 28h20v14H62z" fill={INK} /><circle cx="70" cy="35" r="4.500" fill={SKY} stroke="#fff" /><path d="M66 28v-4h7v4" fill={INK} /><g className="fv-blink"><path d="M57 30l-7-4M56 36h-8M58 42l-6 5" stroke="#fff" strokeWidth="3.600" /></g>
    </>
  ),
  look: (
    <>
      {air('#ffe9bf')}<path d="M-300 78h720v300h-720z" fill={STONE} />
      <path d="M22 100V86c0-12 14-17 34-17s34 5 34 17v14z" fill={GREEN} /><path d="M46 64h20v10c0 6-20 6-20 0z" fill="#d79b6e" />
      <path d="M33 40c0 32 5 34 23 34s23-2 23-34z" fill="#e8b088" /><path d="M33 47c3 5 4 7 9 8 4-5 24-5 28 0 5-1 6-3 9-8 1 24-5 30-23 30s-24-6-23-30z" fill="#6b3f22" /><path d="M49 63c4 4 10 4 14 0" fill="none" stroke="#fff" strokeWidth="3.200" />
      <path d="M54 50h4" strokeWidth="2" /><path d="M31 36c-4-32 54-32 50 0z" fill={RED} /><path d="M28 34h50c13 0 21 2 21 7H33c-5 0-8-3-5-7z" fill={RED} /><circle cx="56" cy="11" r="3" fill={SUN} />
      <circle cx="46" cy="47" r="7.500" fill="#e8f7ff" /><circle cx="66" cy="47" r="7.500" fill="#e8f7ff" /><path d="M53 47h6" /><circle cx="47" cy="47.500" r="2.300" fill={INK} stroke="none" /><circle cx="67" cy="47.500" r="2.300" fill={INK} stroke="none" />
      <g className="fv-seek"><path d="M108 76l12 14" strokeWidth="10" /><path d="M108 76l12 14" stroke={SUN} strokeWidth="4.500" /><circle cx="99" cy="64" r="14" fill="#e8f7ff" strokeWidth="8.500" /><circle cx="99" cy="64" r="14" fill="none" stroke={SUN} strokeWidth="3.800" /><path d="M93 64l4 4 8-9" fill="none" stroke={GREEN} strokeWidth="4" /></g>
      <path d="M-6 12h26l7 7-7 7H-6z" fill="#fff" /><path d="M0 19h15" stroke={RED} strokeWidth="3.600" /><path d="M-6 50h21l7 7-7 7H-6z" fill="#fff" /><path d="M0 57h11" stroke="#6b3f22" strokeWidth="3.600" /><path d="M126 14h-18l-6 6.500 6 6.500h18z" fill="#fff" /><path d="M110 20.500h12" stroke={BLUE} strokeWidth="3.600" />
    </>
  ),
  wear: (
    <>
      {air('#cfe0ff')}{ground('#c98a4b', 78)}
      <path d="M10 86V12M110 86V12" strokeWidth="6.500" /><path d="M10 86V12M110 86V12" stroke={W2} strokeWidth="2" /><path d="M2 14h116" strokeWidth="7" /><path d="M2 14h116" stroke={W2} strokeWidth="2.400" />
      <g className="fv-sway" style={{ transformOrigin: '33px 14px' }}><path d="M33 14v6M20 27l13-7 13 7" fill="none" /><path d="M21 26c5 4 19 4 24 0l13 9-6 13-5-3v27H19V45l-5 3-6-13z" fill={RED} /><path d="M33 29v43" {...thin} /><path d="M37 38v.200M37 48v.200M37 58v.200" strokeWidth="4" /><path d="M23 56h6M23 56v7h6v-7" fill="none" {...thin} /></g>
      <path d="M74 14v6M63 27l11-7 11 7" fill="none" /><path d="M62 28h24l3 44H76l-2-28-2 28H59z" fill={BLUE} /><path d="M62 34h24" {...thin} />
      <path d="M100 14v7" /><path d="M90 40c0-22 20-22 20 0z" fill={SUN} /><circle cx="100" cy="21" r="4" fill="#fff" /><path d="M87 38h26v7H87z" fill="#fff" /><path d="M94 45h12v30H94z" fill={GREEN} /><path d="M94 53h12M94 61h12M94 69h12" stroke="#fff" strokeWidth="2.800" /><path d="M94 45h12v30H94z" fill="none" /><path d="M95 75v4M100 75v4M105 75v4" {...thin} />
      <path d="M22 88v-9h9l8 5v4zM44 88v-9h9l8 5v4z" fill={W} />
    </>
  ),
};

/** `fill`: recorta para llenar el marco (cabinas). `wide`: a pantalla completa, el lugar entero en medio de su cielo y su suelo. */
export function FairArt({ id, className, fill, wide }: { id: MapId | Season | 'all' | 'do' | 'look' | 'wear'; className?: string; fill?: boolean; wide?: boolean }) {
  const all = { ...PLACES, ...SEASONS, ...GAMES } as Record<string, ReactNode>;
  return (
    <svg viewBox={wide ? '-20 -45 160 165' : '0 0 120 90'} preserveAspectRatio={wide ? 'xMidYMid meet' : fill ? 'xMidYMid slice' : 'xMidYMax meet'} className={className} aria-hidden fill="none" stroke={INK} strokeWidth="2.500" strokeLinejoin="round" strokeLinecap="round">
      {all[id]}
    </svg>
  );
}
