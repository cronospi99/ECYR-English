import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import path from 'node:path';
const root = '/home/claude/ecyr-english';
export default defineConfig({
  root: path.join(root, 'zz-harness'),
  base: '/zz-harness/',
  plugins: [react(), tailwind()],
  resolve: { alias: { '@': path.join(root, 'src') } },
  build: { outDir: path.join(root, 'public/zz-harness'), emptyOutDir: true },
});
