/* The city of the cover: three flat layers of a future that never was (slabs, stepped towers, saucer
   restaurants, needles) with an elevated monorail. Generated from a seed: pure SVG, no images. */
import { memo } from 'react';

const rng = (s: number) => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };

function tower(k: number, x: number, w: number, h: number, c: string, lit: string, r: () => number, detail: boolean) {
  const y = 400 - h, mid = x + w / 2, out = [];
  const win = (wx: number, wy: number, ww: number, wh: number) => {
    if (!detail) return;
    let d = ''; const sx = 9, sy = 13;
    for (let a = wy + 10; a < wy + wh - 8; a += sy) for (let b = wx + 6; b < wx + ww - 7; b += sx) if (r() > 0.52) d += `M${b} ${a.toFixed(0)}h4v6h-4z`;
    out.push(<path key={`w${wx}${wy}`} d={d} fill={lit} opacity={0.75} />);
  };
  if (k === 0) { out.push(<path key="a" d={`M${x} 400V${y}h${w}V400z`} fill={c} />); win(x, y, w, h); }
  else if (k === 1) {
    out.push(<path key="a" d={`M${x} 400V${y + h * 0.42}h${w * 0.16}V${y + h * 0.2}h${w * 0.16}V${y + 8}h${w * 0.36}V${y + h * 0.2}h${w * 0.16}V${y + h * 0.42}h${w * 0.16}V400zM${mid - 2} ${y + 9}v${-h * 0.22}h4v${h * 0.22}z`} fill={c} />);
    win(x, y + h * 0.42, w, h * 0.58); win(x + w * 0.3, y + 12, w * 0.4, h * 0.3);
  } else if (k === 2) { // saucer on a hyperboloid stem
    const s = w * 0.95;
    out.push(<path key="a" d={`M${mid - w * 0.24} 400Q${mid - 3} ${y + h * 0.5} ${mid - w * 0.13} ${y + 18}h${w * 0.26}Q${mid + 3} ${y + h * 0.5} ${mid + w * 0.24} 400zM${mid - s} ${y + 14}q${s * 0.45}-17 ${s}-17t${s} 17q-${s * 0.4} 15-${s} 15t-${s}-15zM${mid - s * 0.42} ${y}q${s * 0.42}-24 ${s * 0.84} 0zM${mid - 1.5} ${y - 8}v-34h3v34z`} fill={c} />);
    if (detail) out.push(<path key="l" d={`M${mid - s * 0.72} ${y + 14}h${s * 1.44}`} stroke={lit} strokeWidth="4" strokeDasharray="5 6" />, <circle key="b" className="dd-anim" cx={mid} cy={y - 44} r="4" fill="#ee6c2b" style={{ animation: 'dd-blink 2.4s infinite' }} />);
  } else if (k === 3) { out.push(<path key="a" d={`M${x} 400V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V400zM${mid - 1.5} ${y}v-26h3v26z`} fill={c} />); win(x, y + w / 2, w, h - w / 2); }
  else { // needle with rings
    out.push(<path key="a" d={`M${mid - w * 0.2} 400L${mid - 2} ${y - 20}h4L${mid + w * 0.2} 400zM${mid - w * 0.42} ${y + h * 0.34}h${w * 0.84}l-7 9h-${w * 0.84 - 14}zM${mid - w * 0.3} ${y + h * 0.2}h${w * 0.6}l-6 8h-${w * 0.6 - 12}z`} fill={c} />);
  }
  return <g key={`${x.toFixed(0)}-${k}`}>{out}</g>;
}

function row(seed: number, base: number, vary: number, wMin: number, wVar: number, c: string, lit: string, detail: boolean, gap: number) {
  const r = rng(seed), out = [];
  for (let x = -30; x < 1660;) { const w = wMin + r() * wVar, k = Math.floor(r() * 5), h = base + r() * vary * (k === 2 || k === 4 ? 1.5 : 1); out.push(tower(k, x, w, h, c, lit, r, detail)); x += w * (k === 2 ? 1.35 : 1) + gap * r(); }
  return out;
}

export const CityLayer = memo(function CityLayer({ n, calm }: { n: 0 | 1 | 2; calm?: boolean }) {
  return (
    <svg viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" className="block h-full w-full" aria-hidden>
      {n === 0 && row(91, 90, 130, 34, 46, '#6fb6c9', '#f4e9d3', false, 14)}
      {n === 1 && row(1234, 62, 120, 46, 58, '#2b7894', '#fbe3b4', true, 22)}
      {n === 2 && (
        <>
          {/* monorail */}
          <path d="M-20 296Q400 250 800 284T1620 262" fill="none" stroke="#0b2a3f" strokeWidth="11" /><path d="M-20 293Q400 247 800 281T1620 259" fill="none" stroke="#d9a441" strokeWidth="3" />
          {[120, 330, 560, 800, 1040, 1270, 1500].map((x, i) => <path key={x} d={`M${x - 8} 400q6-60-4-${[118, 128, 124, 112, 104, 112, 124][i]}h24q-10 60-4 ${[118, 128, 124, 112, 104, 112, 124][i]}z`} fill="#0b2a3f" />)}
          <g className="dd-anim">
            {[0, 1, 2].map((i) => (
              <g key={i} transform={calm ? `translate(${640 - i * 72} ${276 - i * 1.5})` : undefined}><g transform="translate(0 -22)"><path d={i === 0 ? 'M-34 14v-20q0-6 6-6h40q18 2 26 26z' : 'M-34 14v-20q0-6 6-6h56q6 0 6 6v20z'} fill="#f4e9d3" stroke="#0b2a3f" strokeWidth="4" strokeLinejoin="round" /><path d="M-26-2h46" stroke="#11506b" strokeWidth="9" strokeDasharray="11 5" /><path d="M-34 9h68" stroke="#ee6c2b" strokeWidth="5" /></g>
                {!calm && <animateMotion path="M-240 291Q400 247 800 281T1860 249" dur="17s" begin={`${-3 + i * 0.555}s`} repeatCount="indefinite" rotate="auto" />}</g>
            ))}
          </g>
          {row(777, 18, 62, 70, 90, '#0b2a3f', '#ffcf8f', true, 40)}
          <rect y="378" width="1600" height="24" fill="#0b2a3f" />
        </>
      )}
    </svg>
  );
});
