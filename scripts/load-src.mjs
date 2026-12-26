/**
 * Loads TypeScript modules of src/ in Node exactly as the app sees them (Vite's own transform), so tests can import
 * files that use Vite-only features such as import.meta.glob, which plain loaders (jiti, rolldown) do not understand.
 *   const src = await openSrc(ROOT);  const m = await src.load('src/lib/x.ts');  await src.close();
 */
import path from 'node:path';
import { createServer } from 'vite';

export async function openSrc(root) {
  const server = await createServer({
    root, configFile: false, envFile: false, logLevel: 'error', appType: 'custom',
    resolve: { alias: { '@': path.join(root, 'src') } },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  return { load: (file) => server.ssrLoadModule('/' + path.relative(root, path.resolve(root, file)).split(path.sep).join('/')), close: () => server.close() };
}
