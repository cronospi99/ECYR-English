/* "Rubber hose" 1930s drawing kit (original characters): wobbling outlines drawn 3 times with different
   noise and cycled at 12 fps ("boil"), hatching, pie-cut eyes. Pure SVG/CSS/Canvas. */
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { usePrefersReduced } from '../ui';
import '../events.css';

export const INK = '#14100C', RED = '#C4412F', RED_D = '#8E2A1E', YEL = '#E8B93C', YEL_D = '#B58A1E', BLUE = '#5B7C99', TEAL = '#6E9C8F', GLOVE = '#FBF6E6';

export function rng(seed: number) { let s = (seed * 9301 + 49297) % 233280; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

/** Smooth closed wobbly ellipse as a path (Catmull-Rom -> Bezier). */
export function blob(cx: number, cy: number, rx: number, ry: number, seed: number, j = 2, n = 10): string {
  const r = rng(seed + 11);
  const P = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [cx + rx * Math.cos(a) + (r() - 0.5) * 2 * j, cy + ry * Math.sin(a) + (r() - 0.5) * 2 * j] as const; });
  let d = `M${P[0]![0].toFixed(1)},${P[0]![1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n]!, p1 = P[i]!, p2 = P[(i + 1) % n]!, p3 = P[(i + 2) % n]!;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + 'Z';
}
/** Wobbly open curve through points. */
export function wob(pts: [number, number][], seed: number, j = 1.5): string {
  const r = rng(seed + 5);
  const P = pts.map(([x, y]) => [x + (r() - 0.5) * 2 * j, y + (r() - 0.5) * 2 * j] as const);
  let d = `M${P[0]![0].toFixed(1)},${P[0]![1].toFixed(1)}`;
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)]!, p1 = P[i]!, p2 = P[i + 1]!, p3 = P[Math.min(P.length - 1, i + 2)]!;
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** 3 stacked variants (seed 0,1,2) cycled by CSS at 12 fps. With reduced motion only variant A shows. */
export function Boil({ children, className }: { children: (seed: number) => ReactNode; className?: string }) {
  return (
    <>
      {[0, 1, 2].map((i) => <g key={i} className={`ev-boil ${className ?? ''}`} style={{ '--bi': i } as CSSProperties}>{children(i)}</g>)}
    </>
  );
}

/** Hatching pattern (45 degrees, ink 1.5px, 35%). Reference with url(#id). */
export function HatchDef({ id }: { id: string }) {
  return <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke={INK} strokeWidth="1.5" opacity=".35" /></pattern>;
}

/** Bingo ball: wobbly outline, hatching on the lower right, glove disc with the number. */
export function Ball({ size = 100, color = RED, num = 'B7', seed = 0, className, style }: { size?: number; color?: string; num?: string; seed?: number; className?: string; style?: CSSProperties }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} style={style} aria-hidden>
      <defs><HatchDef id={`h${uid}`} /></defs>
      <Boil>{(s) => {
        const d = blob(50, 50, 44, 44, seed * 3 + s, 1.8);
        return (
          <>
            <clipPath id={`c${uid}${s}`}><path d={d} /></clipPath>
            <path d={d} transform="translate(4 5)" fill="#E4D1A0" />
            <path d={d} fill={color} />
            <g clipPath={`url(#c${uid}${s})`}><circle cx="78" cy="80" r="46" fill={`url(#h${uid})`} /><circle cx="86" cy="88" r="40" fill={INK} opacity=".12" /></g>
            <path d={d} fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
            <path d={blob(50, 50, 44, 44, seed * 3 + s + 7, 2.2)} fill="none" stroke={INK} strokeWidth="2" opacity=".6" transform="translate(1.5 1.5)" />
            <path d={blob(50, 50, 20, 18, s + seed, 1)} fill={GLOVE} stroke={INK} strokeWidth="3.5" />
            <text x="50" y="58" textAnchor="middle" fontFamily="Chango, 'Lilita One', Impact, sans-serif" fontSize={num.length > 2 ? 17 : 21} fill={INK}>{num}</text>
            <ellipse cx="30" cy="27" rx="8" ry="4.5" fill={GLOVE} opacity=".85" transform="rotate(-35 30 27)" />
          </>
        );
      }}</Boil>
    </svg>
  );
}

/** A 4-finger rubber-hose glove whose wrist is anchored at (x,y) (the arm's end point); fingers point "up" in its own frame (rotate with `rot`). */
export function Glove({ x, y, rot = 0, s }: { x: number; y: number; rot?: number; s: number }) {
  const r = rng(s + 40);
  const j = () => (r() - 0.5) * 1.6;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) translate(0 -20)`} fill={GLOVE} stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <path d={`M-13,${6 + j()} C-14,-6 -12,-14 -9,-17 C-7,-24 -3,-24 -2,-17 C0,-27 5,-27 5,-17 C8,-24 12,-22 11,-14 C16,-18 20,-12 14,-4 C13,4 10,12 ${6 + j()},16 L-6,16 C-10,12 -13,10 -13,6Z`} />
      <path d="M-4,-12 L-4,-4 M4,-12 L4,-4" strokeWidth="2" fill="none" opacity=".7" />
      <path d="M-9,18 L9,18 L9,24 L-9,24Z" />
    </g>
  );
}

/** Pie-cut eye: glove-white eye, ink pupil of 40% with a 30 degree wedge cut out. */
export function Eye({ cx, cy, rx, ry, look = 0, s }: { cx: number; cy: number; rx: number; ry: number; look?: number; s: number }) {
  const pr = rx * 0.7, px = cx + look, py = cy + 4;
  const a1 = (-30 - 15) * Math.PI / 180, a2 = (-30 + 15) * Math.PI / 180;
  const wedge = `M${px},${py} L${px + pr * Math.cos(a1)},${py + pr * Math.sin(a1)} A${pr},${pr} 0 1 0 ${px + pr * Math.cos(a2)},${py + pr * Math.sin(a2)} Z`;
  return (
    <g className="ev-eye">
      <path d={blob(cx, cy, rx, ry, s + cx, 1.2)} fill={GLOVE} stroke={INK} strokeWidth="4.5" />
      <path d={wedge} fill={INK} />
    </g>
  );
}

/** "Bola Bo": the original mascot. A red bingo ball with rubber-hose limbs and 4-finger gloves. */
export function Mascot({ className, style, hello = true }: { className?: string; style?: CSSProperties; hello?: boolean }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 300 380" className={className} style={style} role="img" aria-label="Bola Bo, the bingo ball mascot, waving">
      <defs><HatchDef id={`mh${uid}`} /></defs>
      <ellipse cx="150" cy="366" rx="86" ry="10" fill={INK} opacity=".18" />
      <g className="ev-bob">
        <Boil>{(s) => (
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* legs: rubber hose, glove socks, ink shoes */}
            <path d={wob([[125, 286], [112, 322], [118, 346]], s)} fill="none" stroke={INK} strokeWidth="15" />
            <path d={wob([[175, 286], [190, 322], [184, 346]], s + 3)} fill="none" stroke={INK} strokeWidth="15" />
            <rect x="108" y="322" width="22" height="12" rx="5" fill={GLOVE} stroke={INK} strokeWidth="4" transform="rotate(-8 119 328)" />
            <rect x="172" y="322" width="22" height="12" rx="5" fill={GLOVE} stroke={INK} strokeWidth="4" transform="rotate(8 183 328)" />
            <path d={blob(108, 354, 24, 11, s + 20, 1)} fill={INK} /><path d={blob(196, 354, 24, 11, s + 25, 1)} fill={INK} />
            {/* left arm (hangs) */}
            <path d={wob([[62, 215], [34, 244], [28, 272]], s + 6)} fill="none" stroke={INK} strokeWidth="15" />
            <path d={wob([[62, 215], [34, 244], [28, 272]], s + 6)} fill="none" stroke={RED} strokeWidth="6" />
            <Glove x={28} y={272} rot={192} s={s} />
            {/* body */}
            <path d={blob(158, 208, 96, 96, s + 30, 2.2)} fill={RED_D} />
            <path d={blob(150, 200, 96, 96, s + 30, 2.2)} fill={RED} />
            <clipPath id={`mc${uid}${s}`}><path d={blob(150, 200, 96, 96, s + 30, 2.2)} /></clipPath>
            <g clipPath={`url(#mc${uid}${s})`}><circle cx="205" cy="255" r="95" fill={`url(#mh${uid})`} /></g>
            <path d={blob(150, 200, 96, 96, s + 30, 2.2)} fill="none" stroke={INK} strokeWidth="6" />
            <path d={blob(150, 200, 96, 96, s + 36, 2.6)} fill="none" stroke={INK} strokeWidth="2" opacity=".6" transform="translate(1.5 1.5)" />
            <ellipse cx="96" cy="140" rx="14" ry="7" fill={GLOVE} opacity=".8" transform="rotate(-40 96 140)" />
            {/* number disc */}
            <path d={blob(150, 246, 38, 30, s + 50, 1.2)} fill={GLOVE} stroke={INK} strokeWidth="4.5" />
            <text x="150" y="258" textAnchor="middle" fontFamily="Chango, 'Lilita One', Impact, sans-serif" fontSize="34" fill={RED_D} stroke={INK} strokeWidth="1">B-7</text>
            {/* face */}
            <Eye cx={118} cy={160} rx={21} ry={27} look={3} s={s} /><Eye cx={182} cy={160} rx={21} ry={27} look={-1} s={s + 4} />
            <path d={wob([[128, 204], [150, 216], [172, 204]], s + 9, 0.8)} fill="none" stroke={INK} strokeWidth="5" />
            <path d={wob([[96, 128], [112, 118], [128, 124]], s + 12, 0.8)} fill="none" stroke={INK} strokeWidth="5" />
            <path d={wob([[172, 124], [188, 118], [204, 128]], s + 13, 0.8)} fill="none" stroke={INK} strokeWidth="5" />
            {/* right arm (waves) */}
            <g className={hello ? 'ev-wave' : ''} style={{ transformOrigin: '236px 208px', transformBox: 'view-box' } as CSSProperties}>
              <path d={wob([[236, 208], [270, 186], [272, 140]], s + 8)} fill="none" stroke={INK} strokeWidth="15" />
              <path d={wob([[236, 208], [270, 186], [272, 140]], s + 8)} fill="none" stroke={RED} strokeWidth="6" />
              <Glove x={272} y={140} rot={6} s={s + 1} />
            </g>
          </g>
        )}</Boil>
      </g>
    </svg>
  );
}

/** Bingo cage: rotating wire drum with tumbling balls (canvas physics) and a hand crank. */
const BALL_COLS = [RED, YEL, BLUE, TEAL];
export function Drum({ size = 340, className, labels }: { size?: number; className?: string; labels?: string[] }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReduced();
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const g = c.getContext('2d')!;
    const S = 360, R = 118, CX = 180, CY = 176, BR = 21;
    c.width = c.height = S;
    const sprites = BALL_COLS.map((col) => {
      const o = document.createElement('canvas'); o.width = o.height = BR * 2 + 8; const x = o.getContext('2d')!;
      x.translate(BR + 4, BR + 4); x.fillStyle = col; x.strokeStyle = INK; x.lineWidth = 3.2;
      x.beginPath(); x.arc(0, 0, BR, 0, Math.PI * 2); x.fill();
      x.save(); x.clip(); x.fillStyle = 'rgba(20,16,12,.2)'; x.beginPath(); x.arc(9, 10, BR, 0, Math.PI * 2); x.fill(); x.restore();
      x.stroke(); x.fillStyle = GLOVE; x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill(); x.lineWidth = 2; x.stroke();
      x.fillStyle = 'rgba(255,255,255,.8)'; x.beginPath(); x.ellipse(-8, -10, 5, 2.6, -0.6, 0, Math.PI * 2); x.fill();
      return o;
    });
    const balls = Array.from({ length: 14 }, (_, i) => ({ x: CX + Math.cos(i * 2.3) * 60, y: CY + Math.sin(i * 2.3) * 40, vx: (Math.random() - 0.5) * 200, vy: 0, s: sprites[i % 4]!, n: String(labels?.[i] ?? (i * 5 + 3) % 75 + 1) }));
    const draw = () => {
      g.clearRect(0, 0, S, S);
      for (const b of balls) {
        g.drawImage(b.s, b.x - BR - 4, b.y - BR - 4);
        g.fillStyle = INK; g.font = "bold 10px Chango, Impact, sans-serif"; g.textAlign = 'center'; g.fillText(b.n.slice(0, 3), b.x, b.y + 3.5);
      }
    };
    if (reduced) { draw(); return; }
    let raf = 0, last = performance.now(), run = true, vis = true;
    const OMEGA = (Math.PI * 2) / 12; // cage: one turn per 12 s
    const step = (now: number) => {
      raf = requestAnimationFrame(step);
      if (!run || !vis) { last = now; return; }
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      for (const b of balls) {
        b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        const dx = b.x - CX, dy = b.y - CY, dist = Math.hypot(dx, dy), lim = R - BR;
        if (dist > lim) {
          const nx = dx / dist, ny = dy / dist, vn = b.vx * nx + b.vy * ny;
          b.x = CX + nx * lim; b.y = CY + ny * lim;
          if (vn > 0) { b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny; }
          b.vx += -ny * OMEGA * R * 0.5; b.vy += nx * OMEGA * R * 0.5; // the turning cage drags them up
        }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i]!, b = balls[j]!, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < BR * 2) {
          const nx = dx / d, ny = dy / d, ov = (BR * 2 - d) / 2;
          a.x -= nx * ov; a.y -= ny * ov; b.x += nx * ov; b.y += ny * ov;
          const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rv < 0) { a.vx += nx * rv * 0.9; a.vy += ny * rv * 0.9; b.vx -= nx * rv * 0.9; b.vy -= ny * rv * 0.9; }
        }
      }
      draw();
    };
    raf = requestAnimationFrame(step);
    const onVis = () => { run = !document.hidden; };
    document.addEventListener('visibilitychange', onVis);
    const io = new IntersectionObserver(([e]) => { vis = !!e?.isIntersecting; });
    io.observe(c);
    return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); io.disconnect(); };
  }, [reduced, labels]);
  const spokes = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
  return (
    <div className={`ev-drum ${className ?? ''}`} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 360 360" className="ev-drum-stand">
        <g className="ev-wobble">
          <Boil>{(s) => (
            <g strokeLinecap="round" strokeLinejoin="round" fill="none" stroke={INK} strokeWidth="9">
              <path d={wob([[120, 300], [150, 180], [180, 176]], s, 1.5)} /><path d={wob([[240, 300], [210, 180], [180, 176]], s + 3, 1.5)} />
              <path d={wob([[96, 322], [180, 316], [264, 322]], s + 6, 1.5)} strokeWidth="14" />
              <path d={wob([[96, 322], [180, 316], [264, 322]], s + 6, 1.5)} strokeWidth="6" stroke={YEL} />
            </g>
          )}</Boil>
        </g>
      </svg>
      <canvas ref={cv} className="ev-drum-cv" />
      <svg viewBox="0 0 360 360" className="ev-drum-cage">
        <Boil>{(s) => (
          <g fill="none" stroke={INK} strokeLinecap="round" strokeLinejoin="round">
            <path d={blob(180, 176, 130, 130, s + 2, 1.6, 12)} strokeWidth="9" />
            <path d={blob(180, 176, 130, 130, s + 8, 2, 12)} strokeWidth="2.5" opacity=".6" transform="translate(1.5 1.5)" />
            {spokes.map((a, i) => <path key={i} d={wob([[180, 176], [180 + Math.cos(a) * 130, 176 + Math.sin(a) * 130]], s + i, 1.2)} strokeWidth="4.5" />)}
            <path d={blob(180, 176, 52, 52, s + 14, 1.4, 10)} strokeWidth="5" fill={YEL} />
            <path d={blob(180, 176, 130, 130, s + 21, 2, 12)} strokeWidth="9" stroke={RED} strokeDasharray="2 40" opacity=".9" />
          </g>
        )}</Boil>
      </svg>
      <svg viewBox="0 0 360 360" className="ev-drum-crank">
        <g className="ev-crank">
          <Boil>{(s) => (
            <g strokeLinecap="round" fill="none" stroke={INK}>
              <path d={wob([[180, 176], [318, 176]], s, 1.2)} strokeWidth="12" />
              <path d={wob([[180, 176], [318, 176]], s, 1.2)} strokeWidth="5" stroke={YEL} />
              <path d={blob(326, 176, 17, 17, s + 31, 1)} fill={RED} strokeWidth="5" />
            </g>
          )}</Boil>
        </g>
      </svg>
    </div>
  );
}
