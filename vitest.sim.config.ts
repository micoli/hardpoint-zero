import { defineConfig } from 'vitest/config'

// Whole matches played between bots: slower than the unit tests.
export default defineConfig({ test: { include: ['src/**/*.sim.ts'], silent: false, testTimeout: 300_000 } })
