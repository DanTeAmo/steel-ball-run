import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// Lazy routes load their chunks on first use: on a loaded CI machine the default 1 s for
// findBy/waitFor is too short, so allow 5 s (a passing query still returns at once).
configure({ asyncUtilTimeout: 5000 })

afterEach(() => {
  cleanup()
  localStorage.clear()
})

// jsdom has no WebGL or canvas: report "no context" quietly so pages take their fallbacks.
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext
