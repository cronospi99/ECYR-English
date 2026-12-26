import { load } from './sim.mjs';
const M = await load('work'); M.look.on = true;
const w = new M.TaxiWorld({ quality: 'low' });
const S = w.signs, B = w.blades; console.log('signs', S.length, 'blades', B.length);
const own = (b) => S.filter((s) => s.type && Math.abs(Math.abs(s.z - b.z) - 0.62) < 0.01 && Math.abs(b.x - s.x) < s.w / 2).sort((a, c) => Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
let bad = 0;
for (const b of B) { const o = own(b); const near = S.filter((s) => s !== o && Math.abs(s.z - (o?.z ?? b.z)) < 2 && Math.cos(s.rotY) * b.out > 0.5).map((s) => ({ n: s.name, gap: Math.abs(s.x - b.x) - s.w / 2 })).sort((p, q) => p.gap - q.gap)[0];
  if (!o || near?.gap < 1.6) { bad++; console.log(b.word, 'de', o?.name, '· vecino', near?.n, 'a', near?.gap.toFixed(2)); } }
console.log('ambiguos', bad, 'palabras', new Set(B.map((b) => b.word)).size);
const c = {}; for (const b of B) c[b.word] = (c[b.word] ?? 0) + 1; console.log(Object.entries(c).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
