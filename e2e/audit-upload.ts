import path from 'node:path';
import fs from 'node:fs';

/**
 * Al terminar: resume los informes y los imprime como avisos de GitHub
 * (se leen por la API sin descargar artefactos). Nunca falla.
 */
export default function upload() {
  const OUT = path.resolve('audit-out');
  if (!fs.existsSync(OUT)) return;
  try {
    const lines: string[] = [];
    for (const f of fs.readdirSync(OUT).sort()) {
      const full = path.join(OUT, f);
      if (f.endsWith('.err.txt')) { lines.push(`ERR ${f}: ${fs.readFileSync(full, 'utf8').slice(0, 300)}`); continue; }
      if (!f.endsWith('.json') || f === 'game-links.json') { if (f === 'game-links.json') lines.push(`LINKS ${fs.readFileSync(full, 'utf8')}`); continue; }
      const r = JSON.parse(fs.readFileSync(full, 'utf8')) as Record<string, any>;
      lines.push(`## ${r.path} dom=${r.domMs ?? '-'} idle=${r.idleMs ?? '-'} fps=${r.fps ?? '-'}`);
      for (const [k, v] of Object.entries(r)) {
        if (!v || typeof v !== 'object') { if (/shotErr/.test(k)) lines.push(`  ${k}: ${String(v).slice(0, 60)}`); continue; }
        const x = v as Record<string, any>;
        const parts: string[] = [];
        if (x.scrollW > x.W + 1) parts.push(`SIDESCROLL ${x.scrollW}>${x.W}`);
        for (const key of ['offscreen', 'fixedOverlap', 'ctrlOverlap', 'textSpill', 'inputZoom', 'tapSmall']) {
          const arr = (x[key] as any[]) || [];
          if (arr.length) parts.push(`${key}(${arr.length}): ` + arr.slice(0, key === 'tapSmall' ? 3 : 4).map((o) => JSON.stringify(o).replace(/\\u00ab|«/g, '<').slice(0, 120)).join(' | '));
        }
        if (x.err) parts.push('ERR ' + String(x.err).slice(0, 150));
        if (k.endsWith('shotErr')) continue;
        if (parts.length) lines.push(`  [${k}${x.url ? ' ' + String(x.url).replace(/\?.*/, '') : ''}] ` + parts.join('\n    '));
      }
    }
    const text = lines.join('\n');
    const esc = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    const chunk = 3800;
    for (let i = 0, n = 0; i < text.length && n < 30; i += chunk, n++) {
      const kind = n < 10 ? 'notice' : n < 20 ? 'warning' : 'error';
      console.log(`::${kind} title=auditoria ${n + 1}::${esc(text.slice(i, i + chunk))}`);
    }
  } catch (e) {
    console.log('resumen no disponible:', String(e));
  }
}
