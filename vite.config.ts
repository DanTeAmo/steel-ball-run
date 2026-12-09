/// <reference types="vitest/config" />
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/**
 * `vite preview` answers 404 for a missing file under the static folders, like the Vercel rules
 * in vercel.json, instead of serving the app shell (a missing model or image must fail loudly).
 */
function staticNotFound(): Plugin {
  return {
    name: 'static-not-found',
    configurePreviewServer(server) {
      const dist = server.config.build.outDir
      const root = server.config.base.replace(/\/$/, '')
      server.middlewares.use((req, res, next) => {
        const path = decodeURIComponent((req.url ?? '').split('?')[0]!.slice(root.length))
        if (/^\/(static|assets)\//.test(path) && !existsSync(join(dist, path))) {
          res.statusCode = 404
          res.end('Not found')
          return
        }
        next()
      })
    },
  }
}

// BASE_PATH lets the same build target GitHub Pages project sites (e.g. /repo-name/).
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), staticNotFound()],
  build: {
    target: 'es2022',
    // Hashed build output lives apart from public/assets (unhashed art, models), so it alone can be
    // cached as immutable.
    assetsDir: 'static',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/maplibre-gl')) return 'maplibre'
          if (id.includes('node_modules/three')) return 'three'
          if (id.includes('node_modules/cytoscape')) return 'cytoscape'
          if (id.includes('node_modules/gsap')) return 'gsap'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    css: false,
    testTimeout: 15_000,
  },
})
