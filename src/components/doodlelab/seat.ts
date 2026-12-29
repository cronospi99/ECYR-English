/* Seats: what lets a student leave a live drawing game and come back as the same player, and tells the host
   who is really gone. Shared by the hosts and phones of Pass the Doodle and You Draw. */

/** Names compared the way a class would: "josé  Luis" is "Jose Luis". */
export const nameKey = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** This device's player id in a room. It survives a reload, a closed tab and scanning the QR again; another
    name on the same device is another player (two tabs, or a shared tablet). */
export function seatId(game: 'dd' | 'yd', code: string, name: string, make: () => string) {
  const here = `${game}:peer:${code}`, all = `${game}:seats`, who = nameKey(name);
  let peer = '', seats: Record<string, string> = {};
  try { peer = sessionStorage.getItem(here) ?? ''; } catch { /* private mode */ }
  try { const v = JSON.parse(localStorage.getItem(all) ?? 'null'); if (v?.code === code && v.seats && typeof v.seats === 'object') seats = v.seats; } catch { /* nothing saved */ }
  if (!peer) peer = typeof seats[who] === 'string' ? seats[who]! : 'p' + make();
  try { sessionStorage.setItem(here, peer); } catch { /* private mode */ }
  try { localStorage.setItem(all, JSON.stringify({ code, seats: { ...seats, [who]: peer } })); } catch { /* private mode */ }
  return peer;
}

/** How long a phone may be silent after its connection drops (a reload, the screen locked for a moment, a change
    of Wi-Fi) before the game goes on without it. */
export const AWAY_MS = 6000;

/** Who dropped a moment ago. The server may also announce the end of an old connection when the phone already has
    a new one, so nobody is taken for gone until AWAY_MS pass without a word from them. */
export class Away {
  private t = new Map<string, ReturnType<typeof setTimeout>>();
  private ask: (peer: string) => void; private gone: (peer: string) => void;
  constructor(ask: (peer: string) => void, gone: (peer: string) => void) { this.ask = ask; this.gone = gone; }
  has(peer: string) { return this.t.has(peer); }
  drop(peer: string) {
    this.back(peer);
    this.t.set(peer, setTimeout(() => { this.t.delete(peer); this.gone(peer); }, AWAY_MS));
    this.ask(peer);
  }
  back(peer: string) { const x = this.t.get(peer); if (x) clearTimeout(x); this.t.delete(peer); }
  clear() { this.t.forEach((x) => clearTimeout(x)); this.t.clear(); }
}
