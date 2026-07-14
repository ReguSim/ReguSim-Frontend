import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const windowsBrowserCandidates = [
  process.env.PLAYWRIGHT_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter((candidate): candidate is string => Boolean(candidate));

const executablePath = windowsBrowserCandidates.find((candidate) => existsSync(candidate));

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: [['line']],
  use: {
    baseURL: 'http://127.0.0.1:1420',
    viewport: { width: 1120, height: 720 },
    locale: 'id-ID',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: {
    command:
      'node ./node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 1420 --strictPort --configLoader runner',
    url: 'http://127.0.0.1:1420',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
