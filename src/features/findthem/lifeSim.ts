/**
 * "Vida" de la escena de Find Them!: física ligera en 2,5D que corre sobre el fondo 3D horneado.
 *
 * - Suelo: palomas / gaviotas que caminan y picotean y salen volando al tocar cerca (o cuando pasa la pelota),
 *   y una pelota (fútbol en el parque, de playa en la playa) con gravedad, rebote, fricción y choques con la gente.
 * - Aire: bandadas que cruzan el cielo (boids simples), hojas que caen con viento y aleteo (parque),
 *   globos de helio con empuje y cuerda (festival), confeti al acertar y en el festival.
 * - Un toque en la escena es una onda de choque: empuja la pelota, asusta a los pájaros y sopla las hojas.
 *
 * Es solo decoración: no cambia el juego, no usa la semilla de la ronda (anfitrión y celulares pueden verse distintos)
 * y nunca tapa a la persona que hay que encontrar más de un instante (todo es pequeño y se mueve).
 * Coordenadas en unidades del mundo; `z` es la altura sobre el suelo. Paso fijo de 1/60 s.
 */
import type { Placed } from './layout';
import type { SceneId } from './sceneList';

export const DT = 1 / 60;
const G = 2400; // gravedad (u/s²) a escala 1; se multiplica por la escala de profundidad

type Rng = () => number;

interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; dir: 1 | -1; state: 'walk' | 'peck' | 'fly' | 'land'; t: number; phase: number; tx: number; ty: number }
interface Ball { x: number; y: number; z: number; vx: number; vy: number; vz: number; spin: number; rot: number; idle: number }
interface Flake { x: number; y: number; vx: number; vy: number; rot: number; vr: number; flip: number; vf: number; c: string; life: number; size: number; kind: 'leaf' | 'confetti' }
interface Balloon { x: number; y: number; vx: number; vy: number; c: string; r: number; sway: number; life: number }
interface Flyer { x: number; y: number; vx: number; vy: number; phase: number }

export interface LifeOpts { lite: boolean }

/** Escala de profundidad: altura de una persona en la línea de suelo `gy` (ajuste lineal sobre la gente de la ronda). */
function depthFit(items: Placed[], H: number): (gy: number) => number {
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const p of items) {
    if (p.posture === 'sitting_on') continue;
    const gy = p.y + p.h;
    n++; sx += gy; sy += p.h; sxx += gy * gy; sxy += gy * p.h;
  }
  if (n < 3) return (gy) => (0.2 + 0.25 * (gy / H)) * H * 0.4;
  const d = n * sxx - sx * sx;
  const b = d ? (n * sxy - sx * sy) / d : 0;
  const a = (sy - b * sx) / n;
  return (gy) => Math.max(20, a + b * gy);
}

const LEAF = ['#7fa83a', '#a9b83c', '#d9a62b', '#d97b2b', '#b8562a'];
const CONF = ['#ff4d6d', '#ffd23f', '#3ec1d3', '#7b61ff', '#2ec27e', '#ff8a3d', '#ffffff'];
const BALLOON = ['#ff4d6d', '#ffd23f', '#3ec1d3', '#7b61ff', '#2ec27e', '#ff8a3d'];

export class LifeSim {
  readonly W: number; readonly H: number; readonly scene: SceneId;
  birds: Bird[] = [];
  ball: Ball | null = null;
  flakes: Flake[] = [];
  balloons: Balloon[] = [];
  flock: Flyer[] = [];
  private rng: Rng;
  private hOf: (gy: number) => number;
  /** Pies de la gente (cilindros de choque para la pelota). */
  private feet: { x: number; y: number; r: number }[];
  private gy0: number; private gy1: number;
  private tFlock = 3; private tBalloon = 2; private tConf = 1; private time = 0;
  private lite: boolean;

  constructor(scene: SceneId, W: number, H: number, items: Placed[], opts: LifeOpts, rng: Rng = Math.random) {
    this.scene = scene; this.W = W; this.H = H; this.rng = rng; this.lite = opts.lite;
    this.hOf = depthFit(items, H);
    this.feet = items.filter((p) => !p.walker).map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h, r: p.w * 0.22 }));
    this.gy0 = H * 0.44; this.gy1 = H * 0.96;
    const nb = scene === 'festival' ? 0 : (opts.lite ? 4 : 7) + Math.floor(rng() * 3);
    for (let i = 0; i < nb; i++) this.birds.push(this.newBird(true));
    if (scene === 'park' || scene === 'beach') this.ball = this.newBall();
    const nl = scene === 'park' ? (opts.lite ? 10 : 22) : 0;
    for (let i = 0; i < nl; i++) { const f = this.newLeaf(); f.y = rng() * H * 0.9; this.flakes.push(f); }
  }

  /** Escala respecto a una persona de tamaño medio (para que todo encoja con la distancia). */
  scaleAt(gy: number) { return this.hOf(gy) / 300; }
  private groundY() { return this.gy0 + (this.gy1 - this.gy0) * (0.25 + 0.75 * this.rng()); }

  private newBird(ground: boolean): Bird {
    const y = this.groundY();
    const x = 60 + this.rng() * (this.W - 120);
    return { x, y, z: ground ? 0 : 400, vx: 0, vy: 0, vz: 0, s: this.scaleAt(y), dir: this.rng() < 0.5 ? 1 : -1, state: ground ? 'walk' : 'land', t: this.rng() * 3, phase: this.rng() * 6, tx: x, ty: y };
  }
  private newBall(): Ball {
    const y = this.gy0 + (this.gy1 - this.gy0) * (0.55 + 0.4 * this.rng());
    return { x: this.W * (0.2 + 0.6 * this.rng()), y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, rot: 0, idle: 1.5 };
  }
  private newLeaf(): Flake {
    const r = this.rng;
    return { x: r() * this.W * 1.1 - this.W * 0.05, y: -40 - r() * 200, vx: 0, vy: 60 + r() * 60, rot: r() * 6.28, vr: (r() - 0.5) * 3, flip: r() * 6.28, vf: 3 + r() * 4, c: LEAF[Math.floor(r() * LEAF.length)] as string, life: 1, size: 14 + r() * 12, kind: 'leaf' };
  }

  /** Lluvia de confeti (al acertar o en el festival). */
  burst(x: number, y: number, n: number, spread = 1) {
    const r = this.rng;
    const k = this.lite ? Math.ceil(n * 0.55) : n;
    for (let i = 0; i < k; i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.2 * spread;
      const v = (500 + r() * 900) * spread;
      this.flakes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: r() * 6.28, vr: (r() - 0.5) * 14, flip: r() * 6.28, vf: 8 + r() * 10, c: CONF[Math.floor(r() * CONF.length)] as string, life: 1, size: 10 + r() * 8, kind: 'confetti' });
    }
  }

  /** Toque en la escena: onda de choque en (x, y) del mundo. */
  tap(x: number, y: number) {
    const R = Math.max(260, this.hOf(y) * 1.4);
    for (const b of this.birds) {
      const d = Math.hypot(b.x - x, (b.y - b.z) - y);
      if (d < R * 1.3 && b.state !== 'fly') this.scare(b, x);
    }
    const ball = this.ball;
    if (ball) {
      const dx = ball.x - x, dy = (ball.y - ball.z) - y;
      const d = Math.hypot(dx, dy);
      if (d < R) {
        const s = this.scaleAt(ball.y);
        const f = (1 - d / R) * 1500 * s + 300 * s;
        const n = d || 1;
        ball.vx += (dx / n) * f; ball.vy += (dy / n) * f * 0.35; ball.vz += f * 0.9; ball.spin += (dx > 0 ? 1 : -1) * 8;
      }
    }
    for (const f of this.flakes) {
      const dx = f.x - x, dy = f.y - y;
      const d = Math.hypot(dx, dy);
      if (d < R) { const k = (1 - d / R) * 900; f.vx += (dx / (d || 1)) * k; f.vy += (dy / (d || 1)) * k - 200; f.vr += (this.rng() - 0.5) * 10; }
    }
    for (const bl of this.balloons) {
      const dx = bl.x - x; const d = Math.abs(dx) + Math.abs(bl.y - y) * 0.5;
      if (d < R) bl.vx += Math.sign(dx || 1) * (1 - d / R) * 400;
    }
  }

  private scare(b: Bird, fromX: number) {
    b.state = 'fly';
    const away = b.x >= fromX ? 1 : -1;
    b.dir = away as 1 | -1;
    b.vx = away * (500 + this.rng() * 400) * b.s;
    b.vz = (700 + this.rng() * 400) * b.s;
    b.t = 2.5 + this.rng() * 3;
    // a dónde aterrizará después
    b.tx = 80 + this.rng() * (this.W - 160);
    b.ty = this.groundY();
  }

  step(dt = DT) {
    this.time += dt;
    const r = this.rng;
    const wind = Math.sin(this.time * 0.37) * 50 + Math.sin(this.time * 1.13 + 1) * 25;

    // --- pájaros de suelo
    for (const b of this.birds) {
      b.phase += dt * (b.state === 'fly' || b.state === 'land' ? 22 : 6);
      b.t -= dt;
      if (b.state === 'walk' || b.state === 'peck') {
        if (b.t <= 0) {
          b.state = r() < 0.45 ? 'peck' : 'walk';
          b.t = 0.6 + r() * 2.2;
          if (r() < 0.25) b.dir = (b.dir * -1) as 1 | -1;
        }
        if (b.state === 'walk') {
          b.x += b.dir * 38 * b.s * dt;
          if (b.x < 40 || b.x > this.W - 40) b.dir = (b.dir * -1) as 1 | -1;
        }
        // la pelota que pasa cerca los espanta
        const ball = this.ball;
        if (ball && Math.hypot(ball.vx, ball.vy) > 150 * b.s && Math.hypot(ball.x - b.x, (ball.y - b.y) * 2) < 170 * b.s) this.scare(b, ball.x);
      } else if (b.state === 'fly') {
        // sube, planea y luego busca dónde aterrizar
        b.vz += (b.t > 0 ? 220 : -300) * b.s * dt;
        b.vz = Math.max(-500 * b.s, Math.min(900 * b.s, b.vz));
        b.z = Math.max(0, b.z + b.vz * dt);
        b.x += b.vx * dt;
        if (b.t <= 0) {
          const dx = b.tx - b.x, dy = b.ty - b.y;
          const d = Math.hypot(dx, dy) || 1;
          b.vx += (dx / d) * 700 * b.s * dt; b.vy = (dy / d) * 220 * b.s;
          b.vx *= 0.99;
          b.y += b.vy * dt;
          b.s = this.scaleAt(b.y);
          if (d < 140 * b.s) b.state = 'land';
        }
        if (b.vx) b.dir = (b.vx > 0 ? 1 : -1) as 1 | -1;
        if (b.x < -300 || b.x > this.W + 300) { b.x = Math.max(-200, Math.min(this.W + 200, b.x)); b.vx = -b.vx; }
      } else {
        // aterrizaje: baja frenando
        b.vx *= 0.94; b.x += b.vx * dt;
        b.z = Math.max(0, b.z - Math.max(160 * b.s, b.z * 2.2) * dt);
        if (b.z <= 0) { b.state = 'walk'; b.t = 0.8 + r() * 2; b.vx = 0; b.vy = 0; b.vz = 0; }
      }
    }

    // --- pelota
    const ball = this.ball;
    if (ball) {
      const s = this.scaleAt(ball.y);
      ball.vz -= G * s * dt;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
      ball.rot += (ball.vx / (40 * s)) * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        if (ball.vz < -120 * s) ball.vz = -ball.vz * 0.55; else ball.vz = 0;
        // rozamiento con el suelo
        const fr = Math.pow(this.scene === 'beach' ? 0.25 : 0.42, dt);
        ball.vx *= fr; ball.vy *= fr;
      } else { ball.vx *= Math.pow(0.9, dt); ball.vy *= Math.pow(0.9, dt); }
      // límites del suelo
      const pad = 60;
      if (ball.x < pad) { ball.x = pad; ball.vx = Math.abs(ball.vx) * 0.6; }
      if (ball.x > this.W - pad) { ball.x = this.W - pad; ball.vx = -Math.abs(ball.vx) * 0.6; }
      if (ball.y < this.gy0 + 40) { ball.y = this.gy0 + 40; ball.vy = Math.abs(ball.vy) * 0.6; }
      if (ball.y > this.gy1) { ball.y = this.gy1; ball.vy = -Math.abs(ball.vy) * 0.6; }
      // choques con los pies de la gente (solo si va bajo)
      const br = 26 * s;
      if (ball.z < 90 * s) {
        for (const f of this.feet) {
          const dx = ball.x - f.x, dy = (ball.y - f.y) * 2.2;
          const d = Math.hypot(dx, dy);
          const min = f.r + br;
          if (d < min && d > 0.001) {
            const nx = dx / d, ny = dy / d;
            ball.x += nx * (min - d); ball.y += (ny * (min - d)) / 2.2;
            const vn = ball.vx * nx + ball.vy * 2.2 * ny;
            if (vn < 0) { ball.vx -= 1.7 * vn * nx; ball.vy -= (1.7 * vn * ny) / 2.2; ball.spin = -ball.spin; }
          }
        }
      }
      // en reposo un rato: alguien la patea
      const speed = Math.hypot(ball.vx, ball.vy) + Math.abs(ball.vz);
      ball.idle = speed < 30 * s ? ball.idle + dt : 0;
      if (ball.idle > (this.lite ? 7 : 4.5) + r() * 2) {
        ball.idle = 0;
        const dir = ball.x > this.W / 2 ? -1 : 1;
        ball.vx = dir * (600 + r() * 600) * s; ball.vy = (r() - 0.5) * 500 * s; ball.vz = (r() < 0.5 ? 250 : 800) * s;
      }
    }

    // --- hojas y confeti
    for (const f of this.flakes) {
      if (f.kind === 'leaf') {
        f.flip += f.vf * dt;
        const flutter = Math.sin(f.flip) * 70;
        f.vx += ((wind + flutter) - f.vx) * 1.6 * dt;
        f.vy += (90 + Math.cos(f.flip) * 30 - f.vy) * 1.4 * dt;
      } else {
        f.flip += f.vf * dt;
        f.vy += 900 * dt;
        const drag = Math.pow(0.04, dt);
        f.vx = f.vx * drag + wind * 0.4 * dt; f.vy = f.vy * drag + 140 * (1 - drag);
        f.life -= dt * 0.28;
      }
      f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
    }
    this.flakes = this.flakes.filter((f) => f.life > 0 && f.y < this.H + 40 && f.x > -200 && f.x < this.W + 200);
    if (this.scene === 'park') {
      const want = this.lite ? 10 : 22;
      let leaves = 0;
      for (const f of this.flakes) if (f.kind === 'leaf') leaves++;
      for (; leaves < want; leaves++) this.flakes.push(this.newLeaf());
    }

    // --- festival: globos que suben y confeti suelto
    if (this.scene === 'festival') {
      this.tBalloon -= dt;
      const maxB = this.lite ? 4 : 8;
      if (this.tBalloon <= 0 && this.balloons.length < maxB) {
        this.tBalloon = 1.6 + r() * 3;
        const y = this.groundY();
        this.balloons.push({ x: 80 + r() * (this.W - 160), y: y - this.hOf(y) * 0.9, vx: (r() - 0.5) * 40, vy: -20, c: BALLOON[Math.floor(r() * BALLOON.length)] as string, r: this.hOf(y) * 0.12, sway: r() * 6, life: 1 });
      }
      for (const b of this.balloons) {
        b.sway += dt * 1.6;
        b.vy += (-160 - b.vy) * 0.8 * dt; // empuje del helio contra el arrastre
        b.vx += ((wind * 0.8 + Math.sin(b.sway) * 30) - b.vx) * 0.9 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.r *= 1 - 0.03 * dt;
      }
      this.balloons = this.balloons.filter((b) => b.y > -200);
      this.tConf -= dt;
      if (this.tConf <= 0) { this.tConf = 3 + r() * 4; this.burst(100 + r() * (this.W - 200), this.gy0 + r() * (this.gy1 - this.gy0) * 0.5, 14, 0.7); }
    }

    // --- bandada en el cielo (no en la estación: techo)
    if (this.scene !== 'station') {
      this.tFlock -= dt;
      if (this.tFlock <= 0 && !this.flock.length) {
        this.tFlock = 9 + r() * 10;
        const left = r() < 0.5;
        const y = this.H * (0.06 + r() * 0.2);
        const n = (this.lite ? 4 : 7) + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) this.flock.push({ x: (left ? -60 : this.W + 60) - (left ? 1 : -1) * i * 40 - r() * 60, y: y + (r() - 0.5) * 120, vx: (left ? 1 : -1) * (260 + r() * 40), vy: (r() - 0.5) * 20, phase: r() * 6 });
      }
      this.flockStep(dt);
    }
  }

  /** Boids mínimos: cohesión, separación y alineación entre los de la bandada. */
  private flockStep(dt: number) {
    const fl = this.flock;
    if (!fl.length) return;
    let cx = 0, cy = 0, vx = 0, vy = 0;
    for (const f of fl) { cx += f.x; cy += f.y; vx += f.vx; vy += f.vy; }
    cx /= fl.length; cy /= fl.length; vx /= fl.length; vy /= fl.length;
    for (const f of fl) {
      let sx = 0, sy = 0;
      for (const o of fl) {
        if (o === f) continue;
        const dx = f.x - o.x, dy = f.y - o.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 60 * 60 && d2 > 0.01) { sx += dx / d2; sy += dy / d2; }
      }
      f.vx += ((cx - f.x) * 0.25 + (vx - f.vx) * 0.8 + sx * 2400) * dt;
      f.vy += ((cy - f.y) * 0.25 + (vy - f.vy) * 0.8 + sy * 2400 + Math.sin(this.time * 0.8) * 10) * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.phase += dt * 14;
    }
    if (fl.every((f) => f.x < -200 || f.x > this.W + 200)) this.flock = [];
  }

  // ---------------------------------------------------------------- dibujo
  /** Capa de detrás de la gente: pájaros en el suelo y la pelota con su sombra. */
  drawBack(ctx: CanvasRenderingContext2D) {
    for (const b of this.birds) if (b.z < 40 * b.s) this.drawBird(ctx, b);
    const ball = this.ball;
    if (ball) this.drawBall(ctx, ball);
  }
  /** Capa de delante: pájaros en vuelo, bandada, hojas, globos y confeti. */
  drawFront(ctx: CanvasRenderingContext2D) {
    for (const b of this.balloons) this.drawBalloon(ctx, b);
    for (const b of this.birds) if (b.z >= 40 * b.s) this.drawBird(ctx, b);
    for (const f of this.flock) this.drawFlyer(ctx, f);
    for (const f of this.flakes) this.drawFlake(ctx, f);
  }

  private drawBird(ctx: CanvasRenderingContext2D, b: Bird) {
    const gull = this.scene === 'beach';
    const s = b.s * 1.15;
    // sombra en el suelo (más pequeña y clara cuanto más alto)
    const sh = Math.max(0, 1 - b.z / (500 * b.s));
    if (sh > 0) {
      ctx.fillStyle = `rgba(20,24,18,${0.25 * sh})`;
      ctx.beginPath(); ctx.ellipse(b.x, b.y, 16 * s * (0.6 + 0.4 * sh), 4.5 * s, 0, 0, 6.283); ctx.fill();
    }
    ctx.save();
    ctx.translate(b.x, b.y - b.z);
    ctx.scale(b.dir * s, s);
    const body = gull ? '#f4f4f0' : '#7d8592';
    const wing = gull ? '#9aa3ad' : '#5d6470';
    if (b.state === 'fly' || b.state === 'land') {
      const flap = Math.sin(b.phase);
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, -14, 15, 6.5, -0.1, 0, 6.283); ctx.fill();
      ctx.fillStyle = wing;
      ctx.beginPath(); ctx.moveTo(-6, -16); ctx.quadraticCurveTo(-2, -16 - 26 * flap, 8, -16 - 30 * flap); ctx.lineTo(6, -14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(13, -17, 5, 0, 6.283); ctx.fillStyle = gull ? '#fafaf7' : '#6a7280'; ctx.fill();
      ctx.fillStyle = gull ? '#f2b632' : '#3c3a36'; ctx.beginPath(); ctx.moveTo(17, -17); ctx.lineTo(22, -16); ctx.lineTo(17, -15); ctx.fill();
    } else {
      const peck = b.state === 'peck' ? Math.max(0, Math.sin(b.phase * 1.7)) : 0;
      const step = b.state === 'walk' ? Math.sin(b.phase * 2) * 2 : 0;
      ctx.strokeStyle = gull ? '#e0a23a' : '#c0606a'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-1, -6); ctx.lineTo(-1 + step, 0); ctx.moveTo(3, -6); ctx.lineTo(3 - step, 0); ctx.stroke();
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, -11, 12, 7, -0.15, 0, 6.283); ctx.fill();
      ctx.fillStyle = wing;
      ctx.beginPath(); ctx.ellipse(-3, -12, 8, 4.5, -0.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = gull ? '#2f3338' : '#4a5160';
      ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-17, -10); ctx.lineTo(-10, -9); ctx.fill();
      const hx = 10, hy = -18 + peck * 12;
      ctx.fillStyle = gull ? '#fafaf7' : '#5b6572';
      ctx.beginPath(); ctx.arc(hx, hy, 4.6, 0, 6.283); ctx.fill();
      if (!gull) { ctx.fillStyle = 'rgba(90,170,140,.75)'; ctx.beginPath(); ctx.arc(hx - 2, hy + 4, 2.6, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = gull ? '#f2b632' : '#3c3a36';
      ctx.beginPath(); ctx.moveTo(hx + 4, hy - 1); ctx.lineTo(hx + 9, hy + 0.5); ctx.lineTo(hx + 4, hy + 1.5); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(hx + 1.5, hy - 1, 0.9, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  private drawBall(ctx: CanvasRenderingContext2D, ball: Ball) {
    const s = this.scaleAt(ball.y);
    const r = 26 * s;
    const sh = Math.max(0.25, 1 - ball.z / (600 * s));
    ctx.fillStyle = `rgba(18,22,16,${0.32 * sh})`;
    ctx.beginPath(); ctx.ellipse(ball.x + 6 * s, ball.y, r * (0.7 + 0.3 * sh), r * 0.28, 0, 0, 6.283); ctx.fill();
    const cy = ball.y - ball.z - r;
    ctx.save();
    ctx.beginPath(); ctx.arc(ball.x, cy, r, 0, 6.283); ctx.clip();
    if (this.scene === 'beach') {
      const cols = ['#ff4d6d', '#ffffff', '#3ec1d3', '#ffffff', '#ffd23f', '#ffffff'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = cols[i] as string;
        const a0 = ball.rot + (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(ball.x, cy); ctx.arc(ball.x, cy, r, a0, a0 + Math.PI / 3); ctx.closePath(); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#fbfbf8'; ctx.fillRect(ball.x - r, cy - r, 2 * r, 2 * r);
      ctx.fillStyle = '#23252b';
      for (let i = 0; i < 6; i++) {
        const a = ball.rot + (i * Math.PI * 2) / 5;
        const px = ball.x + (i === 5 ? 0 : Math.cos(a) * r * 0.78), py = cy + (i === 5 ? 0 : Math.sin(a) * r * 0.78);
        const pr = r * (i === 5 ? 0.34 : 0.26);
        ctx.beginPath();
        for (let k = 0; k < 5; k++) { const b = ball.rot + (k * Math.PI * 2) / 5 - Math.PI / 2; ctx.lineTo(px + Math.cos(b) * pr, py + Math.sin(b) * pr); }
        ctx.fill();
      }
    }
    // luz y sombreado esférico
    const g = ctx.createRadialGradient(ball.x - r * 0.4, cy - r * 0.45, r * 0.1, ball.x, cy, r * 1.05);
    g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
    ctx.fillStyle = g; ctx.fillRect(ball.x - r, cy - r, 2 * r, 2 * r);
    ctx.restore();
  }

  private drawFlake(ctx: CanvasRenderingContext2D, f: Flake) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(1, Math.cos(f.flip));
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.fillStyle = f.c;
    if (f.kind === 'leaf') {
      ctx.beginPath(); ctx.ellipse(0, 0, f.size, f.size * 0.45, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,10,.35)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-f.size, 0); ctx.lineTo(f.size, 0); ctx.stroke();
    } else {
      ctx.fillRect(-f.size / 2, -f.size * 0.3, f.size, f.size * 0.6);
    }
    ctx.restore();
  }

  private drawBalloon(ctx: CanvasRenderingContext2D, b: Balloon) {
    const { x, y, r } = b;
    ctx.strokeStyle = 'rgba(60,60,60,.55)'; ctx.lineWidth = Math.max(1, r * 0.04);
    ctx.beginPath(); ctx.moveTo(x, y + r * 1.15);
    ctx.bezierCurveTo(x + Math.sin(b.sway) * r * 0.6, y + r * 2, x - Math.sin(b.sway + 1) * r * 0.6, y + r * 2.8, x + Math.sin(b.sway * 0.7) * r * 0.3, y + r * 3.6);
    ctx.stroke();
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r * 1.2);
    g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(0.25, b.c); g.addColorStop(1, 'rgba(0,0,0,.25)');
    ctx.fillStyle = b.c; ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 0.86, r, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = b.c; ctx.beginPath(); ctx.moveTo(x - r * 0.12, y + r * 1.15); ctx.lineTo(x + r * 0.12, y + r * 1.15); ctx.lineTo(x, y + r * 0.98); ctx.fill();
  }

  private drawFlyer(ctx: CanvasRenderingContext2D, f: Flyer) {
    const flap = Math.sin(f.phase);
    const s = 1.1;
    ctx.strokeStyle = 'rgba(30,34,44,.78)'; ctx.lineWidth = 3.2 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(f.x - 16 * s, f.y - 9 * flap * s); ctx.quadraticCurveTo(f.x - 7 * s, f.y - 3 * s - 6 * flap * s, f.x, f.y);
    ctx.quadraticCurveTo(f.x + 7 * s, f.y - 3 * s - 6 * flap * s, f.x + 16 * s, f.y - 9 * flap * s);
    ctx.stroke();
  }
}
