/* Language-academy scenery: walls, floors, furniture and lights drawn with canvas paths, inspired by
   the look of modern English academies (red walls, comic-strip panels, study booths, black armchairs
   with a red tray, plant ceilings with warm bulbs, big wall paintings). Everything here is an original
   drawing: no photos, no real people and no logos.

   Every piece is a plain function of a 2D context, so any game can use it. Standing pieces are drawn
   around their feet: (0, 0) is the middle of the base and y grows downwards, so a wall 130 high goes
   from y = −130 to y = 0. Flat pieces (floors, rugs) fill the rectangle they are given. */

export type G = CanvasRenderingContext2D;

export const INK = '#221c22';
export const SMART = {
  red: '#e63a2e', redHi: '#ff6a55', redLo: '#a81f1c', wine: '#7d0f12',
  petrol: '#2f647f', petrolHi: '#4d8dab', petrolLo: '#1f4558',
  olive: '#93a035', oliveHi: '#b8c653', oliveLo: '#68731f',
  black: '#2a2729', blackHi: '#4a4549', blackLo: '#171517',
  wood: '#e2bf96', woodHi: '#f3dcbd', woodLo: '#b98f62',
  white: '#fbf8f4', cream: '#f1e9df', grey: '#cfccc9', greyLo: '#a5a19f',
  mesh: '#8f979e', glass: '#bfe0ea', leaf: '#5fa83f', leafHi: '#8fce5b', leafLo: '#3b7a2d', bulb: '#ffcf6b', blue: '#2f56c9',
} as const;

/* ------------------------------------------------------------- helpers */
const TAU = Math.PI * 2;
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rr(g: G, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function ink(g: G, w = 3.5, c: string = INK) { g.lineWidth = w; g.strokeStyle = c; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function box(g: G, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient, line = 3.5) { rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); if (line) ink(g, line); }
function poly(g: G, pts: number[], fill: string | CanvasGradient | null, line = 0, c: string = INK) {
  g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (line) ink(g, line, c);
}
function vgrad(g: G, y0: number, y1: number, ...c: string[]) { const gr = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => gr.addColorStop(i / Math.max(1, c.length - 1), k)); return gr; }
function dot(g: G, x: number, y: number, r: number, c: string) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function glow(g: G, x: number, y: number, r: number, rgb: string, a: number) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }

/* Rounded sign letters drawn as one thick stroke (so no font has to load). Grid: 10 wide, 14 high. */
const GLYPH: Record<string, [string, number]> = {
  A: ['M0 14L5 0L10 14M2 9H8', 10], B: ['M0 0V14M0 0H5A3.4 3.4 0 0 1 5 6.8H0M5 6.8A3.6 3.6 0 0 1 5 14H0', 8.6], C: ['M9 2.6A5.6 7 0 1 0 9 11.4', 9], D: ['M0 0V14H3A7 7 0 0 0 3 0Z', 10],
  E: ['M8 0H0V14H8M0 7H6.5', 8], F: ['M8 0H0V14M0 7H6.5', 8], G: ['M9 2.6A5.6 7 0 1 0 9.6 8.4H6', 10], H: ['M0 0V14M9 0V14M0 7H9', 9], I: ['M0 0V14', 0.6], J: ['M6 0V10A3 3.6 0 0 1 0 10', 6],
  K: ['M0 0V14M8 0L0 8L8.4 14', 8.4], L: ['M0 0V14H7.4', 7.4], M: ['M0 14V0L5.5 8.6L11 0V14', 11], N: ['M0 14V0L9 14V0', 9], O: ['M5.4 0A5.4 7 0 1 0 5.4 14A5.4 7 0 1 0 5.4 0Z', 10.8],
  Q: ['M5.4 0A5.4 7 0 1 0 5.4 14A5.4 7 0 1 0 5.4 0ZM6.6 10L11 14.4', 11],
  P: ['M0 14V0H5A3.9 3.9 0 0 1 5 7.8H0', 8.8], R: ['M0 14V0H5A3.7 3.7 0 0 1 5 7.4H0M4.6 7.4L9 14', 9], S: ['M8.4 2.2C6 -1 0 -0.4 0.4 3.6C0.8 7.6 8.8 6 8.8 10.4C8.8 14.8 2 15 0 11.4', 8.8],
  T: ['M0 0H9M4.5 0V14', 9], U: ['M0 0V9.4A4.5 4.6 0 0 0 9 9.4V0', 9], V: ['M0 0L4.8 14L9.6 0', 9.6], W: ['M0 0L3.4 14L7 3L10.6 14L14 0', 14], X: ['M0 0L9 14M9 0L0 14', 9], Y: ['M0 0L4.6 7L9.2 0M4.6 7V14', 9.2], Z: ['M0 0H8.6L0 14H8.6', 8.6],
  '!': ['M0 0V9M0 13.8V14', 0.6], "'": ['M0 0V3', 0.6], '?': ['M0 3A4 3.6 0 1 1 5 7.4C4 8 4 9 4 9.8M4 13.8V14', 8], '1': ['M0 3L4 0V14', 4.4], '0': ['M4.4 0A4.4 7 0 1 0 4.4 14A4.4 7 0 1 0 4.4 0Z', 8.8], '2': ['M0.4 3.4A4 3.7 0 1 1 7.4 6L0 14H8.6', 8.6],
  '3': ['M0.4 1.6A4 3.6 0 1 1 4 6.6A4 3.8 0 1 1 0 12', 8], '4': ['M6.4 14V0L0 9.6H8.6', 8.6], '5': ['M8 0H1L0.4 6A4.6 4.4 0 1 1 0 12', 8.6], ' ': ['', 4],
};
export function signWidth(word: string, h: number) { const k = h / 14; return [...word].reduce((s, c) => s + ((GLYPH[c]?.[1] ?? 6) + 4.2) * k, -4.2 * k); }
/** A word in rounded raised letters, centred on (x, y). */
export function sign(g: G, word: string, x: number, y: number, h: number, color: string = SMART.white, o: { shadow?: string; weight?: number } = {}) {
  const k = h / 14, w = signWidth(word, h);
  const pass = (dx: number, dy: number, c: string, lw: number) => {
    let cx = x - w / 2;
    g.save(); g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const ch of word) {
      const gl = GLYPH[ch]; if (!gl) continue;
      if (gl[0]) { g.save(); g.translate(cx + dx, y - h / 2 + dy); g.scale(k, k); g.lineWidth = lw; g.stroke(new Path2D(gl[0])); g.restore(); }
      cx += (gl[1] + 4.2) * k;
    }
    g.restore();
  };
  const lw = o.weight ?? 2.7;
  pass(h * 0.05, h * 0.09, o.shadow ?? 'rgba(60,8,8,0.45)', lw);
  pass(0, 0, color, lw);
}

/* -------------------------------------------------------------- floors */
export type FloorKind = 'terrazzo' | 'tile' | 'wood' | 'dark';
export function floor(g: G, kind: FloorKind, x: number, y: number, w: number, h: number, seed = 1) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind === 'terrazzo') {
    g.fillStyle = '#e9e4de'; g.fillRect(x, y, w, h);
    const R = rng(seed), n = Math.round((w * h) / 210);
    const cols = ['#cfc7bf', '#b9b0a8', '#f8f5f1', '#d9a79a', '#a9b6ba', '#c9b79c'];
    for (let i = 0; i < n; i++) { const px = x + R() * w, py = y + R() * h, s = 1.2 + R() * 2.6; g.fillStyle = cols[Math.floor(R() * cols.length)]; g.beginPath(); g.moveTo(px - s, py); g.lineTo(px, py - s * 0.8); g.lineTo(px + s, py + s * 0.2); g.lineTo(px + s * 0.2, py + s); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(120,105,95,0.22)'; g.lineWidth = 1.6; g.beginPath();
    for (let gx = x + 96; gx < x + w; gx += 96) { g.moveTo(gx, y); g.lineTo(gx, y + h); }
    for (let gy = y + 96; gy < y + h; gy += 96) { g.moveTo(x, gy); g.lineTo(x + w, gy); }
    g.stroke();
  } else if (kind === 'tile') {
    const T = 62;
    for (let gy = 0; gy * T < h; gy++) for (let gx = 0; gx * T < w; gx++) {
      const v = (Math.imul(gx + 3, 73856093) ^ Math.imul(gy + 7, 19349663)) >>> 0;
      g.fillStyle = ['#cdc8c2', '#c6c0ba', '#d3cec9', '#c9c4be'][v % 4]; g.fillRect(x + gx * T, y + gy * T, T, T);
      g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(x + gx * T + 2, y + gy * T + 2, T - 4, 3);
      g.strokeStyle = 'rgba(105,95,88,0.35)'; g.lineWidth = 1.6; g.strokeRect(x + gx * T, y + gy * T, T, T);
    }
  } else if (kind === 'wood') {
    const H = 26; const R = rng(seed);
    for (let gy = 0; gy * H < h; gy++) {
      let px = x - R() * 120;
      while (px < x + w) {
        const L = 110 + R() * 90; g.fillStyle = ['#dcb489', '#d3a878', '#e2bd94', '#cfa272'][Math.floor(R() * 4)]; g.fillRect(px, y + gy * H, L, H);
        g.strokeStyle = 'rgba(120,75,35,0.30)'; g.lineWidth = 1.4; g.strokeRect(px, y + gy * H, L, H);
        g.strokeStyle = 'rgba(140,90,45,0.18)'; g.beginPath(); g.moveTo(px + 10, y + gy * H + 9 + R() * 8); g.quadraticCurveTo(px + L / 2, y + gy * H + 6 + R() * 12, px + L - 10, y + gy * H + 12); g.stroke();
        px += L;
      }
    }
  } else {
    g.fillStyle = '#3b3438'; g.fillRect(x, y, w, h);
    const R = rng(seed); g.fillStyle = 'rgba(230,58,46,0.16)';
    for (let i = 0; i < (w * h) / 2600; i++) { g.beginPath(); g.arc(x + R() * w, y + R() * h, 3 + R() * 6, 0, TAU); g.fill(); }
  }
  g.restore();
}

/** Black-and-white patterned tiles, each with its own geometric design. */
export function patternRug(g: G, x: number, y: number, w: number, h: number, seed = 1, T = 40) {
  const cols = Math.max(1, Math.round(w / T)), rows = Math.max(1, Math.round(h / T)), tw = w / cols, th = h / rows;
  const R = rng(seed);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const px = x + c * tw, py = y + r * th, cx = px + tw / 2, cy = py + th / 2, k = Math.floor(R() * 6), inv = R() < 0.45;
    const a = inv ? '#3a3638' : '#f6f2ec', b = inv ? '#f6f2ec' : '#3a3638', m = '#9a9492';
    g.save(); g.beginPath(); g.rect(px, py, tw, th); g.clip();
    g.fillStyle = a; g.fillRect(px, py, tw, th);
    g.strokeStyle = b; g.fillStyle = b; g.lineWidth = tw * 0.07;
    if (k === 0) { for (const [ox, oy] of [[0, 0], [tw, 0], [0, th], [tw, th]]) for (const q of [0.32, 0.52]) { g.beginPath(); g.arc(px + ox, py + oy, tw * q, 0, TAU); g.stroke(); } dot(g, cx, cy, tw * 0.1, m); }
    else if (k === 1) { g.beginPath(); for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(an + 0.35) * tw * 0.3, cy + Math.sin(an + 0.35) * th * 0.3, cx + Math.cos(an) * tw * 0.46, cy + Math.sin(an) * th * 0.46); g.quadraticCurveTo(cx + Math.cos(an - 0.35) * tw * 0.3, cy + Math.sin(an - 0.35) * th * 0.3, cx, cy); } g.fill(); dot(g, cx, cy, tw * 0.09, m); }
    else if (k === 2) { const s = tw / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.fillRect(px + i * s, py + (j * th) / 4, s, th / 4); }
    else if (k === 3) { for (let q = 0.46; q > 0.05; q -= 0.14) { g.beginPath(); g.moveTo(cx, cy - th * q); g.lineTo(cx + tw * q, cy); g.lineTo(cx, cy + th * q); g.lineTo(cx - tw * q, cy); g.closePath(); g.stroke(); } }
    else if (k === 4) { g.beginPath(); g.moveTo(px, py); g.lineTo(px + tw, py + th); g.lineTo(px, py + th); g.closePath(); g.fill(); g.strokeStyle = m; g.beginPath(); g.moveTo(px + tw * 0.2, py); g.lineTo(px + tw, py + th * 0.8); g.stroke(); }
    else { for (let i = 0; i < 5; i++) { g.beginPath(); for (let q = 0; q <= 8; q++) g.lineTo(px + (q * tw) / 8, py + (i + 0.3 + (q % 2) * 0.5) * (th / 5)); g.stroke(); } }
    g.restore();
    g.strokeStyle = 'rgba(70,62,60,0.55)'; g.lineWidth = 1.4; g.strokeRect(px, py, tw, th);
  }
}

/* --------------------------------------------------------- wall finishes */
/** A strip of black-and-white comic panels (invented scenes: bubbles, bursts, faces made of shapes). */
export function comicStrip(g: G, x: number, y: number, w: number, h: number, seed = 1) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#fdfcfa'; g.fillRect(x, y, w, h);
  const R = rng(seed), rows = Math.max(1, Math.round(h / 34)), ph = h / rows;
  for (let r = 0; r < rows; r++) {
    let px = x - R() * 24;
    while (px < x + w) {
      const pw = ph * (0.75 + R() * 0.95), ix = px + 2, iy = y + r * ph + 2, iw = pw - 4, ih = ph - 4, k = Math.floor(R() * 7), dark = R() < 0.24, a = dark ? '#2b282b' : '#ffffff', b = dark ? '#ffffff' : '#2b282b';
      g.save(); g.beginPath(); g.rect(ix, iy, iw, ih); g.clip();
      g.fillStyle = a; g.fillRect(ix, iy, iw, ih);
      g.strokeStyle = b; g.fillStyle = b; g.lineWidth = Math.max(1, ph * 0.05); g.lineCap = 'round'; g.lineJoin = 'round';
      const cx = ix + iw / 2, cy = iy + ih / 2, u = ih / 2;
      if (k === 0) { // speech bubble
        g.beginPath(); g.ellipse(cx, cy - u * 0.15, iw * 0.38, u * 0.55, 0, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(cx - u * 0.3, cy + u * 0.35); g.lineTo(cx - u * 0.5, cy + u * 0.85); g.lineTo(cx + u * 0.05, cy + u * 0.4); g.stroke();
        g.beginPath(); for (const d of [-0.35, -0.05]) { g.moveTo(cx - iw * 0.2, cy + u * d); g.lineTo(cx + iw * (d < -0.2 ? 0.22 : 0.1), cy + u * d); } g.stroke();
      } else if (k === 1) { // burst
        g.beginPath(); for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU, q = i % 2 ? 0.45 : 0.9; g.lineTo(cx + Math.cos(an) * u * q * 1.1, cy + Math.sin(an) * u * q); } g.closePath(); g.stroke(); g.fillRect(cx - u * 0.08, cy - u * 0.32, u * 0.16, u * 0.38); dot(g, cx, cy + u * 0.25, u * 0.1, b);
      } else if (k === 2) { // a face: hair, eyes, smile
        g.beginPath(); g.arc(cx, cy + u * 0.15, u * 0.55, 0, TAU); g.stroke(); g.beginPath(); g.arc(cx, cy + u * 0.05, u * 0.62, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(cx + u * 0.1, cy - u * 0.2, cx - u * 0.6, cy); g.fill();
        dot(g, cx - u * 0.2, cy + u * 0.18, u * 0.07, b); dot(g, cx + u * 0.2, cy + u * 0.18, u * 0.07, b); g.beginPath(); g.arc(cx, cy + u * 0.3, u * 0.2, 0.2, Math.PI - 0.2); g.stroke();
      } else if (k === 3) { // skyline
        let bx = ix; while (bx < ix + iw) { const bw = u * (0.25 + R() * 0.3), bh = u * (0.5 + R()); g.fillRect(bx, iy + ih - bh, bw, bh); g.fillStyle = a; for (let q = iy + ih - bh + 3; q < iy + ih - 3; q += u * 0.28) g.fillRect(bx + bw * 0.3, q, bw * 0.3, u * 0.1); g.fillStyle = b; bx += bw + u * 0.06; } dot(g, ix + iw * 0.75, iy + ih * 0.22, u * 0.18, b);
      } else if (k === 4) { // halftone and a lightning bolt
        for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) dot(g, ix + (i + (j % 2) * 0.5) * (iw / 5.5), iy + j * (ih / 4.4), u * 0.05 * (1 + j * 0.45), b);
        poly(g, [cx + u * 0.2, iy, cx - u * 0.35, cy + u * 0.15, cx, cy + u * 0.1, cx - u * 0.15, iy + ih, cx + u * 0.45, cy - u * 0.15, cx + u * 0.08, cy - u * 0.1], a, g.lineWidth, b);
      } else if (k === 5) { // book
        g.beginPath(); g.moveTo(cx, cy - u * 0.4); g.quadraticCurveTo(cx - iw * 0.2, cy - u * 0.7, cx - iw * 0.38, cy - u * 0.4); g.lineTo(cx - iw * 0.38, cy + u * 0.5); g.quadraticCurveTo(cx - iw * 0.2, cy + u * 0.25, cx, cy + u * 0.5); g.quadraticCurveTo(cx + iw * 0.2, cy + u * 0.25, cx + iw * 0.38, cy + u * 0.5); g.lineTo(cx + iw * 0.38, cy - u * 0.4); g.quadraticCurveTo(cx + iw * 0.2, cy - u * 0.7, cx, cy - u * 0.4); g.lineTo(cx, cy + u * 0.5); g.stroke();
      } else { // speed lines and a star
        g.beginPath(); for (let i = 0; i < 9; i++) { const q = iy + (i + 0.5) * (ih / 9); g.moveTo(ix, q); g.lineTo(ix + iw * (0.2 + R() * 0.3), q); } g.stroke();
        g.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? 0.28 : 0.62; g.lineTo(cx + iw * 0.12 + Math.cos(an) * u * q, cy + Math.sin(an) * u * q); } g.closePath(); g.fill();
      }
      if (R() < 0.1) dot(g, ix + iw * 0.8, iy + ih * 0.75, u * 0.17, SMART.red);
      g.restore();
      g.strokeStyle = '#2b282b'; g.lineWidth = Math.max(1, ph * 0.045); g.strokeRect(ix, iy, iw, ih);
      px += pw;
    }
  }
  g.restore();
}

/** Red and blue paint drops floating on a white wall. */
export function drops(g: G, x: number, y: number, w: number, h: number, seed = 1) {
  const R = rng(seed), n = Math.max(3, Math.round(w / 70));
  for (let i = 0; i < n; i++) {
    const px = x + (i + 0.2 + R() * 0.6) * (w / n), py = y + h * (0.2 + R() * 0.6), s = 7 + R() * 13, a = (R() - 0.5) * 1.4;
    g.save(); g.translate(px, py); g.rotate(a); g.fillStyle = i % 2 ? SMART.blue : SMART.red;
    g.beginPath(); g.moveTo(-s, 0); g.bezierCurveTo(-s, -s * 0.95, s * 0.35, -s * 1.05, s * 0.75, -s * 0.5); g.bezierCurveTo(s * 1.15, 0, s * 1.7, -s * 0.05, s * 2.2, -s * 0.3); g.bezierCurveTo(s * 2.65, -s * 0.5, s * 2.8, s * 0.1, s * 2.3, s * 0.3); g.bezierCurveTo(s * 1.6, s * 0.6, s * 1, s * 0.55, s * 0.5, s * 0.75); g.bezierCurveTo(-s * 0.2, s * 1.05, -s, s * 0.8, -s, 0); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(-s * 0.3, -s * 0.35, s * 0.35, s * 0.16, -0.4, 0, TAU); g.fill();
    g.restore();
  }
}

/* ------------------------------------------------------------- paintings */
/** Big wall paintings: 0 = coffee jeep in front of a flame-coloured sunset, 1 = green toucanet over
    mountains, 2 = colonial street with an orange scooter, 3 = the world's landmarks. */
export function mural(g: G, x: number, y: number, w: number, h: number, v: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.scale(w / 240, h / 120);
  const W = 240, H = 120;
  const hills = (c1: string, c2: string) => { g.fillStyle = c1; g.beginPath(); g.moveTo(0, 78); g.quadraticCurveTo(36, 44, 74, 72); g.quadraticCurveTo(110, 38, 152, 70); g.quadraticCurveTo(190, 46, W, 74); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.fillStyle = c2; g.beginPath(); g.moveTo(0, 96); g.quadraticCurveTo(60, 70, 120, 94); g.quadraticCurveTo(180, 74, W, 92); g.lineTo(W, H); g.lineTo(0, H); g.fill(); };
  if (v % 4 === 0) {
    g.fillStyle = vgrad(g, 0, H, '#fff3dc', '#ffd48a', '#ff9a3d'); g.fillRect(0, 0, W, H);
    for (const [c, k] of [['#ff7a1f', 1], ['#ffa22e', 0.72], ['#ffd257', 0.42]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(-10, 90); g.bezierCurveTo(20, 90 - 90 * k, 60, 70 - 30 * k, 96, 34 - 24 * k); g.bezierCurveTo(140, 0, 170, 44 * k, 250, 6); g.lineTo(250, 40 + 24 * k); g.bezierCurveTo(180, 70, 150, 30 + 30 * k, 110, 70); g.bezierCurveTo(70, 100, 30, 100, -10, 120); g.fill(); }
    hills('#4d8a45', '#2f6a3b');
    // coffee rows
    g.strokeStyle = 'rgba(190,230,120,0.5)'; g.lineWidth = 2; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(10 + i * 36, 118); g.quadraticCurveTo(24 + i * 32, 100, 40 + i * 28, 90); g.stroke(); }
    // jeep loaded with sacks
    g.save(); g.translate(128, 104);
    for (const [sx, sy, r] of [[-38, -46, 9], [-24, -50, 10], [-10, -48, 9], [-30, -58, 8], [-16, -60, 8]]) { g.beginPath(); g.ellipse(sx, sy, r * 1.15, r, 0.1, 0, TAU); g.fillStyle = '#d9b27c'; g.fill(); ink(g, 2); g.strokeStyle = 'rgba(120,80,40,.5)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx - 5, sy); g.lineTo(sx + 5, sy); g.stroke(); }
    box(g, -52, -40, 58, 26, 3, SMART.red, 2.6); box(g, -4, -42, 26, 20, 3, '#f6efe6', 2.6); box(g, 0, -39, 18, 13, 2, '#8fc4d8', 2); box(g, 2, -26, 44, 14, 3, SMART.red, 2.6);
    g.fillStyle = SMART.redHi; g.fillRect(-48, -37, 44, 4); g.fillRect(6, -24, 34, 3);
    for (let i = 0; i < 4; i++) { g.fillStyle = SMART.blackLo; g.fillRect(35 + i * 2.6, -23, 1.5, 8); } dot(g, 44, -19, 3.4, '#ffe9a8');
    for (const wx of [-32, 30]) { dot(g, wx, -9, 11, SMART.blackLo); dot(g, wx, -9, 7.5, '#f4efe8'); dot(g, wx, -9, 4.4, SMART.red); dot(g, wx, -9, 1.8, '#f4efe8'); }
    g.restore();
  } else if (v % 4 === 1) {
    g.fillStyle = vgrad(g, 0, H, '#bfe6f5', '#eaf7ee'); g.fillRect(0, 0, W, H);
    for (const [px, py, r, c] of [[34, 34, 26, '#ff5a4d'], [60, 20, 16, '#ff9a3d'], [196, 30, 24, '#3f6fe0'], [220, 58, 18, '#8f4fd0'], [182, 88, 20, '#ff5a8c']] as const) { g.globalAlpha = 0.85; dot(g, px, py, r, c); for (let i = 0; i < 7; i++) dot(g, px + Math.cos(i * 1.7) * r * 1.4, py + Math.sin(i * 1.7) * r * 1.2, 1.6 + (i % 3), c); } g.globalAlpha = 1;
    hills('#7fbf6a', '#4f9b4a');
    // branch
    g.strokeStyle = '#6b4327'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(20, 108); g.quadraticCurveTo(110, 92, 224, 104); g.stroke();
    for (const [lx, ly, a] of [[44, 98, -0.7], [70, 108, 0.6], [186, 96, -0.4], [206, 110, 0.8]]) { g.save(); g.translate(lx, ly); g.rotate(a); g.fillStyle = SMART.leaf; g.beginPath(); g.ellipse(0, 0, 13, 5, 0, 0, TAU); g.fill(); ink(g, 1.6); g.restore(); }
    // toucanet
    g.save(); g.translate(118, 62);
    g.fillStyle = '#2f7d57'; g.beginPath(); g.moveTo(-34, 24); g.quadraticCurveTo(-64, 48, -70, 58); g.lineTo(-54, 56); g.quadraticCurveTo(-34, 46, -18, 34); g.fill(); ink(g, 2.4);
    g.beginPath(); g.ellipse(-6, 8, 32, 40, 0.42, 0, TAU); g.fillStyle = vgrad(g, -34, 46, '#8fd04f', '#3fae55', '#2b8a56'); g.fill(); ink(g, 2.6);
    g.beginPath(); g.ellipse(-16, 12, 18, 30, 0.62, 0, TAU); g.fillStyle = '#2d9a58'; g.fill(); ink(g, 2);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-14 + i * 2, 4 + i * 9, 11, 0.9, 2.3); g.stroke(); }
    g.beginPath(); g.arc(14, -24, 20, 0, TAU); g.fillStyle = '#6cc24f'; g.fill(); ink(g, 2.6);
    g.beginPath(); g.moveTo(26, -38); g.bezierCurveTo(56, -48, 78, -32, 76, -14); g.bezierCurveTo(66, -20, 50, -18, 30, -14); g.closePath(); g.fillStyle = '#ffce3d'; g.fill(); ink(g, 2.4);
    g.beginPath(); g.moveTo(30, -21); g.bezierCurveTo(50, -26, 66, -24, 75, -15); g.bezierCurveTo(60, -13, 46, -11, 31, -11); g.closePath(); g.fillStyle = '#3a2b2b'; g.fill();
    dot(g, 19, -27, 6, '#c33a2c'); dot(g, 19, -27, 4, '#1b1718'); dot(g, 20.4, -28.4, 1.4, '#fff');
    g.fillStyle = '#e9a13d'; g.fillRect(-10, 42, 4, 8); g.fillRect(4, 42, 4, 8); g.restore();
  } else if (v % 4 === 2) {
    g.fillStyle = vgrad(g, 0, H, '#2a4f9c', '#5f8fd0', '#ffd9a8'); g.fillRect(0, 0, W, H);
    // street in perspective, houses on both sides
    poly(g, [92, 60, 148, 60, 240, 120, 0, 120], '#8d8580'); g.strokeStyle = 'rgba(60,52,50,.35)'; g.lineWidth = 1.4; for (let i = 0; i < 6; i++) { g.beginPath(); const q = 66 + i * i * 2.1; g.moveTo(92 - (q - 60) * 1.5, q); g.lineTo(148 + (q - 60) * 1.5, q); g.stroke(); }
    const house = (l: boolean, i: number, c: string, d: string) => { const k0 = [1, 0.62, 0.36, 0.18][i], k1 = [0.62, 0.36, 0.18, 0.06][i], X = (k: number) => (l ? 96 - 96 * k : 144 + 96 * k), T = (k: number) => 58 - 50 * k, B = (k: number) => 62 + 56 * k; poly(g, [X(k0), T(k0), X(k1), T(k1), X(k1), B(k1), X(k0), B(k0)], c, 1.8); poly(g, [X(k0), T(k0) - 9 * k0, X(k1), T(k1) - 9 * k1, X(k1), T(k1) + 2, X(k0), T(k0) + 4 * k0], '#b4552f', 1.6); const mx = (a: number) => k0 + (k1 - k0) * a; poly(g, [X(mx(0.3)), T(mx(0.3)) + 40 * mx(0.3), X(mx(0.7)), T(mx(0.7)) + 40 * mx(0.7), X(mx(0.7)), B(mx(0.7)), X(mx(0.3)), B(mx(0.3))], d, 1.4); };
    [['#f2b632', '#7d3b1d'], ['#e4572e', '#2f647f'], ['#3f9f8f', '#f4ead8'], ['#d94f8c', '#5b2a4a']].forEach(([c, d], i) => house(true, i, c, d));
    [['#3f9fd0', '#f4ead8'], ['#8f4fd0', '#ffd257'], ['#f2703a', '#4a2a1a'], ['#5fb05a', '#f4ead8']].forEach(([c, d], i) => house(false, i, c, d));
    // orange scooter
    g.save(); g.translate(176, 106); dot(g, -24, 0, 9, SMART.blackLo); dot(g, -24, 0, 4.5, '#d8d3cd'); dot(g, 22, 0, 9, SMART.blackLo); dot(g, 22, 0, 4.5, '#d8d3cd');
    g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(-38, -24, -16, -24); g.lineTo(-2, -22); g.lineTo(2, -6); g.lineTo(14, -6); g.lineTo(20, -36); g.lineTo(28, -36); g.lineTo(28, -8); g.lineTo(20, -2); g.lineTo(-12, 0); g.closePath(); g.fillStyle = '#ff9a2e'; g.fill(); ink(g, 2.4);
    box(g, -26, -31, 26, 7, 3, SMART.black, 2); g.strokeStyle = SMART.blackLo; g.lineWidth = 3; g.beginPath(); g.moveTo(16, -40); g.lineTo(30, -42); g.stroke(); dot(g, 29, -34, 4, '#fff2c0'); g.restore();
  } else {
    g.fillStyle = vgrad(g, 0, H, '#f6c04a', '#f88a4a', '#e2574c'); g.fillRect(0, 0, W, H); dot(g, 120, 62, 32, '#ffe9a8');
    const D = '#7a2230'; g.fillStyle = D;
    // clock tower, bridge, iron tower, arch, domes: simple silhouettes
    g.fillRect(24, 30, 16, 90); poly(g, [22, 30, 32, 8, 42, 30], '#7a2230'); dot(g, 32, 42, 6, '#ffe9a8'); g.fillStyle = D;
    g.beginPath(); g.moveTo(64, 120); g.quadraticCurveTo(82, 78, 86, 26); g.quadraticCurveTo(90, 78, 108, 120); g.lineTo(98, 120); g.quadraticCurveTo(86, 96, 74, 120); g.closePath(); g.fill(); g.fillRect(74, 78, 24, 4); g.fillRect(79, 54, 14, 3);
    g.fillRect(132, 58, 7, 62); g.fillRect(170, 58, 7, 62); g.lineWidth = 3; g.strokeStyle = '#7a2230'; g.beginPath(); g.moveTo(112, 92); g.quadraticCurveTo(128, 90, 135, 60); g.quadraticCurveTo(154, 104, 173, 60); g.quadraticCurveTo(180, 90, 196, 92); g.stroke(); g.fillRect(110, 92, 88, 5);
    g.fillRect(202, 74, 32, 46); dot(g, 218, 74, 14, D); g.fillRect(217, 50, 2, 14);
    g.fillStyle = '#5d1826'; g.fillRect(0, 110, W, 10);
  }
  // spotlight wash
  const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, 'rgba(255,255,255,0.20)'); sh.addColorStop(0.4, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(40,10,10,0.16)'); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  g.restore();
}

/* --------------------------------------------------------------- walls */
/** Common body of a standing wall: a pale top edge (seen from above), the front and a dark skirting. */
function wallBody(g: G, w: number, h: number, front: string | CanvasGradient, d = 13) {
  g.fillStyle = 'rgba(20,24,20,0.20)'; g.beginPath(); g.ellipse(4, 3, w / 2 + 6, 9, 0, 0, TAU); g.fill();
  g.fillStyle = front; g.fillRect(-w / 2, -h, w, h);
  g.fillStyle = '#efeae4'; g.fillRect(-w / 2, -h - d, w, d);
}
function wallFrame(g: G, w: number, h: number, d = 13) {
  g.fillStyle = SMART.blackLo; g.fillRect(-w / 2, -8, w, 8);
  g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeRect(-w / 2, -h - d, w, h + d);
  g.beginPath(); g.moveTo(-w / 2, -h); g.lineTo(w / 2, -h); g.lineWidth = 3; g.stroke();
}
/** Red wall with a raised word over a comic strip. */
export function wallWord(g: G, w: number, h: number, word: string, seed = 1) {
  wallBody(g, w, h, vgrad(g, -h, 0, SMART.redHi, SMART.red, '#cf2c25'));
  const ch = h * 0.34; comicStrip(g, -w / 2, -ch - 6, w, ch, seed);
  g.fillStyle = 'rgba(60,8,8,0.25)'; g.fillRect(-w / 2, -ch - 9, w, 4);
  let sh = h * 0.3; const max = w - 34; if (signWidth(word, sh) > max) sh *= max / signWidth(word, sh);
  sign(g, word, 0, -ch - 8 - (h - ch - 8) / 2, sh);
  wallFrame(g, w, h);
}
export function wallMural(g: G, w: number, h: number, v: number) {
  wallBody(g, w, h, SMART.white); mural(g, -w / 2, -h, w, h - 6, v);
  // track of spotlights on the top edge
  g.fillStyle = SMART.black; g.fillRect(-w * 0.32, -h - 9, w * 0.64, 4); for (const k of [-0.25, 0, 0.25]) { box(g, w * k - 4, -h - 7, 8, 11, 2, SMART.black, 2); }
  wallFrame(g, w, h);
}
export function wallPlain(g: G, w: number, h: number, seed = 1) { wallBody(g, w, h, vgrad(g, -h, 0, '#ffffff', '#f1ece6')); drops(g, -w / 2 + 10, -h + 6, w - 30, h * 0.6, seed); wallFrame(g, w, h); }
/** Glass wall with a black grid frame and a red room behind it. */
export function wallGlass(g: G, w: number, h: number) {
  wallBody(g, w, h, vgrad(g, -h, 0, '#c9352b', '#a8261f'));
  g.fillStyle = 'rgba(255,214,140,0.9)'; for (let i = 0; i < Math.floor((w - 40) / 46) + 1; i++) { const bx = -w / 2 + 24 + i * 46; glow(g, bx, -h + 26, 20, '255,205,120', 0.5); dot(g, bx, -h + 26, 4, '#ffe2a0'); }
  box(g, -w * 0.3, -h * 0.34, w * 0.42, 8, 2, SMART.wood, 2.5); g.fillStyle = SMART.black; g.fillRect(-w * 0.27, -h * 0.28, 5, h * 0.28); g.fillRect(w * 0.06, -h * 0.28, 5, h * 0.28); chairBack(g, -w * 0.08, -6, 0.86);
  g.fillStyle = 'rgba(200,232,242,0.30)'; g.fillRect(-w / 2, -h, w, h);
  g.fillStyle = 'rgba(255,255,255,0.28)'; for (const k of [-0.3, 0.16]) poly(g, [w * k, 0, w * k + 26, 0, w * k + 26 + h * 0.4, -h, w * k + h * 0.4, -h], 'rgba(255,255,255,0.20)');
  const n = Math.max(2, Math.round(w / 52)); g.strokeStyle = SMART.blackLo; g.lineWidth = 6; g.beginPath(); for (let i = 1; i < n; i++) { const px = -w / 2 + (i * w) / n; g.moveTo(px, -h); g.lineTo(px, 0); } for (const k of [0.34, 0.67]) { g.moveTo(-w / 2, -h * k); g.lineTo(w / 2, -h * k); } g.stroke();
  wallFrame(g, w, h);
}
/** Frosted-glass door with zigzag bands and the room number in a red speech bubble. */
export function wallDoor(g: G, w: number, h: number, num = '101') {
  wallBody(g, w, h, vgrad(g, -h, 0, '#d9dcdf', '#bfc4c8'));
  g.save(); g.beginPath(); g.rect(-w / 2, -h, w, h); g.clip();
  g.strokeStyle = 'rgba(120,124,130,0.55)'; g.lineWidth = 11; g.lineJoin = 'miter';
  for (const o of [0, 58, 116]) { g.beginPath(); g.moveTo(-w / 2 - 10, -h + 26 + o); g.lineTo(-w * 0.12, -h + 52 + o); g.lineTo(w * 0.12, -h + 22 + o); g.lineTo(w / 2 + 10, -h + 48 + o); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.25)'; poly(g, [-w * 0.42, 0, -w * 0.28, 0, w * 0.02, -h, -w * 0.12, -h], 'rgba(255,255,255,0.28)');
  g.restore();
  const dw = Math.min(74, w * 0.5); g.strokeStyle = '#f6f4f1'; g.lineWidth = 6; g.strokeRect(-dw / 2, -h + 14, dw, h - 18); g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(-dw / 2 - 3, -h + 11, dw + 6, h - 13); g.strokeRect(-dw / 2 + 3, -h + 17, dw - 6, h - 24);
  box(g, dw / 2 - 15, -h * 0.44, 6, 20, 3, '#f0eeea', 2);
  g.save(); g.translate(0, -h * 0.72); g.beginPath(); g.ellipse(0, 0, 23, 14, 0, 0, TAU); g.moveTo(4, 12); g.lineTo(12, 23); g.lineTo(14, 9); g.fillStyle = SMART.red; g.fill(); ink(g, 2.6); g.fill(); sign(g, num, 0, 0, 13, '#fff', { weight: 2.6 }); g.restore();
  wallFrame(g, w, h);
}
/** The street front: grey metal mesh framed by red steel beams, a black band and a raised word. */
export function facade(g: G, w: number, h: number, word = '', v = 0) {
  g.fillStyle = vgrad(g, -h, 0, '#b3bac0', '#7f878e'); g.fillRect(-w / 2, -h, w, h);
  g.save(); g.beginPath(); g.rect(-w / 2, -h, w, h); g.clip();
  g.strokeStyle = 'rgba(70,78,86,0.35)'; g.lineWidth = 1.4; g.beginPath(); for (let d = -w / 2 - h; d < w / 2; d += 9) { g.moveTo(d, 0); g.lineTo(d + h, -h); g.moveTo(d, -h); g.lineTo(d + h, 0); } g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.16)'; for (let i = 0; i < 3; i++) poly(g, [-w / 2 + (i * w) / 3 + 20, 0, -w / 2 + (i * w) / 3 + 50, 0, -w / 2 + (i * w) / 3 + 50 + h * 0.5, -h, -w / 2 + (i * w) / 3 + 20 + h * 0.5, -h], 'rgba(255,255,255,0.14)');
  g.restore();
  const band = h * 0.3; g.fillStyle = vgrad(g, -band, 0, '#38333a', '#1d1a1d'); g.fillRect(-w / 2, -band, w, band);
  if (v % 2) { for (let i = 0; i < 3; i++) { const px = -w / 2 + ((i + 0.5) * w) / 3; box(g, px - w * 0.12, -band + 5, w * 0.24, band - 6, 3, vgrad(g, -band, 0, '#ffe6ae', '#f0b968'), 3); g.strokeStyle = SMART.blackLo; g.lineWidth = 3; g.beginPath(); g.moveTo(px, -band + 5); g.lineTo(px, 0); g.stroke(); } }
  // beams
  const beam = (x0: number, y0: number, x1: number, y1: number, t: number) => { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(a); g.fillStyle = SMART.red; g.fillRect(0, -t / 2, L, t); g.fillStyle = SMART.redHi; g.fillRect(0, -t / 2, L, t * 0.28); g.fillStyle = SMART.redLo; g.fillRect(0, t * 0.26, L, t * 0.24); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(0, -t / 2, L, t); g.restore(); };
  beam(-w / 2, -h + 7, w / 2, -h + 7, 14); beam(-w / 2, -band, w / 2, -band, 11); beam(-w / 2 + 7, 0, -w / 2 + 7, -h, 14);
  if (v % 3 === 1 && !word) { beam(-w / 2 + 14, -band - 5, -w * 0.12, -h + 13, 8); }
  if (word) { let sh = (h - band) * 0.46; const max = w - 60; if (signWidth(word, sh) > max) sh *= max / signWidth(word, sh); sign(g, word, 8, -band - (h - band) / 2 + 2, sh, '#fbf9f6', { shadow: 'rgba(25,28,32,0.65)', weight: 3 }); }
  g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(-w / 2, -h, w, h);
}

/* ------------------------------------------------------------ furniture */
function chairBack(g: G, x: number, y: number, s = 1) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.strokeStyle = SMART.blackLo; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, -22); g.lineTo(-17, 0); g.moveTo(14, -22); g.lineTo(17, 0); g.stroke();
  g.beginPath(); g.ellipse(0, -23, 19, 7, 0, 0, TAU); g.fillStyle = SMART.red; g.fill(); ink(g, 3);
  rr(g, -17, -52, 34, 27, 7); g.fillStyle = 'rgba(58,53,58,0.92)'; g.fill(); ink(g, 4, SMART.blackLo);
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1.2; g.beginPath(); for (let i = -12; i <= 12; i += 5) { g.moveTo(i, -49); g.lineTo(i, -28); } for (let i = -46; i < -28; i += 5) { g.moveTo(-14, i); g.lineTo(14, i); } g.stroke();
  g.restore();
}
/** Study chair seen from behind. */
export const chair = (g: G, s = 1) => { g.fillStyle = 'rgba(20,24,20,0.2)'; g.beginPath(); g.ellipse(2, 0, 21 * s, 6 * s, 0, 0, TAU); g.fill(); chairBack(g, 0, 0, s); };

/** A row of n study booths (white desk, light-wood dividers, comic panel, black-and-red chairs). */
export function booths(g: G, n: number, seed = 1) {
  const U = 72, w = n * U, x0 = -w / 2;
  g.fillStyle = 'rgba(20,24,20,0.20)'; g.beginPath(); g.ellipse(3, 2, w / 2 + 8, 11, 0, 0, TAU); g.fill();
  comicStrip(g, x0, -88, w, 88, seed); g.strokeStyle = INK; g.lineWidth = 3.5; g.strokeRect(x0, -88, w, 88);
  g.fillStyle = '#f6f1ea'; g.fillRect(x0, -95, w, 8); g.strokeRect(x0, -95, w, 8);
  poly(g, [x0 - 3, -40, x0 + w + 3, -40, x0 + w + 3, -52, x0 - 3, -52], '#ffffff'); g.fillStyle = '#dcd5cc'; g.fillRect(x0 - 3, -40, w + 6, 6); g.strokeRect(x0 - 3, -52, w + 6, 18);
  const R = rng(seed + 9);
  for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * U, k = Math.floor(R() * 4); if (k === 0) { box(g, cx - 12, -58, 24, 7, 2, SMART.petrol, 2); box(g, cx - 10, -64, 22, 7, 2, '#ffd257', 2); } else if (k === 1) { box(g, cx - 13, -69, 26, 17, 2, SMART.black, 2); box(g, cx - 10, -66, 20, 11, 1, '#9be0ff', 0); } else if (k === 2) { dot(g, cx - 5, -55, 5, SMART.red); box(g, cx + 2, -54, 15, 4, 1, '#fff', 1.6); } }
  for (let i = 0; i <= n; i++) { const x = x0 + i * U; g.beginPath(); g.moveTo(x - 3.5, -4); g.lineTo(x - 3.5, -78); g.quadraticCurveTo(x - 3.5, -84, x, -84); g.quadraticCurveTo(x + 3.5, -84, x + 3.5, -78); g.lineTo(x + 3.5, -4); g.closePath(); g.fillStyle = SMART.wood; g.fill(); ink(g, 3); g.fillStyle = SMART.woodHi; g.fillRect(x - 2, -78, 1.8, 70); }
  for (let i = 0; i < n; i++) chairBack(g, x0 + (i + 0.5) * U, 6, 0.92);
}

/** Black padded armchair with a red writing tray. face: 1 looks right, −1 left. */
export function armchair(g: G, face: 1 | -1 = 1) {
  g.fillStyle = 'rgba(20,24,20,0.22)'; g.beginPath(); g.ellipse(2, 1, 40, 10, 0, 0, TAU); g.fill();
  g.save(); g.scale(face, 1);
  box(g, -34, -74, 24, 66, 8, vgrad(g, -74, -8, SMART.blackHi, SMART.black)); g.fillStyle = 'rgba(255,255,255,0.10)'; rr(g, -30, -70, 7, 54, 3); g.fill();
  box(g, -30, -34, 58, 28, 6, SMART.black); box(g, -26, -42, 52, 14, 6, SMART.blackHi);
  box(g, -32, -44, 60, 15, 7, vgrad(g, -44, -29, '#4d474c', '#332f33')); dot(g, 17, -38, 4.4, SMART.blackLo); dot(g, 17, -39, 2.2, '#6a6368');
  g.fillStyle = SMART.blackLo; g.fillRect(-24, -7, 7, 7); g.fillRect(16, -7, 7, 7);
  // tray on its arm
  g.strokeStyle = SMART.greyLo; g.lineWidth = 4; g.beginPath(); g.moveTo(20, -38); g.lineTo(24, -55); g.stroke();
  poly(g, [-4, -52, 30, -58, 44, -52, 40, -46, 8, -42], SMART.red, 3.2); poly(g, [2, -51.5, 29, -56, 36, -53, 10, -48], SMART.redHi);
  g.restore();
}

/** Wide black sofa seen from behind (cinema room). */
export function sofa(g: G, n = 3) {
  const w = n * 46 + 24;
  g.fillStyle = 'rgba(20,24,20,0.22)'; g.beginPath(); g.ellipse(2, 1, w / 2 + 6, 10, 0, 0, TAU); g.fill();
  box(g, -w / 2, -40, w, 38, 9, SMART.black);
  for (let i = 0; i < n; i++) box(g, -w / 2 + 12 + i * 46, -56, 46, 44, 9, vgrad(g, -56, -12, SMART.blackHi, SMART.black), 3);
  g.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < n; i++) { rr(g, -w / 2 + 18 + i * 46, -52, 34, 7, 3); g.fill(); }
}

/** Big screen on a black wheeled stand, with a lesson on it. */
export function screen(g: G, word = 'HELLO!', v = 0, w = 150) {
  const h = w * 0.58, top = -h - 58;
  g.fillStyle = 'rgba(20,24,20,0.22)'; g.beginPath(); g.ellipse(2, 0, 50, 10, 0, 0, TAU); g.fill();
  g.strokeStyle = SMART.blackLo; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, -h * 0.4 - 50); g.lineTo(-24, -4); g.moveTo(20, -h * 0.4 - 50); g.lineTo(24, -4); g.stroke();
  box(g, -34, -30, 68, 7, 3, SMART.black, 3); box(g, -42, -10, 84, 8, 4, SMART.black, 3); for (const x of [-36, 36]) dot(g, x, 0, 4.5, SMART.blackLo);
  box(g, -w / 2, top, w, h, 6, SMART.blackLo, 4);
  g.save(); rr(g, -w / 2 + 6, top + 6, w - 12, h - 12, 3); g.clip();
  const c = [['#ff6a55', '#b3201c'], ['#4d8dab', '#1f4558'], ['#b8c653', '#5f6b1c'], ['#7a5be0', '#35217e']][v % 4];
  const gr = g.createLinearGradient(-w / 2, top, w / 2, top + h); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]); g.fillStyle = gr; g.fillRect(-w / 2, top, w, h);
  g.fillStyle = 'rgba(255,255,255,0.14)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-w * 0.34 + i * w * 0.34, top + h * (0.95 - (i % 2) * 0.1), w * 0.16, 0, TAU); g.fill(); }
  let sh = h * 0.27; const max = w - 40; if (signWidth(word, sh) > max) sh *= max / signWidth(word, sh); sign(g, word, 0, top + h * 0.42, sh, '#fff', { shadow: 'rgba(0,0,0,0.25)' });
  g.fillStyle = 'rgba(255,255,255,0.75)'; for (const [k, l] of [[0.68, 0.5], [0.78, 0.34]]) { rr(g, (-w * l) / 2, top + h * k, w * l, 4, 2); g.fill(); }
  poly(g, [-w * 0.42, top, -w * 0.2, top, -w * 0.42, top + h, -w * 0.62, top + h], 'rgba(255,255,255,0.13)');
  g.restore();
}

/** Cube seats; `back` adds the tall red backrest between them. */
export function pouf(g: G, color: 0 | 1 | 2, s = 1) {
  const [c, hi, lo] = [[SMART.red, SMART.redHi, SMART.redLo], [SMART.petrol, SMART.petrolHi, SMART.petrolLo], [SMART.olive, SMART.oliveHi, SMART.oliveLo]][color];
  g.save(); g.scale(s, s); g.fillStyle = 'rgba(20,24,20,0.22)'; g.beginPath(); g.ellipse(3, 0, 27, 8, 0, 0, TAU); g.fill();
  box(g, -22, -30, 44, 31, 4, vgrad(g, -30, 1, c, lo)); poly(g, [-22, -29, -15, -43, 21, -43, 22, -29], hi, 3.5); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.6; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(-15, -32); g.lineTo(17, -32); g.stroke(); g.setLineDash([]); g.restore();
}
export function poufs(g: G) {
  g.save(); g.translate(-46, -10); pouf(g, 2); g.restore(); g.save(); g.translate(40, -12); pouf(g, 0); g.restore();
  g.fillStyle = 'rgba(20,24,20,0.2)'; g.beginPath(); g.ellipse(2, 0, 30, 8, 0, 0, TAU); g.fill();
  box(g, -13, -84, 26, 84, 5, vgrad(g, -84, 0, SMART.redHi, SMART.red, SMART.redLo)); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(-8, -80, 5, 74);
  g.save(); g.translate(-36, 9); pouf(g, 1); g.restore(); g.save(); g.translate(38, 11); pouf(g, 2); g.restore();
}

/** Reception desk: white counter with a wood front and a red stripe. */
export function counter(g: G, w = 170) {
  g.fillStyle = 'rgba(20,24,20,0.2)'; g.beginPath(); g.ellipse(3, 1, w / 2 + 8, 11, 0, 0, TAU); g.fill();
  box(g, -w / 2, -58, w, 58, 6, vgrad(g, -58, 0, SMART.woodHi, SMART.wood)); g.strokeStyle = 'rgba(150,105,60,0.35)'; g.lineWidth = 2; g.beginPath(); for (let x = -w / 2 + 14; x < w / 2; x += 14) { g.moveTo(x, -52); g.lineTo(x, -4); } g.stroke();
  poly(g, [-w / 2 + 3, -40, w / 2 - 3, -26, w / 2 - 3, -12, -w / 2 + 3, -26], SMART.red); box(g, -w / 2 - 5, -72, w + 10, 16, 6, '#ffffff');
  box(g, -w * 0.3, -104, 44, 30, 3, SMART.black); g.fillStyle = '#9be0ff'; g.fillRect(-w * 0.3 + 4, -100, 36, 21); box(g, w * 0.16, -82, 26, 9, 2, SMART.petrol, 2.4); box(g, w * 0.17, -90, 23, 8, 2, '#ffd257', 2.4);
  g.save(); g.translate(w * 0.4, -72); planter(g, 0.4); g.restore();
}

/** Black planter with big split leaves. */
export function planter(g: G, s = 1) {
  g.save(); g.scale(s, s); g.fillStyle = 'rgba(20,24,20,0.22)'; g.beginPath(); g.ellipse(3, 1, 27, 8, 0, 0, TAU); g.fill();
  const leaf = (x: number, y: number, a: number, k: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.strokeStyle = SMART.leafLo; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 34); g.quadraticCurveTo(-3, 10, 0, 0); g.stroke(); g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-24, 6, -24, -22, 0, -36); g.bezierCurveTo(24, -22, 24, 6, 0, 6); g.fillStyle = c; g.fill(); ink(g, 3 / k); g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -28); g.moveTo(0, -6); g.lineTo(-10, -13); g.moveTo(0, -6); g.lineTo(10, -13); g.moveTo(0, -16); g.lineTo(-8, -22); g.moveTo(0, -16); g.lineTo(8, -22); g.stroke(); g.restore(); };
  leaf(-14, -62, -0.75, 0.8, SMART.leafLo); leaf(15, -62, 0.75, 0.8, SMART.leafLo); leaf(-8, -74, -0.3, 0.95, SMART.leaf); leaf(10, -76, 0.35, 0.95, SMART.leaf); leaf(1, -86, 0.02, 1, SMART.leafHi);
  poly(g, [-21, -34, 21, -34, 16, 0, -16, 0], vgrad(g, -34, 0, SMART.blackHi, SMART.blackLo), 3.5); box(g, -24, -40, 48, 10, 3, SMART.black, 3.2); g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(-13, -28, 5, 24); g.restore();
}

/** Low shelf full of books. */
export function shelf(g: G, w = 120, seed = 1) {
  g.fillStyle = 'rgba(20,24,20,0.2)'; g.beginPath(); g.ellipse(3, 1, w / 2 + 6, 10, 0, 0, TAU); g.fill();
  box(g, -w / 2, -86, w, 86, 4, SMART.wood); g.fillStyle = '#8d6a45'; g.fillRect(-w / 2 + 6, -79, w - 12, 33); g.fillRect(-w / 2 + 6, -41, w - 12, 34);
  const R = rng(seed), cols = [SMART.red, SMART.petrol, SMART.olive, '#ffd257', '#f4efe8', SMART.black, SMART.blue];
  for (const by of [-46, -7]) { let x = -w / 2 + 9; while (x < w / 2 - 14) { const bw = 6 + R() * 7, bh = 20 + R() * 10; if (R() < 0.12) { x += 10; continue; } g.fillStyle = cols[Math.floor(R() * cols.length)]; g.fillRect(x, by - bh, bw, bh); g.strokeStyle = INK; g.lineWidth = 1.8; g.strokeRect(x, by - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 1.6, by - bh + 5, bw - 3, 2); x += bw + 0.6; } }
}

/** Street-front steel post in red (replaces a fence post line): horizontal railing of `w`. */
export function railing(g: G, w: number) {
  box(g, -w / 2, -40, w, 9, 3, vgrad(g, -40, -31, SMART.redHi, SMART.redLo), 3); box(g, -w / 2, -20, w, 7, 3, SMART.red, 3);
  for (const x of [-w / 2 + 4, w / 2 - 12]) box(g, x, -46, 9, 48, 3, SMART.black, 3);
}

/* -------------------------------------------------------------- ceilings */
/** Warm bulb on a cable of length `len` hanging from (x, 0). `globe`: 0 clear bulb, 1 white, 2 amber. */
export function lamp(g: G, x: number, len: number, globe: 0 | 1 | 2 = 0, s = 1) {
  g.strokeStyle = SMART.blackLo; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, len); g.stroke();
  const r = (globe ? 15 : 10) * s; glow(g, x, len + r, r * 4, '255,205,120', 0.42);
  box(g, x - 4 * s, len - 4, 8 * s, 8, 2, SMART.black, 2);
  dot(g, x, len + r, r, globe === 1 ? '#fff6e0' : globe === 2 ? '#f29a4a' : 'rgba(255,226,160,0.85)'); g.beginPath(); g.arc(x, len + r, r, 0, TAU); ink(g, 2.4);
  if (!globe) { g.strokeStyle = '#ff9a2e'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x - 3, len + r + 3); g.lineTo(x - 1, len + r - 4); g.lineTo(x + 1, len + r + 3); g.lineTo(x + 3, len + r - 4); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(x - r * 0.35, len + r * 0.6, r * 0.22, r * 0.34, 0.4, 0, TAU); g.fill();
}
/** Black slatted ceiling with hanging vines and bulbs; its underside is at y = 0. */
export function plantCeiling(g: G, x: number, w: number, seed = 1, o: { bulbs?: boolean; drop?: number } = {}) {
  const R = rng(seed), drop = o.drop ?? 60;
  g.fillStyle = SMART.blackLo; g.fillRect(x, -16, w, 16); g.fillStyle = SMART.blackHi; for (let q = x + 4; q < x + w - 6; q += 15) g.fillRect(q, -14, 8, 12); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(x, -16, w, 16);
  for (let q = x + 8; q < x + w; q += 11 + R() * 15) {
    const L = drop * (0.25 + R() * 0.9), sway = (R() - 0.5) * 14; g.strokeStyle = SMART.leafLo; g.lineWidth = 2; g.beginPath(); g.moveTo(q, 0); g.quadraticCurveTo(q + sway, L * 0.5, q + sway * 0.6, L); g.stroke();
    for (let t = 0.12; t <= 1; t += 9 / Math.max(18, L)) { const px = q + sway * (2 * t * (1 - t) + 0.6 * t * t), py = L * t, sd = R() < 0.5 ? -1 : 1; g.save(); g.translate(px, py); g.rotate(sd * (0.6 + R() * 0.7)); g.fillStyle = [SMART.leaf, SMART.leafHi, SMART.leafLo][Math.floor(R() * 3)]; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(7, -4, 7, 7, 0, 11); g.bezierCurveTo(-7, 7, -7, -4, 0, 0); g.fill(); g.strokeStyle = 'rgba(24,50,20,0.55)'; g.lineWidth = 1.2; g.stroke(); g.restore(); }
  }
  if (o.bulbs !== false) for (let q = x + 26; q < x + w - 16; q += 46 + R() * 34) lamp(g, q, 14 + R() * drop * 0.7, R() < 0.2 ? 1 : R() < 0.25 ? 2 : 0, 0.8);
}
/** Dark ceiling line with white light tubes at different angles below it. */
export function tubes(g: G, x: number, w: number, seed = 1) {
  const R = rng(seed);
  for (let q = x + 40; q < x + w - 30; q += 74 + R() * 50) { const L = 40 + R() * 44, a = (R() - 0.5) * 0.7, y = 16 + R() * 26; g.strokeStyle = SMART.blackLo; g.lineWidth = 1.6; g.beginPath(); g.moveTo(q - L * 0.4, 0); g.lineTo(q - L * 0.4, y - Math.sin(a) * L * 0.4); g.moveTo(q + L * 0.4, 0); g.lineTo(q + L * 0.4, y + Math.sin(a) * L * 0.4); g.stroke(); g.save(); g.translate(q, y); g.rotate(a); glow(g, 0, 2, L * 0.8, '255,255,255', 0.35); box(g, -L / 2, -5, L, 6, 2, SMART.blackLo, 0); box(g, -L / 2 + 2, 0, L - 4, 5, 2.5, '#ffffff', 0); g.restore(); }
}
