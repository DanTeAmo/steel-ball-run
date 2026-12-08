// GitHub Pages serves 404.html for unknown paths; a copy of index.html lets deep links such as
// /race/7th-stage boot the client router. Cloudflare Pages uses public/_redirects, Vercel vercel.json.
import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const dist = (p) => fileURLToPath(new URL(`../dist/${p}`, import.meta.url))
if (!existsSync(dist('index.html')))
  throw new Error('dist/index.html missing: run vite build first')
copyFileSync(dist('index.html'), dist('404.html'))
console.log('SPA fallback: dist/404.html written')
