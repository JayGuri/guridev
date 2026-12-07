import { defineConfig, devices } from '@playwright/test';

// The built site (npm run build first), on its own port so a dev server on
// 3000 can keep running. CI starts it fresh; locally a running one is reused.
const PORT = 3100;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  // Screenshots differ by OS (fonts, antialiasing): the committed ones are
  // Linux, made in CI. Local runs write their own beside them, ignored by git.
  snapshotPathTemplate: 'tests/__screenshots__/{arg}{-snapshotSuffix}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.015, animations: 'disabled', caret: 'hide' } },
  projects: [
    { name: 'smoke', testMatch: /(smoke|a11y)\.spec\.mjs/ },
    { name: 'visual', testMatch: /visual\.spec\.mjs/ },
  ],
});
