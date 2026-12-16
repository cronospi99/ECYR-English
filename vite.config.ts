import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

/** Serves the Vercel function api/tts.ts during `npm run dev`, so the natural voices work locally too. */
function apiInDev(): Plugin {
  return {
    name: 'ecyr-api-in-dev',
    apply: 'serve',
    configureServer(server) {
      Object.assign(process.env, loadEnv(server.config.mode, process.cwd(), ''));
      server.middlewares.use('/api/tts', async (req, res) => {
        const mod = await server.ssrLoadModule('/api/tts.ts');
        await mod.default(req, res);
      });
    },
  };
}

// Changes on every build: added to the game modules' address so a new deploy is never served from the browser cache.
const BUILD_ID = Date.now().toString(36);

/**
 * Writes dist/version.json with this build's id. Open tabs read it to learn that a newer deploy is
 * live and switch to it on their next page change (src/lib/versionWatch.ts) instead of asking for
 * lazy files that no longer exist. vercel.json serves it uncached.
 */
function emitVersion(): Plugin {
  return {
    name: 'ecyr-emit-version',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) });
    },
  };
}

export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [react(), tailwindcss(), apiInDev(), emitVersion()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
