import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import path from 'node:path';
const root = '/home/claude/ecyr-english';
export default defineConfig({
  root,
  base: '/zz-build/',
  publicDir: false,
  plugins: [react(), tailwind()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  build: { outDir: path.join(root, 'public/zz-build'), emptyOutDir: true, rollupOptions: { input: path.join(root, 'zz-harness/index.html') } },
});
