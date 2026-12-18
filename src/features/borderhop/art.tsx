/* Border Hop in the rubber-hose style of the events menu: "Hoppy", an original globe mascot drawn to match the
   game's cover art (public/covers/border-hop.webp): straw boater with a red band, pie-cut eyes, open smile, hose
   limbs with white gloves, a red travel suitcase with stickers and big red shoes in mid-stride. Drawn with the shared
   kit (wobbly outlines that "boil" at 12 fps); pure SVG, no images. */
import { useId, type CSSProperties } from 'react';
import { BLUE, Boil, blob, GLOVE, Glove, HatchDef, INK, RED, RED_D, rng, TEAL, wob, YEL } from '@/features/events/art/hose';

const LAND = '#8DB84A', LAND_D = '#5E8A2E', OUTLINE_SEA = '#2F5F8E';
const STRAW = '#E6B54C', STRAW_D = '#B9862B', STRAW_L = '#F4D47E';
const SHOE = '#D2452F', SHOE_D = '#93301F', SOLE = '#F1E3C0', TONGUE = '#E86A63', LEATHER = '#5A2C1A';

/** Smooth closed wobbly shape through points (Catmull-Rom -> Bezier). */
function closed(pts: [number, number][], seed: number, j = 1.2): string {
  const r = rng(seed + 17), n = pts.length;
  const P = pts.map(([x, y]) => [x + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j] as const);
  let d = `M${P[0]![0].toFixed(1)},${P[0]![1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n]!, p1 = P[i]!, p2 = P[(i + 1) % n]!, p3 = P[(i + 2) % n]!;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}

// the globe: centre and radius, and continents in globe units (-1..1) so they read like the cover (Americas left of the face, Africa on the right edge)
const GX = 162, GY = 188, GR = 86;
const g = (pts: [number, number][]): [number, number][] => pts.map(([u, v]) => [GX + u * GR, GY + v * GR]);
const NORTH_AMERICA = g([[-1.05, -0.5], [-0.82, -0.72], [-0.58, -0.7], [-0.46, -0.52], [-0.28, -0.5], [-0.14, -0.4], [-0.22, -0.24], [-0.34, -0.16], [-0.36, -0.02], [-0.26, 0.06], [-0.4, 0.1], [-0.56, -0.04], [-0.74, -0.08], [-0.92, -0.26]]);
const GREENLAND = g([[-0.36, -0.86], [-0.16, -0.9], [-0.06, -0.76], [-0.2, -0.64], [-0.34, -0.7]]);
const SOUTH_AMERICA = g([[-0.36, 0.12], [-0.16, 0.16], [0.02, 0.3], [0.0, 0.46], [-0.12, 0.62], [-0.2, 0.84], [-0.3, 0.92], [-0.32, 0.7], [-0.4, 0.44], [-0.44, 0.24]]);
const AFRICA = g([[0.78, -0.42], [0.98, -0.5], [1.12, -0.2], [1.06, 0.24], [0.9, 0.52], [0.8, 0.3], [0.7, 0.06], [0.76, -0.16]]);

/** Open, waving glove with four spread fingers and a thumb; wrist at (x,y), fingers point "up" in its own frame. */
function OpenGlove({ x, y, rot = 0, s }: { x: number; y: number; rot?: number; s: number }) {
  const r = rng(s + 50);
  const j = () => (r() - 0.5) * 1.4;
  const fingers: [number, number, number, number][] = [[-11, -14, -26 + j(), -24 + j()], [-7, -26, -15 + j(), -46 + j()], [0, -28, 0 + j(), -51 + j()], [7, -26, 14 + j(), -47 + j()], [11, -20, 24 + j(), -36 + j()]];
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`} strokeLinecap="round" strokeLinejoin="round">
      {fingers.map(([a, b, c, d], i) => <path key={`o${i}`} d={`M${a},${b} L${c},${d}`} stroke={INK} strokeWidth="17" />)}
      <path d={blob(0, -19, 18, 16, s + 51, 0.8)} fill={GLOVE} stroke={INK} strokeWidth="4" />
      {fingers.map(([a, b, c, d], i) => <path key={`f${i}`} d={`M${a * 0.6},${b * 0.7} L${c},${d}`} stroke={GLOVE} strokeWidth="9" />)}
      <path d="M-4,-20 L-4,-10 M4,-20 L4,-10" stroke={INK} strokeWidth="2" opacity=".6" fill="none" />
      <path d={`M-13,${-4 + j()} L13,-4 L14,7 L-14,7Z`} fill={GLOVE} stroke={INK} strokeWidth="4" />
    </g>
  );
}

/** Gloved fist around the suitcase handle; wrist at (x,y), the fist hangs below. */
function Fist({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y})`} strokeLinecap="round" strokeLinejoin="round">
      <path d={blob(0, 15, 18, 15, s + 55, 1)} fill={GLOVE} stroke={INK} strokeWidth="4" />
      <path d="M-6,18 L-6,26 M2,18 L2,27 M10,17 L10,24" fill="none" stroke={INK} strokeWidth="2.4" opacity=".7" />
      <path d="M-12,-5 L12,-5 L13,4 L-13,4Z" fill={GLOVE} stroke={INK} strokeWidth="4" />
    </g>
  );
}

/** Tall pie-cut eye like the cover: white oval, big ink pupil with a white wedge. */
function PieEye({ cx, cy, rx, ry, px, py, s }: { cx: number; cy: number; rx: number; ry: number; px: number; py: number; s: number }) {
  const pcx = cx + px, pcy = cy + py, prx = rx * 0.58, pry = ry * 0.62;
  const at = (deg: number) => { const a = deg * Math.PI / 180; return `${(pcx + prx * Math.cos(a)).toFixed(1)},${(pcy + pry * Math.sin(a)).toFixed(1)}`; };
  return (
    <g className="ev-eye">
      <path d={blob(cx, cy, rx, ry, s + cx, 1)} fill={GLOVE} stroke={INK} strokeWidth="4.5" />
      <path d={blob(pcx, pcy, prx, pry, s + cx + 3, 0.6, 8)} fill={INK} />
      <path d={`M${pcx},${pcy} L${at(-80)} A${prx},${pry} 0 0 1 ${at(-45)} Z`} fill={GLOVE} />
    </g>
  );
}

/** The travel suitcase from the cover: red, leather corners and straps, a plane sticker and two postcard stickers. Handle top at (0,0). */
function Suitcase({ s, uid }: { s: number; uid: string }) {
  const body = closed([[-34, 13], [-28, 12], [0, 12], [28, 11], [34, 12], [35, 18], [35, 37], [36, 56], [35, 62], [29, 63], [0, 63], [-28, 63], [-33, 62], [-34, 56], [-34, 37], [-35, 19]], s + 70, 0.5);
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M-12,15 C-13,0 12,0 12,15" fill="none" stroke={INK} strokeWidth="10" />
      <path d="M-12,15 C-13,0 12,0 12,15" fill="none" stroke={LEATHER} strokeWidth="3.5" />
      <clipPath id={`sc${uid}${s}`}><path d={body} /></clipPath>
      <path d={body} fill={RED} />
      <g clipPath={`url(#sc${uid}${s})`}>
        <rect x="20" y="8" width="20" height="60" fill={RED_D} opacity=".55" />
        <rect x="-36" y="54" width="76" height="12" fill={RED_D} opacity=".4" />
        <rect x="-25" y="8" width="6" height="60" fill={RED_D} /><rect x="17" y="8" width="6" height="60" fill={RED_D} />
        {[[-34, 12], [35, 11], [36, 63], [-33, 63]].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="8" fill={LEATHER} stroke={INK} strokeWidth="2.5" />)}
      </g>
      <path d={body} fill="none" stroke={INK} strokeWidth="5" />
      {/* plane sticker */}
      <g transform="translate(-8 27) rotate(-22) scale(1.25)" fill="#2F6DB5">
        <path d="M-10,-1.6 L6,-1.6 Q10.5,0 6,1.6 L-10,1.6 Z M-2,-1.6 L-6.5,-9 L-3.5,-9 L3.5,-1.6 Z M-2,1.6 L-6.5,9 L-3.5,9 L3.5,1.6 Z M-8.5,-1.6 L-11,-5.5 L-9,-5.5 L-5.5,-1.6 Z" />
      </g>
      {/* postcard stickers: mountains under a blue sky, a hill under the sun */}
      <g transform="translate(0 38) rotate(4)">
        <rect x="0" y="0" width="22" height="17" rx="2" fill={SOLE} stroke={INK} strokeWidth="2" />
        <rect x="3" y="3" width="16" height="11" fill="#8EC5EA" />
        <path d="M3,14 L9,6 L13,10 L16,7 L19,14Z" fill="#4C7F8F" /><path d="M7.5,8 L9,6 L10.6,8Z" fill="#fff" />
      </g>
      <g transform="translate(-28 42) rotate(-6)">
        <rect x="0" y="0" width="17" height="14" rx="2" fill={SOLE} stroke={INK} strokeWidth="2" />
        <rect x="2.5" y="2.5" width="12" height="9" fill="#F3D27A" />
        <path d="M2.5,11.5 Q8.5,4 14.5,11.5Z" fill={LAND_D} /><circle cx="11.5" cy="5" r="1.8" fill={RED} />
      </g>
      <ellipse cx="-22" cy="18" rx="7" ry="2.6" fill="#fff" opacity=".35" />
    </g>
  );
}

/** Big round red shoe with a cream sole and a white sock cuff; ankle at (0,0), toe toward `dir` (-1 left, 1 right). */
function Shoe({ s, lifted = false }: { s: number; lifted?: boolean }) {
  if (lifted) {
    // the back foot, kicked up: we see the sole with its tread
    return (
      <g strokeLinecap="round" strokeLinejoin="round">
        <path d={blob(20, 6, 31, 19, s + 90, 1.2)} fill={SHOE} stroke={INK} strokeWidth="5" />
        <path d={blob(25, 15, 27, 13, s + 91, 1)} fill={SOLE} stroke={INK} strokeWidth="4.5" />
        <path d="M10,12 L14,20 M20,10 L24,21 M30,9 L34,20 M40,11 L42,17" stroke={STRAW_D} strokeWidth="2" opacity=".75" />
        <path d={blob(0, 0, 11, 6, s + 92, 0.6)} fill={GLOVE} stroke={INK} strokeWidth="3.5" />
      </g>
    );
  }
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={blob(-22, 24, 37, 13, s + 93, 1)} fill={SOLE} stroke={INK} strokeWidth="5" />
      <path d={blob(-21, 13, 34, 20, s + 94, 1.2)} fill={SHOE} stroke={INK} strokeWidth="5" />
      <path d="M-4,22 C-16,28 -36,28 -50,20" fill="none" stroke={SHOE_D} strokeWidth="4" opacity=".6" />
      <ellipse cx="-38" cy="7" rx="9" ry="4.5" fill="#fff" opacity=".45" transform="rotate(-18 -38 7)" />
      <path d={blob(0, 0, 11, 6, s + 95, 0.6)} fill={GLOVE} stroke={INK} strokeWidth="3.5" />
    </g>
  );
}

export function Hoppy({ className, style, wave = true }: { className?: string; style?: CSSProperties; wave?: boolean }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 300 380" className={className} style={style} role="img" aria-label="Hoppy, the globe mascot, waving">
      <defs>
        <HatchDef id={`gh${uid}`} />
        <radialGradient id={`gs${uid}`} cx="34%" cy="28%" r="78%">
          <stop offset="0" stopColor="#86C2EC" /><stop offset=".55" stopColor="#5B9DD0" /><stop offset="1" stopColor="#3C6E9E" />
        </radialGradient>
        <radialGradient id={`gd${uid}`} cx="32%" cy="26%" r="82%">
          <stop offset=".58" stopColor="#14284A" stopOpacity="0" /><stop offset="1" stopColor="#14284A" stopOpacity=".42" />
        </radialGradient>
      </defs>
      <ellipse cx="160" cy="364" rx="104" ry="10" fill={INK} opacity=".18" />
      <g className="ev-bob">
        <Boil>{(s) => {
          const body = blob(GX, GY, GR, GR, s + 30, 1.6);
          return (
            <g strokeLinecap="round" strokeLinejoin="round">
              {/* back leg, kicked up behind */}
              <path d={wob([[190, 262], [210, 286], [224, 300]], s + 3)} fill="none" stroke={INK} strokeWidth="13" />
              <g transform="translate(226 302) rotate(-26) scale(1.1)"><Shoe s={s} lifted /></g>
              {/* suitcase arm and suitcase */}
              <path d={wob([[86, 214], [60, 210], [42, 224]], s + 6)} fill="none" stroke={INK} strokeWidth="13" />
              <g transform="translate(38 248) rotate(-7) scale(1.18)"><Suitcase s={s} uid={uid} /></g>
              <g transform="translate(40 228) scale(1.2)"><Fist x={0} y={0} s={s} /></g>
              {/* front leg, stepping forward */}
              <path d={wob([[142, 262], [132, 292], [120, 314]], s)} fill="none" stroke={INK} strokeWidth="13" />
              <g transform="translate(120 318) scale(1.12)"><Shoe s={s} /></g>
              {/* body: a little planet */}
              <path d={blob(GX + 7, GY + 7, GR, GR, s + 30, 1.6)} fill={OUTLINE_SEA} />
              <path d={body} fill={`url(#gs${uid})`} />
              <clipPath id={`gc${uid}${s}`}><path d={body} /></clipPath>
              <g clipPath={`url(#gc${uid}${s})`}>
                {[NORTH_AMERICA, GREENLAND, SOUTH_AMERICA, AFRICA].map((c, i) => <path key={i} d={closed(c, s + 60 + i, 1.4)} fill={LAND} stroke={LAND_D} strokeWidth="2.5" />)}
                <path d={closed(g([[-0.9, -0.3], [-0.7, -0.5], [-0.5, -0.44], [-0.6, -0.26]]), s + 65, 1)} fill="#A5CC63" opacity=".7" />
                <circle cx={GX} cy={GY} r={GR + 4} fill={`url(#gd${uid})`} />
                <circle cx={GX + 46} cy={GY + 58} r="74" fill={`url(#gh${uid})`} opacity=".55" />
                <ellipse cx="128" cy="130" rx="80" ry="17" fill="#14284A" opacity=".22" transform="rotate(-14 128 130)" />
              </g>
              <path d={body} fill="none" stroke={INK} strokeWidth="5.5" />
              <path d={blob(GX, GY, GR, GR, s + 36, 2.2)} fill="none" stroke={INK} strokeWidth="1.8" opacity=".55" transform="translate(1.5 1.5)" />
              <ellipse cx="114" cy="150" rx="15" ry="7" fill={GLOVE} opacity=".7" transform="rotate(-48 114 150)" />
              {/* face: arched brows, tall pie-cut eyes, a wide open smile with a tongue */}
              <path d={wob([[148, 126], [160, 119], [173, 123]], s + 12, 0.6)} fill="none" stroke={INK} strokeWidth="4" />
              <path d={wob([[192, 117], [205, 112], [217, 118]], s + 13, 0.6)} fill="none" stroke={INK} strokeWidth="4" />
              <PieEye cx={161} cy={158} rx={18} ry={28} px={5} py={4} s={s} />
              <PieEye cx={204} cy={152} rx={17} ry={27} px={-1} py={5} s={s + 4} />
              <clipPath id={`mc${uid}${s}`}><path d={`M166,205 C182,202 200,199 218,195 C219,222 205,242 191,242 C176,242 165,226 166,205 Z`} /></clipPath>
              <path d={`M166,205 C182,202 200,199 218,195 C219,222 205,242 191,242 C176,242 165,226 166,205 Z`} fill={INK} />
              <g clipPath={`url(#mc${uid}${s})`}><path d={blob(194, 240, 15, 11, s + 96, 0.8)} fill={TONGUE} /><path d="M194,232 L195,240" stroke="#B8423C" strokeWidth="2" /></g>
              <path d={wob([[166, 205], [182, 202], [200, 199], [218, 195]], s + 9, 0.5)} fill="none" stroke={INK} strokeWidth="4.5" />
              <path d={wob([[160, 200], [164, 206], [162, 212]], s + 14, 0.4)} fill="none" stroke={INK} strokeWidth="3" />
              <path d={wob([[223, 189], [220, 195], [224, 201]], s + 15, 0.4)} fill="none" stroke={INK} strokeWidth="3" />
              {/* straw boater, tilted, with a red band and a woven brim */}
              <g transform="translate(128 108) rotate(-14)">
                <path d={blob(0, 8, 90, 24, s + 80, 1.3)} fill={STRAW} stroke={INK} strokeWidth="5" />
                <ellipse cx="0" cy="9" rx="78" ry="19" fill="none" stroke={STRAW_D} strokeWidth="1.6" strokeDasharray="6 4" opacity=".8" />
                <ellipse cx="0" cy="9" rx="64" ry="15" fill="none" stroke={STRAW_D} strokeWidth="1.6" strokeDasharray="5 4" opacity=".8" />
                <ellipse cx="0" cy="5" rx="46" ry="10" fill={STRAW_D} opacity=".45" />
                <path d="M-46,6 C-48,-10 -46,-26 -40,-32 C-16,-40 16,-40 40,-32 C46,-26 48,-10 46,6 C20,13 -20,13 -46,6 Z" fill={STRAW} stroke={INK} strokeWidth="5" />
                {[-34, -22, -10, 2, 14, 26, 37].map((x, i) => <path key={i} d={`M${x * 0.9},-32 Q${x + 2},-24 ${x},-15`} fill="none" stroke={STRAW_D} strokeWidth="1.6" opacity=".75" />)}
                <path d={blob(0, -33, 40, 8, s + 81, 0.8)} fill={STRAW_L} stroke={INK} strokeWidth="4" />
                <path d="M-47,-1 C-20,7 20,7 47,-1 L46,-16 C20,-8 -20,-8 -46,-16 Z" fill={RED} stroke={INK} strokeWidth="3.5" />
                <path d="M-45,-7 C-20,0 20,0 45,-7" fill="none" stroke={RED_D} strokeWidth="2" opacity=".7" />
                <ellipse cx="-28" cy="-26" rx="6" ry="2.6" fill="#fff" opacity=".45" transform="rotate(-20 -30 -34)" />
              </g>
              {/* waving arm */}
              <g className={wave ? 'ev-wave' : ''} style={{ transformOrigin: '242px 184px', transformBox: 'view-box' } as CSSProperties}>
                <path d={wob([[242, 184], [266, 166], [270, 136]], s + 8)} fill="none" stroke={INK} strokeWidth="13" />
                <OpenGlove x={270} y={134} rot={10} s={s + 1} />
              </g>
            </g>
          );
        }}</Boil>
      </g>
    </svg>
  );
}

/** Wheel pointer: a glove pointing down. */
export function Pointer({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 70" className={className} aria-hidden>
      <Boil>{(s) => (
        <g strokeLinecap="round" strokeLinejoin="round">
          <path d={wob([[30, 0], [30, 18]], s, 0.6)} stroke={INK} strokeWidth="12" fill="none" />
          <Glove x={30} y={22} rot={180} s={s} />
        </g>
      )}</Boil>
    </svg>
  );
}

export const WHEEL_COLS = [RED, YEL, BLUE, TEAL, '#D98B5F', '#9B7BB8'];
