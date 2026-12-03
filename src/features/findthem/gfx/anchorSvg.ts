/**
 * "Find Them!" — iconos SVG planos de las anclas (fallback sin WebGL). Mismo encuadre que el sprite 3D
 * (anchorFrame): el suelo queda a `m` unidades del borde inferior y el objeto centrado en x.
 */
import type { AnchorType } from '../anchors';
import { anchorFrame, anchorUnits } from './props';
import { SEAT_H } from './person';

const S = 100; // px de viewBox por unidad

export function anchorSVG(type: AnchorType): string {
  const fr = anchorFrame(type);
  const { w, h } = anchorUnits(type);
  const W = fr.w * S, H = fr.h * S;
  const cx = W / 2, gy = H - fr.m * S;
  const u = (v: number) => Math.round(v * S * 10) / 10;
  const rect = (x: number, y: number, rw: number, rh: number, fill: string, rx = 0) =>
    `<rect x="${u(x) + cx}" y="${gy - u(y) - u(rh)}" width="${u(rw)}" height="${u(rh)}" rx="${u(rx)}" fill="${fill}"/>`;
  const circ = (x: number, y: number, r: number, fill: string) => `<circle cx="${u(x) + cx}" cy="${gy - u(y)}" r="${u(r)}" fill="${fill}"/>`;
  const ell = (x: number, y: number, rx: number, ry: number, fill: string) => `<ellipse cx="${u(x) + cx}" cy="${gy - u(y)}" rx="${u(rx)}" ry="${u(ry)}" fill="${fill}"/>`;
  const poly = (pts: [number, number][], fill: string) => `<polygon points="${pts.map(([x, y]) => `${u(x) + cx},${gy - u(y)}`).join(' ')}" fill="${fill}"/>`;
  const text = (x: number, y: number, size: number, t: string, fill: string) => `<text x="${u(x) + cx}" y="${gy - u(y)}" font-size="${u(size)}" font-weight="900" font-family="system-ui,sans-serif" text-anchor="middle" fill="${fill}">${t}</text>`;
  const iron = '#26332e', wood = '#b47a48';
  let b = '';
  switch (type) {
    case 'bench': {
      const L = w * 0.96;
      for (const sx of [-1, 1]) b += rect(sx * (L / 2 - 0.12) - 0.035, 0, 0.07, h, iron);
      for (let i = 0; i < 3; i++) b += rect(-L / 2, SEAT_H + 0.2 + i * 0.22, L, 0.13, wood, 0.03);
      b += rect(-L / 2, SEAT_H - 0.06, L, 0.08, wood, 0.03);
      break;
    }
    case 'sun_lounger': {
      const L = w * 0.82;
      b += rect(-L / 2, 0, 0.06, SEAT_H, wood) + rect(L / 2 - 0.06, 0, 0.06, SEAT_H, wood);
      b += rect(-L / 2, SEAT_H - 0.04, L, 0.08, '#2f8fb8');
      for (let i = 0; i < 7; i++) b += rect(-L / 2 + (i * L) / 7, SEAT_H + 0.04, L / 7, h - SEAT_H - 0.04, i % 2 ? '#f6efe2' : '#2f8fb8');
      break;
    }
    case 'tree': {
      const R = w * 0.55;
      b += rect(-0.1, 0, 0.2, h - R * 1.2, '#6e5136');
      b += circ(-R * 0.45, h - R * 1.2, R * 0.7, '#2f6b2a') + circ(R * 0.45, h - R * 1.15, R * 0.7, '#3a7d33') + circ(0, h - R * 0.75, R * 0.75, '#47923d');
      break;
    }
    case 'palm_tree':
      b += poly([[-0.07, 0], [0.07, 0], [w * 0.16, h - 0.3], [w * 0.08, h - 0.3]], '#9a7a55');
      for (const [dx, dy] of [[-0.8, -0.25], [-0.55, 0.1], [0, 0.2], [0.55, 0.1], [0.8, -0.25]] as [number, number][]) b += poly([[w * 0.12, h - 0.3], [w * 0.12 + dx, h - 0.3 + dy], [w * 0.12 + dx * 0.6, h - 0.3 + dy + 0.12]], '#3f8a3a');
      break;
    case 'lamppost':
      b += rect(-0.12, 0, 0.24, 0.35, iron, 0.04) + rect(-0.045, 0.3, 0.09, h - 0.55, iron) + rect(-0.1, h - 0.28, 0.2, 0.24, '#ffe7a6', 0.03) + poly([[-0.17, h - 0.05], [0.17, h - 0.05], [0, h + 0.08]], iron);
      break;
    case 'bin':
      b += rect(-w * 0.42, 0, w * 0.84, h * 0.8, '#2f6b4f', 0.05) + ell(0, h * 0.8, w * 0.44, h * 0.12, '#1d2421') + rect(-w * 0.15, h * 0.35, w * 0.3, h * 0.25, '#f3f1ea', 0.02);
      break;
    case 'fountain':
      b += rect(-w / 2, 0, w, 0.45, '#cfc6b6', 0.1) + rect(-w * 0.45, 0.33, w * 0.9, 0.08, '#5fb6d8') + rect(-0.15, 0.4, 0.3, h * 0.35, '#cfc6b6') + ell(0, h * 0.68, w * 0.25, 0.1, '#cfc6b6') + poly([[-0.06, h * 0.7], [0.06, h * 0.7], [0, h]], '#cfeeff');
      break;
    case 'bus_stop': {
      const L = w * 0.8, Hs = h * 0.86;
      b += rect(-L / 2, 0, 0.06, Hs, '#3a4652') + rect(L / 2 - 0.06, 0, 0.06, Hs, '#3a4652') + rect(-L / 2, Hs - 0.04, L + 0.06, 0.1, '#2f6fb6');
      b += rect(-L / 2 + 0.06, 0.15, L - 0.12, Hs * 0.75, 'rgba(190,224,238,.55)') + rect(0, Hs * 0.25, L * 0.4, Hs * 0.5, '#f0a03c');
      b += rect(-L / 2 - 0.23, 0, 0.05, h, '#3a4652') + circ(-L / 2 - 0.2, h - 0.2, 0.22, '#2f6fb6') + text(-L / 2 - 0.2, h - 0.26, 0.16, 'BUS', '#fff');
      break;
    }
    case 'ticket_machine':
      b += rect(-w * 0.41, 0, w * 0.82, h * 0.96, '#c8402e', 0.06) + rect(-w * 0.3, h * 0.6, w * 0.6, h * 0.2, '#7fd3ff') + rect(-w * 0.3, h * 0.3, w * 0.6, h * 0.25, '#2b3034');
      break;
    case 'kiosk': {
      const kw = w * 0.78, kh = h * 0.72;
      b += rect(-kw / 2, 0, kw, kh, '#2f6b4f', 0.05) + rect(-kw * 0.43, kh * 0.42, kw * 0.86, kh * 0.4, '#33424d');
      for (let i = 0; i < 8; i++) b += rect(-kw * 0.52 + (i * kw * 1.04) / 8, kh - 0.05, (kw * 1.04) / 8, 0.25, i % 2 ? '#efe6cf' : '#2f6b4f');
      b += rect(-kw * 0.45, kh + 0.25, kw * 0.9, h - kh - 0.3, '#efe6cf', 0.03) + text(0, kh + 0.32, 0.22, 'NEWS', '#2f6b4f');
      break;
    }
    case 'stage': {
      const sw = w * 0.92;
      b += rect(-sw / 2, 0.55, sw, h - 0.55, '#5b3f7a') + rect(-sw / 2, h - 0.1, sw, 0.1, '#c7c9cc') + rect(-sw / 2, 0, sw, 0.58, '#1f1d24') + rect(-sw / 2, 0.45, sw, 0.06, '#ffcf73');
      for (let i = 0; i < 6; i++) b += circ(-sw / 2 + 0.4 + (i * (sw - 0.8)) / 5, h - 0.2, 0.06, ['#ff5fa2', '#4fd6ff', '#ffc14d'][i % 3] as string);
      break;
    }
    case 'flag': {
      const fw = Math.max(0.7, w * 1.6);
      b += rect(-0.03, 0, 0.06, h, '#d5d5d2') + rect(0.03, h - 0.55, fw / 3, 0.5, '#d8553f') + rect(0.03 + fw / 3, h - 0.55, fw / 3, 0.5, '#f0c24c') + rect(0.03 + (2 * fw) / 3, h - 0.55, fw / 3, 0.5, '#d8553f');
      break;
    }
    case 'table': {
      const tw = w * 0.82;
      b += rect(-tw / 2 + 0.05, 0, 0.06, 0.8, '#8a5c34') + rect(tw / 2 - 0.11, 0, 0.06, 0.8, '#8a5c34') + rect(-tw / 2 - 0.03, 0.62, tw + 0.06, 0.2, '#d8553f') + rect(-0.02, 0.8, 0.04, h - 0.85, '#e5e5e2');
      b += poly([[-0.7, h - 0.3], [0.7, h - 0.3], [0, h]], '#2f8f88');
      break;
    }
    case 'beach_umbrella':
      b += rect(-0.03, 0, 0.06, h, '#f0ece4') + poly([[-w * 0.48, h - 0.42], [w * 0.48, h - 0.42], [0, h]], '#d8553f') + poly([[-w * 0.16, h - 0.42], [w * 0.16, h - 0.42], [0, h]], '#f6efe2');
      break;
  }
  const shadow = `<ellipse cx="${cx}" cy="${gy}" rx="${u(w * 0.55)}" ry="${u(0.09)}" fill="rgba(30,24,18,.28)" stroke="none"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" width="100%" height="100%" preserveAspectRatio="none" stroke="#2a1d16" stroke-width="2" stroke-linejoin="round" paint-order="stroke">${shadow}${b}</svg>`;
}
