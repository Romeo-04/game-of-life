import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // More browsers at a time can use all the memory, and then Chrome crashes.
  workers: 2,
  reporter: 'line',
  use: { baseURL: 'http://localhost:4173/game-of-life/', channel: 'chrome', serviceWorkers: 'block', timezoneId: 'Asia/Tokyo' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1400, height: 900 } } },
    { name: 'phone', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --strictPort', url: 'http://localhost:4173/game-of-life/', reuseExistingServer: false,
    // A made-up project. `e2e/sync.spec.ts` answers it; no request leaves the test.
    env: { VITE_SUPABASE_URL: 'https://sync.example.test', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test' },
  },
});
