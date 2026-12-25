/** Eight-point atomic star, radius 50 (points for an SVG polygon centred on 0,0). */
const star = (n: number, a: number, b: number) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : i % 4 ? a * 0.62 : a, t = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2; return `${(Math.cos(t) * r).toFixed(2)} ${(Math.sin(t) * r).toFixed(2)}`; }).join(' ');
export const STAR = star(8, 50, 9);
