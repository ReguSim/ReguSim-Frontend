import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const FRONTEND_ORIGIN = 'http://127.0.0.1:1421';
const BACKEND_ORIGIN = 'http://127.0.0.1:43124';
const SESSION_TOKEN = 'regusim-real-e2e-token-2026-07-14';

const windowsBrowserCandidates = [
  process.env.PLAYWRIGHT_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
].filter((candidate): candidate is string => Boolean(candidate));

const executablePath = windowsBrowserCandidates.find((candidate) => existsSync(candidate));

export default defineConfig({
  testDir: './e2e-real',
  outputDir: 'test-results/real-stack',
  fullyParallel: false,
  retries: 0,
  reporter: [['line']],
  use: {
    baseURL: FRONTEND_ORIGIN,
    viewport: { width: 1120, height: 720 },
    locale: 'id-ID',
    colorScheme: 'light',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: executablePath ? { executablePath } : undefined,
  },
  webServer: [
    {
      command: 'node scripts/e2e-backend.mjs',
      url: `${BACKEND_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command:
        'node ./node_modules/vite/bin/vite.js --host 127.0.0.1 --port 1421 --strictPort --configLoader runner',
      url: FRONTEND_ORIGIN,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        VITE_API_MODE: 'local',
        VITE_LOCAL_API_ORIGIN: BACKEND_ORIGIN,
        VITE_LOCAL_API_TOKEN: SESSION_TOKEN,
      },
    },
  ],
});
