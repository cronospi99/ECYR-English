#!/usr/bin/env node
/**
 * Las animaciones tienen un solo interruptor: «Reduce motion» del Perfil (src/lib/motion.ts). Esta prueba falla si
 * algún archivo vuelve a leer el ajuste del sistema (prefers-reduced-motion), que en un PC de clase con las
 * animaciones de Windows apagadas dejaba quietos los juegos.
 *   node scripts/test-motion.mjs
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RULES = [
  [/prefers-reduced-motion/, 'lee el ajuste del sistema: usa @/lib/motion, html.reduce-motion o _bridge/motion.js'],
  [/import \{[^}]*\buseReducedMotion\b[^}]*\} from ['"]motion\/react['"]/, 'useReducedMotion debe venir de @/lib/motion'],
  [/reducedMotion=["']user["']/, 'MotionConfig "user" sigue el ajuste del sistema'],
];
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src', 'public/modules', 'games', 'scripts/da-world-overlay', 'index.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 })
  .split('\n').filter((f) => /\.(tsx?|jsx?|mjs|css|html)$/.test(f));
let bad = 0;
for (const f of files) {
  let s; try { s = readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; } // borrado en el árbol de trabajo
  for (const [re, why] of RULES) if (re.test(s)) { bad++; console.log(`  FALLA ${f}: ${why}`); }
}
// los juegos en iframe que reaccionan al interruptor lo cargan antes que nada
for (const f of files.filter((x) => /^public\/modules\/.+\.html$/.test(x))) {
  const s = readFileSync(path.join(ROOT, f), 'utf8');
  if (/reduce-motion|ECYRMotion/.test(s.replace(/_bridge\/motion\.js/g, '')) && !s.includes('_bridge/motion.js')) { bad++; console.log(`  FALLA ${f}: falta _bridge/motion.js`); }
}
console.log(bad ? `\n${bad} fallas` : `Animaciones: un solo interruptor en ${files.length} archivos`);
process.exit(bad ? 1 : 0);
