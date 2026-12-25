/**
 * Descarga SOLO las carpetas necesarias de Microsoft Rocketbox: clon parcial (sin blobs),
 * sparse-checkout de los personajes y animaciones pedidos, y `git lfs pull` de esas rutas
 * (los FBX y texturas se sirven por Git LFS; sin él llegarían solo los punteros).
 */
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, GIT_LFS_SKIP_SMUDGE: '1' } }).toString().trim();

function hasLfs() {
  try { execFileSync('git', ['lfs', 'version'], { stdio: 'ignore' }); return true; } catch { return false; }
}

/** ¿Es un puntero de Git LFS en vez del archivo real? */
export function isLfsPointer(file) {
  const fd = openSync(file, 'r'), head = Buffer.alloc(64);
  try { readSync(fd, head, 0, 64, 0); } finally { closeSync(fd); }
  return head.toString('latin1').startsWith('version https://git-lfs.github.com/spec/');
}

/** Archivos que hay ya en disco para una de las rutas pedidas (carpeta terminada en "/" o archivo). */
function filesOf(p) {
  if (!existsSync(p)) return [];
  return statSync(p).isDirectory() ? readdirSync(p, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath ?? e.path, e.name)) : [p];
}

export function fetchRocketbox({ dir, repo, commit, paths }) {
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(dir, { recursive: true });
    git(dir, 'init', '-q');
    git(dir, 'remote', 'add', 'origin', repo);
    git(dir, 'config', 'core.sparseCheckout', 'true');
    git(dir, 'config', 'remote.origin.promisor', 'true');
    git(dir, 'config', 'remote.origin.partialclonefilter', 'blob:none');
  }
  writeFileSync(join(dir, '.git', 'info', 'sparse-checkout'), paths.map((p) => `/${p}`).join('\n') + '\n');
  const have = (() => { try { return git(dir, 'rev-parse', 'HEAD'); } catch { return ''; } })();
  if (have !== commit) {
    console.log(`· Rocketbox: descargando ${commit.slice(0, 10)} (solo ${paths.length} rutas)…`);
    git(dir, 'fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', commit);
    git(dir, 'checkout', '-q', '--force', commit);
  } else {
    git(dir, 'read-tree', '-mu', 'HEAD');
  }
  // solo si de verdad han llegado punteros: en un clon parcial `git lfs pull` pide el tamaño de TODOS los archivos
  // del repo y acaba descargándolo entero (decenas de GB)
  if (!paths.some((p) => filesOf(join(dir, p)).some(isLfsPointer))) return git(dir, 'rev-parse', 'HEAD');
  if (hasLfs()) {
    try {
      execFileSync('git', ['lfs', 'pull', '--include', paths.join(','), '--exclude', ''], { cwd: dir, stdio: 'inherit' });
    } catch (e) {
      console.warn('· git lfs pull falló; se comprobará si los archivos son punteros:', e.message);
    }
  } else {
    console.warn('· git-lfs no está instalado: si el repo sirve punteros LFS, instala git-lfs y vuelve a ejecutar.');
  }
  return git(dir, 'rev-parse', 'HEAD');
}
