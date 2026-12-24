// @ts-nocheck
// Gestor de sprites: carga los recortes del atlas del profe y crea billboards 3D.
import * as THREE from 'three';

import { isCharacter, makeCharacter, portraitURL, renderPortraits } from '../characters';

// Art kept from the first version of the game: effects, icons and props.
const NAMES = [
  'fx_ice', 'fx_gas', 'fx_boom', 'fx_fire', 'coin', 'diamond', 'chest', 'star',
  'icon_book', 'icon_vocab', 'icon_listen', 'icon_write', 'icon_speak', 'icon_think',
  'prop_fence', 'part_purple', 'part_gold', 'part_green', 'part_orange',
];

const cache = {}; // name -> { tex, aspect }
const drawnURL = {}; // name -> data URL of the sprites drawn in code
let shadowTex = null;

/* ---------- Sprites drawn in code: projectiles, the idea bulb and the title ---------- */
const DRAW = {
  fx_idea(x) {            // the game's currency: a bright idea
    const g = x.createRadialGradient(64, 54, 4, 64, 54, 60); g.addColorStop(0, 'rgba(255,240,150,.95)'); g.addColorStop(1, 'rgba(255,220,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.fillStyle = '#ffd83d'; x.strokeStyle = '#a86a00'; x.lineWidth = 5;
    x.beginPath(); x.arc(64, 52, 32, Math.PI * 0.82, Math.PI * 2.18); x.lineTo(76, 92); x.lineTo(52, 92); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#fff8c8'; x.beginPath(); x.ellipse(52, 40, 9, 13, -0.5, 0, 7); x.fill();
    x.fillStyle = '#7a8296'; x.strokeStyle = '#3a4050'; x.lineWidth = 4;
    x.beginPath(); x.roundRect(51, 92, 26, 20, 5); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(52, 100); x.lineTo(76, 100); x.moveTo(52, 106); x.lineTo(76, 106); x.stroke();
  },
  fx_chalk(x) { stick(x, '#ffffff', '#c8d0dc', 22); },
  fx_marker(x) { stick(x, '#e5484d', '#7a1a1e', 26, '#1c1a22'); },
  fx_hl(x) { stick(x, '#f6ff4a', '#8a9000', 28, '#1c1a22'); },
  fx_bolt(x) { glowBar(x, '#5cf2ff', 14); },
  fx_tack(x) { glowBar(x, '#ffd86a', 10); },
  fx_plane(x) {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#7a86a0'; x.lineWidth = 5; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(118, 64); x.lineTo(12, 26); x.lineTo(40, 64); x.lineTo(12, 102); x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(118, 64); x.lineTo(40, 64); x.stroke();
  },
  fx_beam(x) { glowBar(x, '#fff3b0', 22); },
  fx_paper(x) {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#9aa4b8'; x.lineWidth = 5; x.lineJoin = 'round';
    x.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = 44 + (i % 2 ? -9 : 6); x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.closePath(); x.fill(); x.stroke();
    x.beginPath(); x.moveTo(40, 50); x.lineTo(70, 66); x.lineTo(58, 92); x.moveTo(70, 66); x.lineTo(96, 52); x.stroke();
  },
  fx_arepa(x) {
    x.fillStyle = '#f4d27a'; x.strokeStyle = '#a8742a'; x.lineWidth = 6;
    x.beginPath(); x.ellipse(64, 64, 50, 44, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#c98a3a'; for (const [a, b, r] of [[48, 52, 9], [78, 70, 12], [66, 44, 6], [44, 78, 7], [88, 46, 5]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.6)'; for (const sx of [44, 64, 84]) { x.beginPath(); x.ellipse(sx, 16, 4, 12, 0.3, 0, 7); x.fill(); }
  },
  fx_ball(x) {
    x.fillStyle = '#ffffff'; x.strokeStyle = '#3a4050'; x.lineWidth = 5;
    x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fill(); x.stroke();
    x.strokeStyle = '#3d7bd8'; x.lineWidth = 7; x.beginPath(); x.arc(20, 64, 60, -0.9, 0.9); x.stroke();
    x.strokeStyle = '#f2b632'; x.beginPath(); x.arc(108, 64, 60, 2.24, 4.04); x.stroke();
  },
  fx_flask(x) {
    x.fillStyle = 'rgba(200,240,250,.9)'; x.strokeStyle = '#3a6a80'; x.lineWidth = 5; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(52, 14); x.lineTo(76, 14); x.lineTo(76, 48); x.lineTo(108, 104); x.quadraticCurveTo(110, 116, 98, 116); x.lineTo(30, 116); x.quadraticCurveTo(18, 116, 20, 104); x.lineTo(52, 48); x.closePath(); x.fill(); x.stroke();
    x.fillStyle = '#7dff6a'; x.beginPath(); x.moveTo(40, 74); x.lineTo(88, 74); x.lineTo(104, 104); x.quadraticCurveTo(106, 111, 98, 111); x.lineTo(30, 111); x.quadraticCurveTo(22, 111, 24, 104); x.closePath(); x.fill();
    x.fillStyle = '#eaffe6'; for (const [a, b, r] of [[54, 92, 6], [76, 86, 4], [66, 100, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  },
  fx_shh(x) {
    x.lineCap = 'round';
    for (let i = 0; i < 3; i++) { x.strokeStyle = `rgba(${150 + i * 30},${215 + i * 12},255,${0.95 - i * 0.22})`; x.lineWidth = 11 - i * 2; x.beginPath(); x.arc(34 + i * 6, 64, 22 + i * 22, -0.95, 0.95); x.stroke(); }
  },
  fx_binder(x) {
    x.fillStyle = '#2f5fa8'; x.strokeStyle = '#16305a'; x.lineWidth = 6; x.lineJoin = 'round';
    x.beginPath(); x.roundRect(16, 22, 96, 84, 8); x.fill(); x.stroke();
    x.fillStyle = '#f6ecd2'; x.fillRect(30, 30, 76, 68);
    x.fillStyle = '#f2b632'; x.fillRect(44, 44, 48, 10); x.fillStyle = '#9aa4b8'; x.fillRect(44, 64, 48, 5); x.fillRect(44, 76, 34, 5);
    x.fillStyle = '#16305a'; x.fillRect(16, 22, 16, 84);
  },
  fx_wave(x) {
    x.lineCap = 'round';
    for (let i = 0; i < 4; i++) { x.strokeStyle = `rgba(255,${240 - i * 30},${150 - i * 30},${1 - i * 0.2})`; x.lineWidth = 12 - i * 2; x.beginPath(); x.arc(-10 + i * 8, 64, 30 + i * 24, -1.05, 1.05); x.stroke(); }
  },
};
function stick(x, fill, edge, w, tip) {
  x.save(); x.translate(64, 64); x.rotate(-0.25);
  x.fillStyle = fill; x.strokeStyle = edge; x.lineWidth = 5;
  x.beginPath(); x.roundRect(-52, -w / 2, 104, w, w / 2.4); x.fill(); x.stroke();
  if (tip) { x.fillStyle = tip; x.beginPath(); x.roundRect(34, -w / 2 + 3, 22, w - 6, 5); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(-40, -w / 2 + 4, 60, 4);
  x.restore();
}
function glowBar(x, col, w) {
  const g = x.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, col); g.addColorStop(1, '#ffffff');
  x.shadowColor = col; x.shadowBlur = 22; x.fillStyle = g;
  x.beginPath(); x.roundRect(4, 64 - w / 2, 120, w, w / 2); x.fill(); x.fill();
}
const LOGO_FONT = 'Knewave';
// The 3D title that floats over the board in the menu, matching the cover's key art: chunky
// graffiti brush caps (Google's "Knewave") in cold white with a thick black outline, a magenta/cyan
// neon ring around the outline, acid-green slime dripping from the base, a flat cyan neon hexagon
// behind the top word and the tagline on a black neon pill. Free fonts, painted over in code.
function drawLogo() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const x = c.getContext('2d');
  const rnd = (() => { let s = 1337; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineCap = 'round';
  const fit = (txt, fam, size, max) => { x.font = `${size}px ${fam}`; const w = x.measureText(txt).width; return w > max ? size * max / w : size; };
  const BRUSH = `"${LOGO_FONT}", "Permanent Marker", "Impact", sans-serif`;
  const SANS = '"Nunito", "Arial Rounded MT Bold", "Arial Black", sans-serif';

  // flat, wide neon hexagon behind the top word
  {
    x.save(); x.translate(512, 8); x.rotate(-0.06);
    const pts = [[-170, 0], [170, 0], [300, 95], [170, 190], [-170, 190], [-300, 95]];
    const tube = (lw, col, blur) => { x.shadowColor = '#39e6ff'; x.shadowBlur = blur; x.lineWidth = lw; x.strokeStyle = col; x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); x.stroke(); };
    tube(16, 'rgba(57,230,255,.25)', 40); tube(7, '#39e6ff', 26); tube(2.5, '#e6fdff', 8);
    x.restore(); x.shadowBlur = 0;
  }

  const word = (txt, y, size, tilt, drips) => {
    x.save(); x.translate(512, y); x.rotate(tilt);
    x.font = `${size}px ${BRUSH}`;
    const track = -size * 0.035; // letters overlap a little
    const ws = [...txt].map((ch) => x.measureText(ch).width + track);
    const w = ws.reduce((a, b) => a + b, 0);
    const glyphs = [];
    let cx = -w / 2;
    [...txt].forEach((ch, i) => { glyphs.push({ ch, x: cx + ws[i] / 2, y: (rnd() - 0.5) * size * 0.06, r: (rnd() - 0.5) * 0.07 }); cx += ws[i]; });
    const each = (ctx, fn) => glyphs.forEach((g) => { ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.r); fn(g.ch); ctx.restore(); });
    // neon ring around the black outline: magenta below/right, cyan above/left
    x.shadowBlur = 26;
    x.shadowColor = '#ff3df0'; x.lineWidth = size * 0.36; x.strokeStyle = '#ff3df0';
    each(x, (ch) => x.strokeText(ch, 3, 6));
    x.shadowColor = '#39e6ff'; x.lineWidth = size * 0.31; x.strokeStyle = '#39e6ff';
    each(x, (ch) => x.strokeText(ch, -3, -4));
    x.shadowBlur = 0;
    // thick black outline (~12% of the size on each side)
    x.lineWidth = size * 0.25; x.strokeStyle = '#05030a';
    each(x, (ch) => x.strokeText(ch, 0, 0));
    // cold-white paint with a dirty grain, on its own layer so the texture only hits the letters
    const L = document.createElement('canvas'); L.width = 1024; L.height = 512;
    const lx = L.getContext('2d');
    lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.font = x.font;
    lx.translate(512, y); lx.rotate(tilt);
    const g = lx.createLinearGradient(0, -size / 2, 0, size / 2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f1ecff'); g.addColorStop(1, '#b8f1ff');
    lx.fillStyle = g;
    each(lx, (ch) => lx.fillText(ch, 0, 0));
    lx.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 60; i++) {
      const sy = -size * 0.42 + rnd() * size * 0.84, sx = -w / 2 + rnd() * w, len = 14 + rnd() * 60;
      lx.strokeStyle = `rgba(40,30,70,${0.12 + rnd() * 0.2})`; lx.lineWidth = 0.8 + rnd() * 1.8;
      lx.beginPath(); lx.moveTo(sx, sy); lx.lineTo(sx + len, sy + (rnd() - 0.5) * 5); lx.stroke();
    }
    for (let i = 0; i < 140; i++) { lx.fillStyle = `rgba(30,20,60,${0.1 + rnd() * 0.22})`; lx.beginPath(); lx.arc(-w / 2 + rnd() * w, -size / 2 + rnd() * size, rnd() * 2.2 + 0.5, 0, 7); lx.fill(); }
    x.restore();
    x.drawImage(L, 0, 0);
    // acid-green slime dripping off the base
    x.save(); x.translate(512, y); x.rotate(tilt);
    for (let i = 0; i < drips; i++) {
      const dx = -w / 2 + w * (0.04 + rnd() * 0.92), len = size * (0.16 + rnd() * 0.36), dw = size * (0.034 + rnd() * 0.022), y0 = size * 0.4;
      x.fillStyle = i % 2 ? '#a6ff3a' : '#7dff6a'; x.shadowColor = '#a6ff3a'; x.shadowBlur = 12;
      x.beginPath(); x.moveTo(dx - dw, y0 - 8); x.lineTo(dx + dw, y0 - 8); x.lineTo(dx + dw * 0.6, y0 + len); x.arc(dx, y0 + len, dw * 0.7, 0, Math.PI); x.closePath(); x.fill();
      x.beginPath(); x.arc(dx, y0 + len + dw * 2.4 + rnd() * 6, dw * 0.6, 0, Math.PI * 2); x.fill();
      x.shadowBlur = 0;
    }
    x.restore();
  };
  word('LANGUAGE', 128, fit('LANGUAGE', BRUSH, 118, 780), -0.08, 7);
  word('DEFENDERS', 292, fit('DEFENDERS', BRUSH, 170, 930), -0.07, 13);

  // tagline on a black neon pill, tilted like the title
  {
    x.save(); x.translate(512, 456); x.rotate(-0.05);
    x.font = `900 40px ${SANS}`;
    const t = 'LEARN  ·  DEFEND  ·  WIN', w = x.measureText(t).width + 70;
    x.fillStyle = '#05030a';
    x.shadowColor = '#ff3df0'; x.shadowBlur = 16; x.strokeStyle = 'rgba(255,61,240,.8)'; x.lineWidth = 5;
    x.beginPath(); x.roundRect(-w / 2, -28, w, 56, 28); x.fill(); x.stroke();
    x.shadowColor = '#39e6ff'; x.shadowBlur = 14; x.strokeStyle = '#39e6ff'; x.lineWidth = 3;
    x.beginPath(); x.roundRect(-w / 2, -28, w, 56, 28); x.stroke();
    x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.fillText(t, 0, 2);
    x.restore();
  }
  return c;
}
function registerDrawn() {
  for (const name of Object.keys(DRAW)) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    DRAW[name](c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    cache[name] = { tex, aspect: 1 };
    drawnURL[name] = c.toDataURL('image/png');
  }
  const lc = drawLogo();
  const lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 4;
  lt.userData.shared = true;
  cache.logo = { tex: lt, aspect: 2 };
}

export async function preloadSprites() {
  // the title uses the display font: wait for it (briefly) so the texture is drawn with it
  try { await Promise.race([Promise.all([document.fonts.load('900 60px "Luckiest Guy"'), document.fonts.load(`120px "${LOGO_FONT}"`), document.fonts.load('900 40px "Nunito"')]), new Promise(r => setTimeout(r, 2500))]); } catch { /* fallback font */ }
  registerDrawn();
  renderPortraits();
  const loader = new THREE.TextureLoader();
  return Promise.all(NAMES.map(name => new Promise((res) => {
    loader.load(`/defenders/sprites/${name}.webp`, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.userData.shared = true;
      cache[name] = { tex, aspect: tex.image.width / tex.image.height };
      res();
    }, undefined, () => { cache[name] = null; res(); }); // tolerante a faltantes
  })));
}

// Image for the HTML interface: a rendered portrait for characters, a drawn sprite or a file.
export function spriteURL(name) {
  return portraitURL(name) || drawnURL[name] || `/defenders/sprites/${name}.webp`;
}

export function spriteTex(name) { return cache[name] || null; }

function getShadowTex() {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(10,20,5,0.45)');
  g.addColorStop(1, 'rgba(10,20,5,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  shadowTex = new THREE.CanvasTexture(c);
  shadowTex.userData.shared = true;
  return shadowTex;
}

/* ---------- Reuse ----------
   Characters and flashes come and go all the time. Making one builds a material and uploads it, so
   the ones that leave the board wait here and come back as new: nothing is created mid-battle. */
const resting = new Map(); // key -> groups off the board
let lives = 0;
export function take(name, height, shadow = true) {
  const key = `${name}|${height}|${shadow}`;
  const g = resting.get(key)?.pop() || makeBillboard(name, height, { shadow });
  g.userData.key = key;
  g.userData.life = ++lives; // speech bubbles follow one life, not the reused model
  if (g.userData.reset) g.userData.reset();
  else { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.visible = true; g.userData.plane.rotation.z = 0; g.userData.mat.opacity = 1; g.userData.mat.color.set(0xffffff); }
  return g;
}
export function rest(g) {
  g.parent?.remove(g);
  const key = g.userData.key;
  if (!key) return;
  g.userData.key = null; // resting twice would hand the same model to two units
  g.userData.life = 0;
  let list = resting.get(key);
  if (!list) resting.set(key, (list = []));
  if (list.length < 16) { g.userData.key = null; list.push(g); }
}
/** Forget the spare models (their GPU side dies with the renderer). */
export function clearResting() { resting.clear(); }

// Billboard vertical (gira sólo en Y hacia la cámara). userData.plane para animaciones.
// `crop` (0..1) muestra sólo la fracción superior de la textura (p. ej. 0.62 = de la
// cabeza al torso), dejando ver debajo las piernas del cuerpo 3D. `crop = 1` = completo.
export function makeBillboard(name, height, { flip = false, shadow = true, emissive = 0, crop = 1 } = {}) {
  // The cast is real 3D now: same contract (userData.plane / userData.mat) as a billboard.
  if (isCharacter(name)) return makeCharacter(name, height, shadow);
  const g = new THREE.Group();
  const entry = cache[name];
  const aspect = entry ? entry.aspect : 1;
  const mat = new THREE.MeshBasicMaterial({
    map: entry ? entry.tex : null,
    transparent: true,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
    color: 0xffffff,
  });
  if (!entry) mat.color.set(0xff00ff);
  const keep = Math.max(0.05, Math.min(1, crop));
  const planeH = height * keep;
  const geo = new THREE.PlaneGeometry(height * aspect, planeH);
  if (keep < 1) {
    // recorta la parte inferior: los vértices bajos muestrean desde v=1-keep hacia arriba
    const uv = geo.attributes.uv;
    uv.setY(2, 1 - keep); uv.setY(3, 1 - keep);
    uv.needsUpdate = true;
  }
  const plane = new THREE.Mesh(geo, mat);
  // alinea el recorte con la parte alta de la silueta (cabeza arriba, corte a la cadera)
  plane.position.y = height - planeH / 2;
  if (flip) plane.scale.x = -1;
  g.add(plane);
  if (shadow) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(height * aspect * 0.85, height * aspect * 0.5),
      new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    g.add(sh);
  }
  g.userData.plane = plane;
  g.userData.mat = mat;
  g.userData.h = height;
  return g;
}

// Sprite plano siempre de cara a la cámara (para brillos y efectos)
const glowTex = new Map(); // one texture per colour, not one per bulb
export function makeGlowSprite(color = 0xffd870, size = 2) {
  let tex = glowTex.get(color);
  if (!tex) { tex = glowTexture(color); tex.userData.shared = true; glowTex.set(color, tex); }
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}
function glowTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(color);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},0.9)`);
  g.addColorStop(0.4, `rgba(${col.r * 255 | 0},${col.g * 255 | 0},${col.b * 255 | 0},0.25)`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
