import { defineConfig } from '@playwright/test'

const base = process.env.BASE_URL || 'http://localhost:3100'
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  workers: 1,
  use: { baseURL: base, launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' } },
  webServer: process.env.BASE_URL ? undefined : {
    command: 'npm run build && npx next start -p 3100',
    url: base, reuseExistingServer: true, timeout: 240000,
    env: { AUTH_MODO: 'prueba', SUPABASE_DB_URL: process.env.SUPABASE_DB_URL || 'postgres://postgres:postgres@localhost:5432/tropa_e2e', NEXT_PUBLIC_SUPABASE_URL: 'http://localhost:54321', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'prueba' },
  },
})
