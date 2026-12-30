// Escribe imágenes en el registro como JPEG en base64: node lab/ver.mjs <carpeta> [antes-ahora]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [dir, cmp] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage();
const url = (f) => 'data:image/png;base64,' + fs.readFileSync(`${dir}/${f}`).toString('base64');
const say = (n, d) => { const s = d.split(',')[1]; console.log(`@@IMG ${n} ${s.length}`); for (let i = 0; i < s.length; i += 4000) console.log('@@' + s.slice(i, i + 4000)); console.log('@@FIN'); };
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort();
if (cmp) for (const f of files.filter((f) => f.startsWith('antes-') && f.endsWith('-n0.png'))) {
  const r = await p.evaluate(async ([a, c, d]) => {
    const im = async (s) => { const i = new Image(); i.src = s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const x = k.getContext('2d'); x.drawImage(i, 0, 0); return x; };
    const A = await im(a), B = await im(c), C = await im(d), w = A.canvas.width, h = A.canvas.height, da = A.getImageData(0, 0, w, h).data;
    const diff = (X) => { const q = X.getImageData(0, 0, w, h).data; let s = 0, m = 0, n = 0; for (let i = 0; i < da.length; i += 4) { const e = Math.max(Math.abs(da[i] - q[i]), Math.abs(da[i + 1] - q[i + 1]), Math.abs(da[i + 2] - q[i + 2])); s += e; if (e > m) m = e; if (e > 12) n++; } return `media ${(s / (w * h)).toFixed(2)} max ${m} de 255, ${(100 * n / (w * h)).toFixed(2)} % de puntos con diferencia > 12`; };
    const cw = Math.min(560, w >> 1), ch = 420, cut = document.createElement('canvas'); cut.width = cw * 3; cut.height = ch; const x = cut.getContext('2d');
    [A, B, C].forEach((q, i) => x.drawImage(q.canvas, w * 0.42 - cw / 4, h * 0.42, cw, ch, i * cw, 0, cw, ch));
    return [diff(B), diff(C), cut.toDataURL('image/jpeg', 0.9), B.canvas.toDataURL('image/jpeg', 0.85)];
  }, [url(f), url(f.replace('antes', 'ahora')), url(f.replace('antes', 'ahora').replace('-n0', '-n5'))]);
  console.log(`COMPARA ${f}: nivel 0 ${r[0]} | nivel 5 ${r[1]}`);
  say(f.replace('.png', '-recorte.jpg'), r[2]); say(f.replace('antes', 'ahora').replace('.png', '.jpg'), r[3]);
} else for (const f of files) say(f.replace('.png', '.jpg'), await p.evaluate(async (s) => { const i = new Image(); i.src = s; await i.decode(); const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; k.getContext('2d').drawImage(i, 0, 0); return k.toDataURL('image/jpeg', 0.85); }, url(f)));
await b.close();
