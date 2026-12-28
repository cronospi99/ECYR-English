import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de navegador (npm run test:e2e). Corren contra el build de
 * producción servido con `vite preview`, sin red: Supabase, el relay y las
 * fuentes externas se bloquean en cada prueba (e2e/helpers.ts).
 */
export default defineConfig({
  testDir: './e2e', testMatch: /(classwars|defenders|impostor|immersive|galactic-sound|game-music)\.spec/,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, grepInvert: /@projector/ },
    { name: 'phone', use: { ...devices['Pixel 7'] }, grepInvert: /@projector/ },
    { name: 'projector', use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } }, grep: /@projector/ },
  ],
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
