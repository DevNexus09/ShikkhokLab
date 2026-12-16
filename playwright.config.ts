import { fileURLToPath, URL } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

/**
 * E2E tests. Default: the offline mock. E2E_API_MODE=http runs the same specs against the real
 * backend (needs DATABASE_URL pointing at a migrated, seeded Postgres; see .github/workflows/ci.yml).
 */
export const HTTP_MODE = process.env.E2E_API_MODE === 'http'
const PORT = HTTP_MODE ? 5184 : 5174 // separate ports so a running mock server is never reused
const API_PORT = process.env.API_PORT ?? '8000'
/** The API's output. SMS codes appear here, because ENV=ci sends nothing. */
export const API_LOG = fileURLToPath(new URL('./backend/e2e-api.log', import.meta.url))

const api = {
  command: `cd backend && uv run uvicorn --factory app.main:create_app --host 127.0.0.1 --port ${API_PORT} > e2e-api.log 2>&1`,
  url: `http://127.0.0.1:${API_PORT}/api/v1/ready`,
  reuseExistingServer: false, // a server started elsewhere does not write API_LOG
  env: {
    ENV: 'ci',
    LLM_MODE: 'fake',
    ALLOWED_ORIGINS: JSON.stringify([`http://127.0.0.1:${PORT}`]), // live lessons check it
  },
}

const MOCK_BUILD = 'node_modules/.cache/e2e-build'
const address = `--host 127.0.0.1 --port ${PORT} --strictPort`

const web = {
  // The mock runs as built for production, with its security headers. The real API's demo sign-in
  // exists only on a dev server.
  command: HTTP_MODE
    ? `npx vite ${address}`
    : `npx vite build --outDir ${MOCK_BUILD} && npx vite preview --outDir ${MOCK_BUILD} ${address}`,
  url: `http://127.0.0.1:${PORT}`,
  reuseExistingServer: !process.env.CI,
  env: { VITE_API_MODE: HTTP_MODE ? 'http' : 'mock', API_PORT },
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // channel 'chromium' runs the full browser in new headless mode, closest to real Chrome.
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure', channel: 'chromium' },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 375, height: 812 } } },
  ],
  webServer: HTTP_MODE ? [api, web] : [web],
})
