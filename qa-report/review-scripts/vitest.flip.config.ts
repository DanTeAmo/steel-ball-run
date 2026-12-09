import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  root: '../..',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['qa-report/review-scripts/flip/*.test.{ts,tsx}'],
    css: false,
    testTimeout: 30000,
  },
})
