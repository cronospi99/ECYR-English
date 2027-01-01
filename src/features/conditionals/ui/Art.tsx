/* The drawn pieces of the approved mock-up: medallions, stars, gauge, hint
   tubes, lamp and gear. Original ornaments, plain SVG. */
import type { Kind } from '../rules';

/** Shared gradients. Mount once. */
export function Defs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden focusable="false">
      <defs>
        <linearGradient id="g-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2e3b6" /><stop offset=".3" stopColor="#c5aa7d" /><stop offset=".55" stopColor="#6d5a38" /><stop offset=".75" stopColor="#a8925f" /><stop offset="1" stopColor="#4d4b3b" />
        </linearGradient>
        <linearGradient id="g-glass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#bff3ea" stopOpacity=".55" /><stop offset=".25" stopColor="#bff3ea" stopOpacity=".08" /><stop offset=".75" stopColor="#bff3ea" stopOpacity=".03" /><stop offset="1" stopColor="#bff3ea" stopOpacity=".35" />
        </linearGradient>
        <linearGradient id="g-liquid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#35b39c" /><stop offset=".4" stopColor="#e4fff8" /><stop offset=".62" stopColor="#8ff5dc" /><stop offset="1" stopColor="#3cc0a6" />
        </linearGradient>
        <linearGradient id="g-cap" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#3a2a16" /><stop offset=".3" stopColor="#fff0c0" /><stop offset=".45" stopColor="#d2a971" /><stop offset=".8" stopColor="#6d5126" /><stop offset=".92" stopColor="#4f8577" /><stop offset="1" stopColor="#241a0c" />
        </linearGradient>
        <linearGradient id="g-copper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2b98a" /><stop offset=".3" stopColor="#d98a55" /><stop offset=".7" stopColor="#8a4b2b" /><stop offset="1" stopColor="#3d1f14" />
        </linearGradient>
        <radialGradient id="g-ember"><stop offset="0" stopColor="#ffd08a" /><stop offset=".45" stopColor="#ff8a2a" stopOpacity=".7" /><stop offset="1" stopColor="#ff8a2a" stopOpacity="0" /></radialGradient>
        <radialGradient id="g-dial" cx=".5" cy=".4" r=".65"><stop offset="0" stopColor="#284746" /><stop offset="1" stopColor="#0f130e" /></radialGradient>
        <radialGradient id="g-enamel" cx=".4" cy=".3" r=".8"><stop offset="0" stopColor="#357077" /><stop offset="1" stopColor="#161913" /></radialGradient>
      </defs>
    </svg>
  );
}

const RING: Record<Kind, string> = { X: '#ffa62b', Y: '#f4df4e', Z: '#ff5a48' };

/** One medallion per group: lamp, cap, fuel can. */
export function Medallion({ kind }: { kind: Kind }) {
  return (
    <svg className="cnd-medal" viewBox="0 0 120 120" aria-hidden focusable="false">
      <circle cx="60" cy="60" r="58" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="3" />
      <circle cx="60" cy="60" r="50" fill="none" stroke="#1c1105" strokeWidth="2" strokeDasharray="2 6" />
      <circle cx="60" cy="60" r="45" fill="url(#g-enamel)" stroke={RING[kind]} strokeWidth="6" />
      {kind === 'X' && (
        <>
          <path d="M50 40q10-15 20 0" fill="none" stroke="#ffa62b" strokeWidth="4" />
          <path d="M45 41h30l-4 8H49ZM47 78h26l5 11H42Z" fill="#ffa62b" />
          <path d="M49 49c-6 9-6 20 0 29h22c6-9 6-20 0-29Z" fill="#3a2a0c" stroke="#ffa62b" strokeWidth="3.5" />
          <path d="M60 54c9 10 8 20 0 20s-9-10 0-20Z" fill="#ffe29a" />
        </>
      )}
      {kind === 'Y' && (
        <>
          <path d="M33 58c-4-16 8-27 27-27s31 11 27 27c-16-6-38-6-54 0Z" fill="#f4df4e" />
          <path d="M37 64c13-5 33-5 46 0l5 11c-18-7-38-7-56 0Z" fill="#f4df4e" />
          <path d="M60 38l8 4v6c0 5-4 8-8 10-4-2-8-5-8-10v-6Z" fill="#0a1d21" />
          <path d="M44 84h32" stroke="#f4df4e" strokeWidth="5" />
        </>
      )}
      {kind === 'Z' && (
        <>
          <path d="M38 45l10-12h34v55H38Z" fill="#e8493a" />
          <path d="M54 41h20" stroke="#0a1d21" strokeWidth="5" />
          <path d="M37 37l8-9 5 5-8 9Z" fill="#ff8a78" />
          <path d="M47 54l26 26M73 54L47 80" stroke="#8e1b14" strokeWidth="5" />
        </>
      )}
    </svg>
  );
}

export function Star({ on = true }: { on?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden focusable="false" className={on ? 'cnd-star' : 'cnd-star off'}>
      <path d="M50 3l12 33 35 1-28 22 10 34-29-20-29 20 10-34L3 37l35-1Z" fill={on ? 'url(#g-brass)' : '#14282b'} stroke={on ? '#1c1105' : '#c5aa7d'} strokeWidth={on ? 2.5 : 4} />
      {on && <path d="M50 3v50l12-17ZM97 37L50 53l19 6ZM79 93L50 53v20ZM21 93l10-34 19-6ZM3 37l47 16-12-17Z" fill="#fff3c4" opacity=".4" />}
      <circle cx="50" cy="53" r="8" fill={on ? 'url(#g-brass)' : '#14282b'} stroke={on ? '#1c1105' : '#8a6128'} strokeWidth="2" />
    </svg>
  );
}

export const BookIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" className="cnd-icon">
    <path d="M2 4.5C5 3 9 3 12 5.5c3-2.5 7-2.5 10-1V20c-3-1.5-7-1.5-10 1-3-2.5-7-2.5-10-1Z" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="1.4" />
    <path d="M12 6v14M5 8.5l4.5.8M5 12l4.5.8M19 8.5l-4.5.8M19 12l-4.5.8" stroke="#3d1f14" strokeWidth="1.5" />
  </svg>
);
export const PauseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" className="cnd-icon">
    <g fill="url(#g-brass)" stroke="#1c1105" strokeWidth="1.4"><rect x="5" y="3" width="5.5" height="18" rx="1.5" /><rect x="13.5" y="3" width="5.5" height="18" rx="1.5" /></g>
  </svg>
);

export function Sunburst() {
  return (
    <svg className="cnd-sunburst" viewBox="0 0 340 52" aria-hidden focusable="false">
      <g stroke="currentColor" strokeWidth="2.5" fill="none">
        <path d="M170 48V4M170 48l-20-42M170 48l20-42M170 48l-40-36M170 48l40-36M170 48l-58-28M170 48l58-28M170 48l-72-17M170 48l72-17" />
        <path d="M0 48h136M204 48h136M24 41h96M220 41h96" />
      </g>
      <path d="M140 50a30 30 0 0 1 60 0Z" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="2" />
    </svg>
  );
}

const point = (deg: number, r: number) => [70 + r * Math.sin((deg * Math.PI) / 180), 70 - r * Math.cos((deg * Math.PI) / 180)];
/** Tides gauge: the needle sweeps 270 degrees; red starts past the best score. */
export function Gauge({ tides, best }: { tides: number; best: number }) {
  const max = Math.ceil((best + 6) / 4) * 4;
  const angle = (n: number) => -135 + (Math.min(n, max) / max) * 270;
  const [a1, b1] = point(angle(best), 47.5);
  const [a2, b2] = point(135, 47.5);
  return (
    <svg viewBox="0 0 140 140" aria-hidden focusable="false">
      <circle cx="70" cy="70" r="68" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="2.5" />
      <circle cx="70" cy="70" r="59" fill="#1c1105" />
      <circle cx="70" cy="70" r="56" fill="url(#g-dial)" stroke="#e6bd6a" strokeWidth="1.5" />
      <g stroke="#f3d68f">
        {Array.from({ length: max + 1 }, (_, i) => {
          const major = i % 4 === 0;
          const [x1, y1] = point(angle(i), major ? 40 : 45);
          const [x2, y2] = point(angle(i), 50);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={major ? 3 : 1.4} />;
        })}
      </g>
      <path d={`M${a1} ${b1}A47.5 47.5 0 ${135 - angle(best) > 180 ? 1 : 0} 1 ${a2} ${b2}`} fill="none" stroke="#e8493a" strokeWidth="5" />
      <g className="cnd-needle" style={{ transform: `rotate(${angle(tides)}deg)` }}>
        <path d="M67 80L70 22l3 58Z" fill="#ffb648" stroke="#3a2303" />
      </g>
      <circle cx="70" cy="70" r="9" fill="url(#g-brass)" stroke="#1c1105" strokeWidth="2" />
      <path d="M26 46C40 22 74 12 100 26C72 30 46 40 26 66Z" fill="#dffcf5" opacity=".09" />
      <g fill="#dffcf5" opacity=".22"><circle cx="40" cy="104" r="1.6" /><circle cx="46" cy="110" r="1" /><circle cx="103" cy="96" r="1.3" /><circle cx="35" cy="95" r=".9" /></g>
      <g fill="#3b2709"><circle cx="70" cy="6.5" r="3" /><circle cx="70" cy="133.5" r="3" /><circle cx="6.5" cy="70" r="3" /><circle cx="133.5" cy="70" r="3" /></g>
    </svg>
  );
}

/** Gears and pipes that tie the tide gauge to the edge of the screen. */
export function Plumbing() {
  const gear = (cx: number, cy: number, r: number) => (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="url(#g-brass)" strokeWidth="9" strokeDasharray={`${(r * Math.PI) / 9} ${(r * Math.PI) / 11}`} />
      <circle cx={cx} cy={cy} r={r - 5} fill="url(#g-enamel)" stroke="url(#g-brass)" strokeWidth="4" />
      <path d={`M${cx - r + 5} ${cy}h${2 * r - 10}M${cx} ${cy - r + 5}v${2 * r - 10}`} stroke="url(#g-brass)" strokeWidth="3.5" />
      <circle cx={cx} cy={cy} r="5" fill="url(#g-cap)" stroke="#161008" />
    </g>
  );
  return (
    <svg className="cnd-plumbing" viewBox="0 0 200 180" aria-hidden focusable="false">
      {/* from the left edge and from the ceiling */}
      <g fill="none" strokeLinecap="butt">
        <path d="M-90 92H52M56 -40V46" stroke="#161008" strokeWidth="22" />
        <path d="M-90 92H52M56 -40V46" stroke="#8c6a36" strokeWidth="17" />
        <path d="M-90 87H52M51 -40V46" stroke="#f2deaa" strokeWidth="3" />
        <path d="M-90 98H52M62 -40V46" stroke="#3d6e62" strokeWidth="2.5" />
      </g>
      <g fill="url(#g-cap)" stroke="#161008" strokeWidth="1.5"><rect x="-4" y="77" width="12" height="30" rx="2" /><rect x="41" y="16" width="30" height="11" rx="2" /></g>
      {gear(38, 136, 26)}
      {gear(12, 108, 13)}
    </svg>
  );
}

/** One "What if…?" tube: full while the hint is there to use. */
export function Tube({ full }: { full: boolean }) {
  return (
    <svg viewBox="0 0 48 108" preserveAspectRatio="none" aria-hidden focusable="false" className="cnd-tube">
      <rect x="10" y="12" width="28" height="84" rx="12" fill="#03100f" />
      <g className={full ? 'cnd-liquid' : 'cnd-liquid empty'}>
        <rect x="13" y="34" width="22" height="60" rx="9" fill="url(#g-liquid)" />
        <ellipse cx="24" cy="35" rx="11" ry="3" fill="#c9fff0" />
        <g fill="#e9fff8" className="cnd-bubbles"><circle cx="20" cy="72" r="2" /><circle cx="28" cy="55" r="1.5" /><circle cx="23" cy="45" r="1" /></g>
      </g>
      {!full && <rect x="13" y="86" width="22" height="8" rx="4" fill="#5a3a14" />}
      <rect x="10" y="12" width="28" height="84" rx="12" fill="url(#g-glass)" stroke="#7fb9b0" strokeOpacity=".6" />
      <path d="M16 24V82" stroke="#fff" strokeOpacity=".35" strokeWidth="2.5" strokeLinecap="round" />
      <g fill="#dffcf5" opacity=".35"><circle cx="31" cy="24" r="1.4" /><circle cx="29" cy="29" r=".9" /><circle cx="19" cy="80" r="1.1" /></g>
      {/* caps: turned brass, lit from one side, with a rim above and below */}
      <g fill="url(#g-cap)" stroke="#161008" strokeWidth="1.2">
        <rect x="16" y="0" width="16" height="7" rx="3" /><rect x="6" y="6" width="36" height="15" rx="4" />
        <rect x="6" y="87" width="36" height="15" rx="4" /><rect x="16" y="101" width="16" height="7" rx="3" />
      </g>
      <g stroke="#fff4cf" strokeOpacity=".7" strokeWidth="1.2"><path d="M9 9h30M9 90h30" /></g>
      <g stroke="#160f06" strokeOpacity=".8" strokeWidth="1.6"><path d="M7 17h34M7 98h34" /></g>
    </svg>
  );
}

/** Lamp, pipe and gear between the two sockets. */
export function Hub({ alarm, lit, turns }: { alarm: boolean; lit: boolean; turns: number }) {
  return (
    <div className="cnd-hub" aria-hidden>
      <span className={`cnd-lamp${alarm ? ' alarm' : lit ? ' on' : ''}`} />
      <svg className="cnd-gear" viewBox="0 0 44 44" style={{ transform: `rotate(${turns * 90}deg)` }}>
        <circle cx="22" cy="22" r="17" fill="none" stroke="#a57b38" strokeWidth="6" strokeDasharray="6 4.68" />
        <circle cx="22" cy="22" r="14" fill="#0a1d21" stroke="#c4964a" strokeWidth="3" />
        <path d="M22 9v26M9 22h26" stroke="#c4964a" strokeWidth="3" />
        <circle cx="22" cy="22" r="5" fill="url(#g-brass)" stroke="#1c1105" />
      </svg>
    </div>
  );
}

/** Segmented bar in a brass tube: green while the score is safe, then amber, then red. */
export function TideBar({ tides, best }: { tides: number; best: number }) {
  const max = Math.ceil((best + 6) / 4) * 4;
  return (
    <span className="cnd-tidebar" aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} className={`${i < Math.ceil(best * 0.6) ? 'g' : i < best ? 'a' : 'r'}${i < tides ? ' on' : ''}`} />
      ))}
    </span>
  );
}

/** Amber valve with lit figures. */
export function Nixie({ value, label }: { value: number; label: string }) {
  return (
    <span className="cnd-nixie" role="img" aria-label={`${label}: ${value}`}>
      {String(value).padStart(2, '0').split('').map((d, i) => <b key={i} aria-hidden>{d}</b>)}
    </span>
  );
}

/** Three small dials on the machine; the needles follow what has happened. */
export function Dials({ a, b, c }: { a: number; b: number; c: number }) {
  return (
    <span className="cnd-dials" aria-hidden>
      {[a, b, c].map((v, i) => (
        <svg key={i} viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="19" fill="url(#g-brass)" stroke="#161913" />
          <circle cx="20" cy="20" r="14" fill="#cac8a2" />
          <path d="M9 24a12 12 0 1 1 22 0" fill="none" stroke="#4d4b3b" strokeWidth="2" strokeDasharray="1.5 3.6" />
          <g className="cnd-needle small" style={{ transform: `rotate(${-110 + Math.min(1, v) * 220}deg)` }}><path d="M19 22L20 8l1 14Z" fill="#161913" /></g>
          <circle cx="20" cy="20" r="2.5" fill="#161913" />
        </svg>
      ))}
    </span>
  );
}

/** Original shell fan that crowns the plates. */
export function Fan() {
  return (
    <svg className="cnd-fan" viewBox="0 0 120 34" aria-hidden focusable="false">
      <path d="M60 2 74 9 90 7 98 17 114 21 120 33H0L6 21 22 17 30 7 46 9Z" fill="url(#g-brass)" stroke="#161913" strokeWidth="2" />
      <path d="M60 32V7M60 32 46 12M60 32 74 12M60 32 31 13M60 32 89 13M60 32 17 21M60 32 103 21" stroke="#161913" strokeWidth="2" />
      <path d="M46 33a14 12 0 0 1 28 0Z" fill="url(#g-enamel)" stroke="#161913" strokeWidth="1.5" />
    </svg>
  );
}

/** One emblem per level: cog, anchor, lantern; all in the same fine double line. */
export function Emblem({ level }: { level: 'easy' | 'medium' | 'hard' }) {
  const teeth = Array.from({ length: 10 }, (_, i) => i * 36);
  return (
    <svg className="cnd-emblem" viewBox="0 0 64 64" aria-hidden focusable="false" fill="none" stroke="url(#g-brass)" strokeLinejoin="round" strokeLinecap="round">
      <circle cx="32" cy="32" r="30" strokeWidth="2.2" />
      <circle cx="32" cy="32" r="26.5" strokeWidth=".8" strokeDasharray="1 3.2" />
      {level === 'easy' && (
        <g strokeWidth="2">
          {teeth.map((a) => <path key={a} d="M29.3 15.2 30.2 10.5h3.6l.9 4.7" transform={`rotate(${a} 32 32)`} />)}
          <circle cx="32" cy="32" r="17" /><circle cx="32" cy="32" r="12" strokeWidth="1.1" /><circle cx="32" cy="32" r="4.5" />
          <path d="M32 20v7.5M32 36.500V44M20 32h7.500M36.500 32H44" />
        </g>
      )}
      {level === 'medium' && (
        <g strokeWidth="2">
          <circle cx="32" cy="13.500" r="4" /><circle cx="32" cy="13.500" r="1.4" strokeWidth="1" />
          <path d="M30.4 17.500v30M33.600 17.500v30M22 23h20M22 26h20M22 23v3M42 23v3" />
          <path d="M13 36q2 16 19 18 17-2 19-18M17.500 38q3 10 14.500 12 11.500-2 14.500-12M13 36l-3 7 7.500-5M51 36l3 7-7.500-5" />
          <path d="M26 17q14 8 0 16t6 16" strokeWidth="1" strokeDasharray="2.400 1.600" />
        </g>
      )}
      {level === 'hard' && (
        <g strokeWidth="2">
          <path d="M26 15q6-10 12 0M28.500 15h7l3 5h-13ZM22 20h20l-2.500 4h-15ZM21 45h22l3 5H18ZM20 50h24v3.500H20Z" />
          <path d="M25 24q-7 10.500 0 21h14q7-10.500 0-21Z" /><path d="M28 24q-4 10.500 0 21M36 24q4 10.500 0 21" strokeWidth="1" />
          <path d="M32 28.500q6 8 0 12.500-6-4.500 0-12.500Z" fill="url(#g-brass)" stroke="none" />
          <path d="M14 34.500h5M45 34.500h5M16 26l4 2.500M48 26l-4 2.500M16 43l4-2.500M48 43l-4-2.500" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  );
}
