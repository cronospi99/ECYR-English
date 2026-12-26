import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: /bingo-tmp/, fullyParallel: true, workers: 4, retries: 0, maxFailures: 0, reporter: 'list',
  expect: { timeout: 10_000 }, use: { trace: 'off', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'npm run relay', port: 8787 },
    { command: 'npm run dev -- --port 5173 --strictPort', url: 'http://localhost:5173', timeout: 120_000 },
  ],
});
