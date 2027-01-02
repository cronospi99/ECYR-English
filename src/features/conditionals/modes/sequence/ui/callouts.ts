/* Names the pieces as on an engineer's drawing: two columns of plates, one on each side of the chamber, and a line from
   each plate to its piece. The pieces stay in sight and the plates never touch. */
type Point = { x: number; y: number; visible: boolean } | null;
const GAP = 7;
const NS = 'http://www.w3.org/2000/svg';

export function callouts(layer: HTMLDivElement, lines: SVGSVGElement, project: (id: string) => Point) {
  const W = layer.clientWidth, H = layer.clientHeight, els = [...layer.children] as HTMLElement[];
  if (!els.length) { if (lines.childElementCount) lines.replaceChildren(); return; }
  const all = els.map((el) => ({ el, at: project(el.dataset.anchor!), w: el.offsetWidth, h: el.offsetHeight }));
  const list = all.filter((m) => { if (m.at?.visible) return true; m.el.style.visibility = 'hidden'; return false; }) as { el: HTMLElement; at: { x: number; y: number }; w: number; h: number }[];
  const middle = W / 2, left: typeof list = [], right: typeof list = [], rest: typeof list = [];
  for (const m of list) (m.at.x < middle - 12 ? left : m.at.x > middle + 12 ? right : rest).push(m);
  for (const m of rest) (left.length <= right.length ? left : right).push(m);
  // the clock of the turns and the keys at the top take their corners
  const origin = layer.getBoundingClientRect();
  const keys = document.querySelector('.cnd-map-view')?.getBoundingClientRect();
  const taken = [...document.querySelectorAll('.ded-hud > *')].map((e) => { const r = e.getBoundingClientRect(); return { x0: r.left - origin.left, x1: r.right - origin.left, y: r.bottom - origin.top }; }).filter((r) => r.x1 > r.x0);
  const place = (side: typeof list, dir: -1 | 1) => {
    if (!side.length) return [];
    side.sort((a, b) => a.at.y - b.at.y);
    const wide = Math.max(...side.map((m) => m.w)), reach = Math.min(86, W * 0.09);
    const inner = dir < 0 ? Math.max(wide + 6, Math.min(...side.map((m) => m.at.x)) - reach) : Math.min(W - wide - 6, Math.max(...side.map((m) => m.at.x)) + reach);
    const x0 = dir < 0 ? inner - wide : inner, top = Math.max(6, ...taken.filter((r) => r.x1 > x0 && r.x0 < x0 + wide).map((r) => r.y + 6));
    const ys: number[] = [];
    side.forEach((m, i) => ys.push(Math.max(i ? ys[i - 1] + side[i - 1].h + GAP : top, m.at.y - m.h / 2)));
    // too low: push the column back up
    const over = keys && keys.right - origin.left > x0 && keys.left - origin.left < x0 + wide ? keys.top - origin.top - 6 : H - 6; // the keys of the view have the corner below
    for (let i = side.length - 1, floor = over; i >= 0; i--) { ys[i] = Math.min(ys[i], floor - side[i].h); floor = ys[i] - GAP; }
    return side.map((m, i) => ({ ...m, x: dir < 0 ? inner - m.w : inner, y: ys[i], from: inner }));
  };
  const put = [...place(left, -1), ...place(right, 1)];
  while (lines.childElementCount > put.length) lines.lastElementChild!.remove();
  put.forEach((m, i) => {
    const to = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px)`;
    if (m.el.style.transform !== to) m.el.style.transform = to;
    m.el.style.visibility = 'visible';
    let g = lines.children[i] as SVGGElement | undefined;
    if (!g) {
      g = document.createElementNS(NS, 'g');
      g.innerHTML = '<path/><circle class="o" r="8"/><circle class="i" r="3.2"/>';
      lines.appendChild(g);
    }
    const [line, out, dot] = g.children, cy = m.y + m.h / 2, elbow = m.from + (m.at.x - m.from) * 0.35;
    const d = `M${m.from.toFixed(1)} ${cy.toFixed(1)}H${elbow.toFixed(1)}L${m.at.x.toFixed(1)} ${m.at.y.toFixed(1)}`;
    if (line.getAttribute('d') === d) return;
    g.setAttribute('class', m.el.classList.contains('hint') ? 'at hint' : 'at');
    line.setAttribute('d', d);
    for (const c of [out, dot]) { c.setAttribute('cx', String(m.at.x)); c.setAttribute('cy', String(m.at.y)); }
  });
}
