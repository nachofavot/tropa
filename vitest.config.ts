import { defineConfig } from 'vitest/config'
import path from 'node:path'

export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  test: { include: ['tests/domain/**/*.test.ts', 'tests/db/**/*.test.ts'], fileParallelism: false, testTimeout: 20000 },
})
