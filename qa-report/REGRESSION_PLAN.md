# Regression plan

## Run on every change
1. `npm run build`: validate-data, typecheck, Vite build.
2. `npm run lint`.
3. `npm test`: original suites plus the `qa-*` unit files. The `it.fails` tests document open bugs, so a "passed unexpectedly" failure means a fix landed: remove `.fails` in the same commit.
4. `npm run e2e`: `archive.spec.ts` and `qa-regressions.spec.ts`, against the preview on :4173. Same rule for `test.fail`.

## Run before a release (scripts in `qa-report/scripts`, need `vite preview --port 4173`)
| Script | Purpose | Pass criterion |
|---|---|---|
| `sweep.mjs <axe.min.js> chromium` (+ `"" firefox`, `"" webkit`) | 24 routes × viewports; errors, overflow, axe | no page errors or failed requests; no overflow; axe serious count not above the last run |
| `leakcheck.mjs` | spoiler leaks at low progress | every line "clean" (except documented exceptions) |
| `negative.mjs` | offline, no WebGL, broken storage, broken GLB, reduced motion, history, tabs | no `threw`; `spinAutoRotates:false` once BUG-007 is fixed |
| `stress.mjs` | remount, leak and control hammering; monkey seed 20261209 | contexts created = lost (+1 live); no errors |
| `listeners*.mjs` | listener and DOM trend | flat across rounds |
| `perf.mjs` | LCP, CLS, TBT approximations | mobile LCP < 4 s on `/` and `/dossiers` after PERF-1; CLS < 0.1 |
| `greek.mjs` | ω φ θ not uppercased | empty arrays |
| `focuscheck.mjs` | focus after stage pick | focus stays in the stage list or panel |

## Tests to add with the fixes (beyond flipping `fails`)
- A leakcheck test per character at its `firstChapter` and `firstChapter − 1`, generated from `characters.json` and `abilities.json`, for dossiers and About. Turn it into an e2e spec.
- Reduced-motion e2e for Spin 02.
- A Vercel-preview smoke checklist: deep links, missing asset → 404, CSP report-only has no violations.
- A unit test for `validate.ts` asset coverage (SR-4).

## Manual checks per release (not automatable here)
Real iPhone/Android touch on Spin 02 (two-finger, flick) and the 1890 map pinch; Safari macOS; screen-reader pass (NVDA + VoiceOver) on Race and Dossiers; a WebGL context-loss test on a real GPU (DevTools › Rendering, or the `WEBGL_lose_context` extension) to check the ball isn't black after restore.
