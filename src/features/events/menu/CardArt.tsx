/* Small static cover for the "Bingo & Clue Hunt" card in the games hub (drawn in code, rubber-hose style). */
export function EventsCardArt({ size = 56 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <ellipse cx="32" cy="60" rx="20" ry="3" fill="#14100C" opacity=".25" />
      <circle cx="30" cy="30" r="24" fill="#C4412F" stroke="#14100C" strokeWidth="3.5" />
      <path d="M30,54 A24,24 0 0 0 54,30 A22,22 0 0 1 30,54Z" fill="#8E2A1E" />
      <circle cx="30" cy="31" r="11" fill="#FBF6E6" stroke="#14100C" strokeWidth="2.5" />
      <text x="30" y="36" textAnchor="middle" fontSize="13" fontWeight="900" fill="#14100C" fontFamily="Impact, 'Arial Black', sans-serif">B7</text>
      <ellipse cx="19" cy="16" rx="5" ry="2.6" fill="#FBF6E6" opacity=".85" transform="rotate(-35 19 16)" />
      <circle cx="49" cy="14" r="9" fill="#FBF6E6" fillOpacity=".8" stroke="#14100C" strokeWidth="3" /><path d="M55,20 L62,28" stroke="#14100C" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}
