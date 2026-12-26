/**
 * Taxi Rush — the big words over the road, one at a time (ECYR, Dec 2026).
 *
 * Everything the game wants to shout goes through here: "GOOD! +$50", "CRASH! COMBO LOST",
 * "TIME UP!"... Only one is on the screen. A more important one takes its place at once; one of the
 * same rank waits for it to have been read (and no longer than it would still make sense); the same
 * thing said again just freshens the one showing.
 *
 * It is placed by measuring: below the map and whatever panel it would touch, never over them, and
 * small enough to fit. The speech bubble asks `bottom` and keeps below. Nothing runs per frame.
 */
export const RANK = { info: 0, feat: 1, money: 2, alert: 3 } as const;
export type Rank = (typeof RANK)[keyof typeof RANK];

interface Notice { text: string; color: string; rank: Rank; at: number }

const SECS = [1.3, 1.1, 1.7, 1.7];
/** The least a notice stays before another of its rank may take over (ms), and the longest one waits its turn. */
const READ = 650, WAIT = 1600, QUEUE = 3;
const GAP = 10;

export class Notices {
  private now: Notice | null = null;
  private box: HTMLElement | null = null;
  private since = 0;
  private timer = 0;
  private readonly queue: Notice[] = [];
  /** Where the one showing ends, px from the top (0: none). */
  bottom = 0;
  /** Where it begins, px from the top. */
  top = 0;
  /** And where it begins, px from the left. */
  left = 0;

  /** `host`: where they go. `panels`: what they must not cover (measured each time one comes out). */
  constructor(private readonly host: HTMLElement, private readonly panels: () => readonly (HTMLElement | undefined)[]) {}

  /** What is on the screen now ('' = nothing), for the tests. */
  get text(): string { return this.now?.text ?? ''; }

  show(text: string, color: string, rank: Rank): void {
    const t = performance.now(), n: Notice = { text, color, rank, at: t };
    const cur = this.now;
    if (!cur || !this.box?.isConnected) { this.put(n); return; }
    if (cur.text === text) { this.since = t; this.wait(SECS[rank] * 1000); return; }
    if (rank > cur.rank || (rank === cur.rank && t - this.since > READ)) { this.put(n); return; }
    if (this.queue.some((q) => q.text === text)) return;
    this.queue.push(n);
    this.queue.sort((a, b) => b.rank - a.rank || a.at - b.at);
    if (this.queue.length > QUEUE) this.queue.length = QUEUE;
    this.wait(Math.max(READ, SECS[cur.rank] * 1000 - (t - this.since) - 300));
  }

  clear(): void { clearTimeout(this.timer); this.timer = 0; this.queue.length = 0; this.box?.remove(); this.box = null; this.now = null; this.bottom = 0; }

  private wait(ms: number): void { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.next(), ms); }

  private next(): void {
    const t = performance.now();
    while (this.queue.length) { const n = this.queue.shift()!; if (n.rank === RANK.alert || t - n.at < WAIT) { this.put(n); return; } }
    this.clear();
  }

  private put(n: Notice): void {
    this.box?.remove();
    const b = document.createElement('div');
    b.className = `tx-call big outline r${n.rank}`;
    b.setAttribute('role', 'status');
    const w = document.createElement('span'); w.textContent = n.text; b.appendChild(w);
    b.style.color = n.color;
    this.host.appendChild(b);
    this.box = b; this.now = n; this.since = performance.now();
    this.place();
    this.wait(SECS[n.rank] * 1000);
  }

  /** Below everything it would touch (called again when a panel changes size). */
  place(): void {
    const b = this.box; if (!b) return;
    const w = b.offsetWidth, h = b.offsetHeight, cx = innerWidth / 2, x0 = cx - w / 2 - GAP, x1 = cx + w / 2 + GAP;
    let top = GAP;
    // (from the top down: what it clears may push it onto the next)
    const rects = this.panels().filter((e): e is HTMLElement => !!e && e.isConnected && e.style.opacity !== '0' && e.offsetHeight > 4).map((e) => e.getBoundingClientRect()).sort((p, q) => p.top - q.top);
    for (const r of rects) if (r.right > x0 && r.left < x1 && r.bottom > top && r.top < top + h + GAP) top = r.bottom + GAP;
    const y = Math.max(top, innerHeight * 0.2);
    b.style.top = `${Math.round(y)}px`;
    this.bottom = y + h; this.top = y; this.left = cx - w / 2;
  }
}

/**
 * Make a label's words fit in their box: a little smaller on `lines` lines, or one line more at full
 * size if that is not enough. Only when its text changes: it measures.
 */
export function fitText(e: HTMLElement, lines: number, min: number): void {
  e.style.fontSize = '';
  const s = getComputedStyle(e), full = parseFloat(s.fontSize), lead = (parseFloat(s.lineHeight) || full * 1.1) / full;
  for (const n of [lines, lines + 1]) {
    const least = n === lines ? Math.max(min, full * 0.76) : min;
    for (let px = full; ; px = Math.max(least, px * 0.92)) {
      e.style.fontSize = px === full ? '' : `${px.toFixed(1)}px`;
      if (e.scrollHeight <= px * lead * n + 2 && e.scrollWidth <= e.clientWidth + 1) return;
      if (px <= least) break;
    }
  }
}
