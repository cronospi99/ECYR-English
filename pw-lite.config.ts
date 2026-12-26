import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './e2e', testMatch: /galactic.*\.spec\.ts/, timeout: 60_000, workers: 2, fullyParallel: true, reporter: 'list',
  use: { baseURL: 'http://localhost:4173', screenshot: 'only-on-failure', viewport: { width: 1280, height: 720 } },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }, { name: 'iphone', use: { ...devices['iPhone 14'] } }, { name: 'chromium', use: { browserName: 'chromium' } }, { name: 'webkit', use: { browserName: 'webkit' } }, { name: 'firefox', use: { browserName: 'firefox', launchOptions: { firefoxUserPrefs: { 'media.cubeb.sandbox': false } } } }],
  webServer: { command: 'npx --yes http-server public -p 4173 -s -c-1', url: 'http://localhost:4173/modules/jeopardy/star-medic-jeopardy.html' },
});
