# QA report — Steel Ball Run: The Transcontinental Archive

**Audited:** `main` @ `765e9ad` · 2026-12-09 · Windows 11, Node 24.19 · production build via `vite preview`; Playwright Chromium, Firefox and WebKit (headless).
**Verdict: NOT READY.** It becomes **conditionally ready** after Wave 1 of FIX_PLAN.md: four small changes plus two owner decisions.

## 1. Numbers
| | |
|---|---|
| Planned checks (TEST_MATRIX) | **95** |
| Executed | **91** |
| PASS / FAIL / BLOCKED / SKIPPED / NOT TESTED | **68 / 23 / 0 / 0 / 4** |
| Confirmed bugs | **26**: S1 ×2 · S2 ×3 · S3 ×11 · S4 ×10 (S0: none) |
| Additional findings | 10 security and config items (SR-1…SR-10), 6 licensing and legal risks, 5 performance issues, 4 axe rule families |
| Automated tests added | unit: 50 tests in 3 files (32 pass, 18 `it.fails` = open bugs); e2e: 11 tests × 2 projects (10 `test.fail` + 1 control) |
| Page loads in sweeps | Chromium 312 (13 viewports), Firefox 48, WebKit 48; reviewer's spoiler sweep 230 |

Bugs by section: **Spin 9** · **Race 8** · Dossiers 2 · About 2 · Layout/hooks 2 · Spoiler core 1 · Data 1 · Deploy 1.

## 2. Most important defects
| ID | Sev/Pri | Title | Evidence |
|---|---|---|---|
| BUG-001 | S1/P0 | Every dossier's Sources list names sealed Stands and abilities (Ball Breaker, D4C, Tusk, Scary Monsters, Ticket to Ride…) | browser, screenshots, e2e ×3 |
| BUG-025 | S1/P0 | Visible texts describe later events: "Gyro is killed by Valentine" at ch. 83, "Love Train" at ch. 55, Diego's death at ch. 64 | data, browser, e2e |
| BUG-002 | S2/P1 | "Selected stage only" + `?place=` opens gated places (Gettysburg at ch. 5) | e2e with control |
| BUG-003 | S2/P1 | About page ignores progress (Stand names, Valentine, Lucy at ch. 0) | browser, e2e |
| BUG-004 | S2/P1 | Golden ratio: Iterations > 8 draws nothing new | browser, e2e, unit |
| BUG-005 | S3/P1 | Spin 02: Pause, ω and axis set before the scene loads are ignored; the UI says paused while the ball spins | browser, screenshot, e2e |
| BUG-006 | S3/P1 | Missing files served as `200 text/html` (robots.txt, assets) | curl, e2e |
| BUG-007 | S3/P1 | Spin 02 ignores `prefers-reduced-motion` (CLAUDE.md rule) | browser |
| BUG-024 | S3/P2 | ω, φ, θ rendered as Ω, Φ, Θ in uppercase labels in all three engines | browser, screenshots |
| BUG-010 | S3/P2 | Keyboard focus jumps to `<main>` after choosing a stage | browser, e2e |

The full list, with steps, root cause, files and lines, is in **BUGS.md**.

**Most problematic components:** `CharacterPage.tsx` and the data texts (spoilers), `RacePage.tsx` (gating in "selected stage only", legend markup), `RotationExperiment.tsx` (async scene sync, reduced motion), `hooks/motion.ts` `useProgress`, `vercel.json`.
**Root-cause pattern:** the spoiler *engine* is sound and defensive, but each page gates its lists by hand, and texts are written per arc rather than per chapter.

## 3. Results by area
- **Production build:** OK, no warnings. validate-data, strict `tsc` and ESLint are clean. Code splitting works (MapLibre, Three, Cytoscape and GSAP load only where used).
- **Static analysis:** no `any`, `TODO` or `FIXME`. Technical debt is listed in ARCHITECTURE.md (index-based reveal keys, `validate.ts` gaps, no ErrorBoundary around the maps).
- **Performance:** desktop LCP is at most 0.75 s everywhere except Spin 02 (1.5 s). Throttled mobile: LCP 7.4 s on home and 7.2 s on Dossiers (oversized portraits), About CLS 0.158, Spin 02 transfers 6 MB (GLB). See PERFORMANCE.md.
- **Stress and soak:** no errors, crashes or leaks.
  - Mounts: 52 Three.js and 25 MapLibre contexts were created and all were released.
  - Hammering: 100× navigation, controls, stage and spoiler changes.
  - Monkey: seed 20261209, 300 actions.
  - Soak: 10 min at 12 rad/s with flat heap, DOM and listeners, and r⊥ stable to 3 decimals (no numeric drift).
- **Negative tests:** graceful under offline tiles, offline chunks (RouteError then recovery), no WebGL (SVG and text fallbacks), throwing or corrupt storage, and a 404, corrupt or HTML GLB (plain-sphere fallback).
- **Security:** 0 npm vulnerabilities, no secrets in tree or history, no XSS sinks with user data. Missing: security headers, caching headers, an asset-path rewrite exclusion. See SECURITY.md.
- **Legal (owner decisions):** 7 unlicensed official Araki images are in the public repo and on the deployment. The home cover has no identified publication and may hint at Diego's Stand. A fan poster by an unknown artist remains in git history.
- **Accessibility:**
  - axe found contrast (48 nodes), a logo label mismatch, a button inside `<summary>` (BUG-015), and target size on map stars.
  - Manual checks found BUG-007, BUG-010 and BUG-024.
  - Text alternatives exist for the map, the graph and the 3D scene.
- **Compatibility:** no functional differences between Chromium, Firefox and WebKit. All engines render the 3D ball and both maps.
- **Maths (Spin):** φ, Fibonacci (checked against Binet), ratio errors, log-spiral growth, rotation integration, frame-rate independence and drift were all verified correct by independent unit tests. The defects are presentation and edge-case bugs (BUG-004, 014, 019, 023, 024), not wrong core maths.

## 4. Independent re-check
A separate reviewer re-checked all 24 original bugs and **confirmed all of them**. It found **BUG-025 (S1)**, showed that BUG-001 affects every dossier, and found BUG-026.
- **Severities lowered:** BUG-002, 005 and 008. BUG-006 was kept at S3, with reasons in BUGS.md.
- **Test weaknesses found and fixed:** expected-fail tests that could pass on a setup timeout; the BUG-002 test using a public place; a weak BUG-010 assertion.
- **Contradictions corrected:** two in ACCESSIBILITY.md.
- **Spoiler sweep:** 230 loads; no leaks beyond BUG-001, 003 and 025.
- **Its verdict:** NOT READY, which matches this report.

## 5. Limitations and residual risk
- Headless browsers only. **No real devices, no real Safari, no screen reader, no real GPU**: fps and WebGL context restore are untested on hardware.
- Lighthouse was not run; vitals come from PerformanceObserver.
- Vercel behaviour (headers, rewrites) is inferred from config. Nothing was deployed.
- Canon accuracy was not judged beyond the repo's own data and `docs/canon-research.md`.
- **NOT TESTED:** tab minimise/restore, long inactivity, browser zoom and high DPR, WebGL context loss on a GPU.
- Under heavy machine load, 8 unit tests (5 pre-existing) time out on 1 s `findBy` waits. This is a CI flakiness risk.
- **Out of scope:** during the session the working tree gained uncommitted changes not made by the audit (`RotationScene.ts` texture disposal, a 6.4 MB re-packed `steel-ball.glb`, `ASSETS.md`). They are not audited. The reviewer found they change no verdict, only shift RotationScene line numbers by +8.

## 6. Fix order
See FIX_PLAN.md (files, changes, tests to flip, regression risks), REGRESSION_PLAN.md and RELEASE_CHECKLIST.md.
1. **Wave 1:** BUG-001, BUG-025 (+ validator rule), BUG-002. Owner decisions on BUG-003 and the legal items.
2. **Wave 2:** BUG-005+018+007 (one component), BUG-004, BUG-008, then BUG-006 with headers and caching on a Vercel preview.
3. **Wave 3:** accessibility (BUG-010, 015, 024, contrast), BUG-012, 013, 011, 014, the assets validator, PERF-1/3.
4. **Wave 4:** S4 polish and technical debt.

## 7. Files
`qa-report/` contains: EXECUTIVE_SUMMARY.md · QA_REPORT.md · BUGS.md · TEST_MATRIX.md · ARCHITECTURE.md · PERFORMANCE.md · SECURITY.md · ACCESSIBILITY.md · COMPATIBILITY.md · REGRESSION_PLAN.md · FIX_PLAN.md · RELEASE_CHECKLIST.md · QA_PROGRESS.md · agent-notes/ · scripts/ · review-scripts/ · logs/ · screenshots/ · traces/ (empty: no Playwright traces were recorded; evidence is in logs and screenshots).
New tests: `tests/unit/qa-spin.test.ts`, `tests/unit/qa-data-race.test.ts`, `tests/unit/qa-spoilers-arch.test.tsx`, `tests/e2e/qa-regressions.spec.ts`.
