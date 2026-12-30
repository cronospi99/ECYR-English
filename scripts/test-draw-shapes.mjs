#!/usr/bin/env node
/**
 * Formas de You Draw y Pass the Doodle: la geometría (tamaño, toque, ajuste) y su viaje por la red en You Draw
 * (en vivo, quien entra tarde, deshacer y un proyector que se abrió antes de que existieran). Sin navegador.
 *   node scripts/test-draw-shapes.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSrc } from './load-src.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = await openSrc(ROOT);
const { QUICK_SHAPES, isOpenShape, shapePoints, snapEnd, tapShape } = await src.load('src/components/draw/quickShapes.ts');
const { YdHost, YdClient, SHEETS, INK_W: W, INK_H: H, inkW, inkTool, inkSize } = await src.load('src/features/youdraw/game.ts');

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, m, ms = 5000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) { ok(false, `no llegó: ${m}`); return false; } await sleep(15); } return true; };
const box = (p) => { const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };

function geometry() {
  const corners = [[{ x: 200, y: 100 }, { x: 700, y: 500 }], [{ x: 700, y: 500 }, { x: 200, y: 100 }], [{ x: 200, y: 500 }, { x: 700, y: 100 }]];
  for (const s of QUICK_SHAPES) {
    for (const [a, b] of corners) {
      const p = shapePoints(s, a, b, 9);
      ok(p.length % 2 === 0 && p.length <= 200 && p.every((v) => Number.isInteger(s === 'ellipse' ? Math.round(v * 1e6) / 1e5 : v)) && JSON.stringify(p).length < 1400, `${s}: puntos cortos y pocos (${p.length / 2})`);
      if (s !== 'arrow') ok(box(p).every((v, i) => Math.abs(v - [200, 100, 700, 500][i]) <= 1), `${s}: llena justo lo que se arrastró (${box(p)})`);
      if (!isOpenShape(s)) ok(p[0] === p.at(-2) && p[1] === p.at(-1), `${s}: cerrada, el balde no se sale`);
    }
    for (const at of [{ x: 500, y: 375 }, { x: 0, y: 0 }, { x: W, y: H }, { x: 990, y: 10 }]) {
      const p = shapePoints(s, ...tapShape(s, at, W, H), 9), [x0, y0, x1, y1] = box(p);
      ok(x1 - x0 >= 170 && x0 >= 0 && x1 <= W, `${s}: un toque en ${at.x},${at.y} pone una forma entera (${box(p)})`);
      if (!isOpenShape(s)) ok(y0 >= 0 && y1 <= H && Math.abs(x1 - x0 - (y1 - y0)) <= 1, `${s}: y proporcionada`);
    }
    const e = snapEnd(s, { x: 900, y: 700 }, { x: 4000, y: 9000 }, W, H); ok(e.x <= W && e.y <= H, `${s}: no se sale de la hoja`);
  }
  const a = { x: 100, y: 100 }, at = (s, x, y) => { const e = snapEnd(s, a, { x, y }, W, H); return `${e.x},${e.y}`; };
  ok(at('ellipse', 400, 385) === '385,385', 'casi redondo: círculo perfecto'); ok(at('rect', 400, 250) === '400,250', 'un rectángulo sigue siendo rectángulo');
  ok(at('line', 500, 112) === '500,100' && at('line', 108, 600) === '100,600', 'casi recta: queda recta'); ok(at('arrow', 400, 395) === '395,395', 'casi a 45°: queda a 45°'); ok(at('line', 500, 240) === '500,240', 'una diagonal cualquiera no se toca');
  ok(shapePoints('ellipse', a, a, 9).every(Number.isFinite) && shapePoints('arrow', a, a, 9).every(Number.isFinite), 'sin tamaño no falla');
  ok(inkTool(inkW(2, 'solid')) === 'solid' && inkSize(inkW(2, 'solid')) === 2 && inkW(3, 'stamp') === 23 && inkW(1, 'pencil') === 1, 'los dibujos de antes se leen igual');
}

async function live() {
  const c = 'DEMO777', h = new YdHost(c), ps = ['Ana', 'Beto'].map((n) => new YdClient(c, 'p' + n.toLowerCase(), n, 1));
  await until(() => h.list.length === 2, 'dos en la sala');
  h.start(); await until(() => h.phase === 'spin', 'ruleta'); h.endsAt = Date.now(); await until(() => h.phase === 'choose', 'elegir'); h.endsAt = Date.now(); await until(() => h.phase === 'draw', 'dibujar');
  const D = ps.find((p) => p.peer === h.drawer), G = ps.find((p) => p !== D);
  await until(() => D.drawing && G.st?.ph === 'draw', 'empieza el dibujo');
  ok(D.st.solid === true, 'el proyector dice que entiende formas rellenas');
  const same = (x) => JSON.stringify(x.ink.strokes.map(({ id, c: k, w, p }) => [id, k, w, p]));
  D.draw(1, 0, 1, [10, 10]); D.draw(1, 0, 1, [40, 40, 90, 60]); // trazo libre
  QUICK_SHAPES.forEach((s, i) => D.draw(10 + i, i, inkW(i % 4, 'pencil'), shapePoints(s, { x: 100 + i * 90, y: 100 }, { x: 300 + i * 90, y: 260 }, 9)));
  D.draw(30, 3, inkW(1, 'solid'), shapePoints('star', { x: 300, y: 300 }, { x: 700, y: 700 }, 9));
  await until(() => h.ink.strokes.length === 8 && G.ink.strokes.length === 8, 'llegan las formas');
  ok(same(D) === same(h) && same(D) === same(G), 'el mismo dibujo en el dibujante, el proyector y quien adivina');
  D.undo(); await until(() => G.ink.strokes.length === 7, 'deshacer'); ok(same(D) === same(G) && same(D) === same(h), 'deshacer quita la forma entera, de una vez');
  D.draw(31, 5, inkW(1, 'solid'), shapePoints('ellipse', { x: 50, y: 50 }, { x: 900, y: 700 }, 9));
  const late = new YdClient(c, 'plate', 'Caro', 1); await until(() => late.ink.strokes.length === 8, 'quien entra tarde');
  ok(same(late) === same(D), 'quien entra tarde ve las mismas formas');
  // un proyector abierto antes de este cambio: no anuncia el relleno y solo acepta los trazos de siempre (w < 24)
  ok(D.ink.strokes.filter((s) => inkTool(s.w) === 'pencil').every((s) => s.w < 4), 'las formas con borde viajan como lápiz: las entiende cualquier versión');
  const pub = h.pub.bind(h); h.pub = () => { const p = pub(); delete p.solid; return p; }; h.bump(); await until(() => !D.st.solid, 'proyector viejo'); ok(!D.st.solid, 'con un proyector viejo no se ofrece el relleno');
  for (const bad of [[1, 0, 28, [1, 1]], [1, 0, -1, [1, 1]], [1, 99, 24, [1, 1]], [1, 0, 24, [1]]]) D.relay.send({ k: 'ink', o: [bad] }, 'host');
  await sleep(200); ok(h.ink.strokes.length === 8, 'lo mal formado se sigue rechazando');
  // la hoja: la elige el celular de quien dibuja, solo con el papel en blanco
  const st = (p) => p.st.sheet;
  ok(h.sheet === 0 && st(G) === 0 && D.sheet === 0, 'sin celular, la hoja de siempre');
  D.setSheet(1); await sleep(150); ok(h.sheet === 0 && D.sheet === 0, 'con algo dibujado la hoja no cambia');
  D.clearInk(); D.setSheet(1); ok(D.sheet === 1, 'quien dibuja la ve al instante'); D.draw(40, 0, 1, [300, 20, 320, 700]);
  await until(() => h.sheet === 1 && G.sheet === 1 && G.ink.strokes.length === 1, 'hoja nueva en todas'); ok(D.sheet === 1, 'borrar, girar y dibujar llega en orden');
  G.relay.send({ k: 'sheet', i: 2 }, 'host'); D.relay.send({ k: 'sheet', i: 2 }, 'host'); D.relay.send({ k: 'sheet', i: 9 }, 'host'); await sleep(200); ok(h.sheet === 1, 'nadie la cambia con el dibujo empezado');
  const back = new YdClient(c, D.peer, 'Ana', 1); await until(() => back.ink.strokes.length === 1, 'quien dibuja recarga'); back.setSheet(2); ok(back.sheet === 1, 'al volver sigue en su hoja'); back.close();
  for (const [x, y, w, k] of SHEETS) ok(x >= 0 && y >= 0 && x + w <= W && y + k <= H, 'cada hoja cabe en el espacio del dibujo: una versión sin recargar lo ve entero');
  // proyector que no sabe de hojas
  { const q = h.pub; h.pub = () => { const p = q(); delete p.sheet; return p; }; h.bump(); await until(() => st(G) === undefined, 'proyector sin hojas'); ok(G.sheet === 0, 'con un proyector viejo, la hoja de siempre'); G.setSheet(1); ok(G.sheet === 0, 'y no se le pide otra'); h.pub = q; }
  [...ps, late].forEach((p) => p.close()); h.close();
}

geometry();
await live().catch((e) => { fail++; console.log('  FAIL', e.stack); });
console.log(`Formas en los juegos de dibujo: ${pass} bien, ${fail} mal`);
await src.close();
process.exit(fail ? 1 : 0);
