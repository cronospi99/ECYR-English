/**
 * Taxi Rush LIVE (class mode of the ECYR platform) — the iframe's side of the conversation.
 *
 * The platform page (src/features/taxilive/) owns the network: it talks to the teacher's
 * projector over the shared relay (same protocol and reconnection as English Racers Live) and
 * bridges to this page with postMessage. Here there is no socket at all, which keeps the game
 * simple and robust: a student reloading the page just gets the round handed over again.
 *
 *   page → game   init  { name, color }                       who is driving
 *                 go    { r, secs, left, pace, base? }        a round starts (`left` < `secs` after a reload)
 *                 end   { r }                                  the teacher stops the round
 *   game → page   ready {}                                     the city is loaded, waiting
 *                 st    { r, m, d, c, a }                      money, delivered, right, asked (about once a second)
 *                 fin   { r, m, d, c, a }                      the round is over
 *
 * Every message is `{ source: 'ecyr-taxi-live', type, ... }` and only the same origin is trusted.
 */

export const LIVE_SRC = 'ecyr-taxi-live';

/** `?live=1`: this page is a student's cab in a class round (no title screen, no garage, no career). */
export const isLiveClient = (): boolean => new URLSearchParams(location.search).get('live') === '1';

export interface LiveGo { r: number; secs: number; left: number; pace: 'relaxed' | 'normal' | 'crazy'; base?: { m: number; d: number; c: number; a: number } }
export interface LiveInit { name: string; color: string }

export function postToPage(type: string, data: Record<string, unknown> = {}): void {
  if (window.parent === window) return;
  try { window.parent.postMessage({ source: LIVE_SRC, type, ...data }, location.origin); } catch { /* ignore */ }
}

const num = (v: unknown, lo: number, hi: number, dflt = 0): number => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };

/** Listen to the platform page; garbled or foreign messages are dropped. */
export function onPage(handlers: { init(i: LiveInit): void; go(g: LiveGo): void; end(r: number): void }): void {
  addEventListener('message', (e: MessageEvent) => {
    if (e.origin !== location.origin || e.source !== window.parent) return;
    const d = e.data as Record<string, unknown> | null;
    if (!d || d.source !== LIVE_SRC || typeof d.type !== 'string') return;
    if (d.type === 'init') {
      const color = typeof d.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(d.color) ? d.color : '#ffcc1a';
      handlers.init({ name: String(d.name ?? '').slice(0, 18), color });
    } else if (d.type === 'go') {
      const secs = num(d.secs, 30, 3600, 180);
      const pace = d.pace === 'relaxed' || d.pace === 'crazy' ? d.pace : 'normal';
      const b = d.base as Record<string, unknown> | undefined;
      handlers.go({
        r: num(d.r, 0, 1e6), secs, left: num(d.left, 1, secs, secs), pace,
        base: b ? { m: num(b.m, 0, 1e6), d: num(b.d, 0, 999), c: num(b.c, 0, 999), a: num(b.a, 0, 999) } : undefined,
      });
    } else if (d.type === 'end') handlers.end(num(d.r, 0, 1e6));
  });
}
