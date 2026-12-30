/* Language Defenders — several fingers at once. Browsers only turn ONE finger into a click: with two on the glass
   they see a gesture instead (on Windows, "two-finger tap" means right click) and both taps are lost. Here every
   finger that shares the screen with another gets its own tap, and the browser's menu never opens over the game. */

interface Finger { from: Element; x: number; y: number; shared: boolean; moved: boolean }
const SLOP = 16;                                    // how far a finger may slide and still be a tap
const FORM = 'input, textarea, select, option, a[href]';   // these need the browser's own tap (keyboard, lists, links)

export function manyFingers(root: HTMLElement): () => void {
  const fingers = new Map<number, Finger>(), tapped = new WeakMap<Element, number>(), off = new AbortController();
  const on = (type: string, f: (e: PointerEvent) => void) => root.addEventListener(type, f as EventListener, { capture: true, passive: false, signal: off.signal });

  on('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !(e.target instanceof Element)) return;
    fingers.set(e.pointerId, { from: e.target, x: e.clientX, y: e.clientY, shared: fingers.size > 0, moved: false });
    if (fingers.size > 1) for (const f of fingers.values()) f.shared = true;
  });
  on('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (f && Math.hypot(e.clientX - f.x, e.clientY - f.y) > SLOP) f.moved = true;
  });
  on('pointercancel', (e) => { fingers.delete(e.pointerId); });
  on('pointerup', (e) => {
    const f = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    // alone on the glass: the browser's own click is on its way. The board listens to each finger by itself.
    if (!f || !f.shared || f.moved || f.from.tagName === 'CANVAS' || f.from.closest(FORM)) return;
    const now = document.elementFromPoint(e.clientX, e.clientY);
    if (!now || !(now.contains(f.from) || f.from.contains(now))) return;      // it let go somewhere else
    tapped.set(f.from, performance.now());
    f.from.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY }));
  });
  // a browser that does send its own click for that finger must not press twice
  on('click', (e) => {
    if (e.isTrusted && e.target instanceof Element && performance.now() - (tapped.get(e.target) ?? -1e9) < 250) { e.preventDefault(); e.stopImmediatePropagation(); }
  });
  // two fingers, or one held still, ask for the right-click menu: not here (a mouse keeps it to paste a name)
  on('contextmenu', (e) => { if (!(e.pointerType === 'mouse' && (e.target as Element).closest?.('input, textarea'))) e.preventDefault(); });
  // a held finger must not pick up a picture, nor two of them zoom the page (Safari)
  for (const type of ['dragstart', 'gesturestart']) on(type, (e) => e.preventDefault());
  return () => { off.abort(); fingers.clear(); };
}
