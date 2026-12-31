/* Dust in the lamplight and a puff of steam when the machine jams: one small
   canvas, not drawn when paused, on low quality or with less motion. */
import { useEffect, useRef } from 'react';
import { feedback } from '../feedback';

interface Mote { x: number; y: number; vx: number; vy: number; r: number; life: number; steam: boolean }

export default function Particles({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const g = count ? canvas.getContext('2d') : null;
    if (!g) return;
    const size = () => { canvas.width = Math.ceil(innerWidth / 2); canvas.height = Math.ceil(innerHeight / 2); };
    size();
    addEventListener('resize', size);
    const dust = (): Mote => ({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 5, r: 0.5 + Math.random(), life: Math.random() * 6, steam: false });
    let motes: Mote[] = Array.from({ length: count }, dust);
    const stop = feedback.on(({ name }) => {
      if (name !== 'jam' && name !== 'flare') return;
      const lamp = document.querySelector('.cnd-lamp')?.getBoundingClientRect();
      const x = (lamp?.width ? lamp.left + lamp.width / 2 : innerWidth / 2) / 2, y = (lamp?.width ? lamp.top : innerHeight * 0.6) / 2;
      for (let i = 0; i < 14; i++) motes.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -12 - Math.random() * 22, r: 3 + Math.random() * 4, life: 1 + Math.random() * 0.5, steam: true });
    });
    let raf = 0, last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 32) return; // about 30 a second is plenty
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      g.clearRect(0, 0, canvas.width, canvas.height);
      motes = motes.map((m) => {
        m.x += m.vx * dt; m.y += m.vy * dt; m.life -= dt;
        if (m.steam) m.r += dt * 6;
        const a = m.steam ? Math.max(0, m.life) * 0.22 : Math.max(0, Math.sin((m.life / 6) * Math.PI)) * 0.45;
        g.fillStyle = m.steam ? `rgba(220,240,235,${a})` : `rgba(214,178,121,${a})`;
        g.beginPath();
        g.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        g.fill();
        return m.life > 0 ? m : m.steam ? null : { ...dust(), life: 6 };
      }).filter((m): m is Mote => !!m);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); stop(); g.clearRect(0, 0, canvas.width, canvas.height); };
  }, [count]);
  return <canvas ref={ref} className="cnd-particles" aria-hidden />;
}
