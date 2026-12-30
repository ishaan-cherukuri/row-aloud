import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', fullyParallel: true, workers: 4, timeout: 30_000,
  use: { baseURL: 'http://localhost:5199', permissions: [] },
  webServer: { command: 'npm run assets && npx vite --port 5199 --strictPort', url: 'http://localhost:5199', reuseExistingServer: true },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'phone', use: { ...devices['iPhone 14'] } }],
});
