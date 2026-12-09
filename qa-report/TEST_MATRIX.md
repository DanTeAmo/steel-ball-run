# Test matrix

Environment unless noted: production build via `vite preview` :4173, Playwright Chromium headless (SwiftShader), Windows 11. "FF" = Firefox, "WK" = WebKit (Playwright builds).
Statuses: PASS · FAIL · BLOCKED · SKIPPED · NOT TESTED. A FAIL always has a bug ID. "PASS (emulated)" means emulation, not a real device.

## A. Static and build gates
| ID | Section | Check | Expected | Actual | Status | Bug |
|---|---|---|---|---|---|---|
| ST-01 | Data | `npm run validate-data` | exit 0 | "all records valid" | PASS | — |
| ST-02 | All | `npm run typecheck` (strict) | exit 0 | exit 0 | PASS | — |
| ST-03 | All | `npm run lint` | exit 0 | exit 0, also on new test files | PASS | — |
| ST-04 | All | `npm test` (original 47) | all pass | 47/47 | PASS | — |
| ST-05 | All | `npm run build` | builds, writes 404.html | OK, no warnings | PASS | — |
| ST-06 | Deps | `npm audit` | 0 vulnerabilities | 0 | PASS | — |
| ST-07 | All | existing e2e (desktop + mobile projects) | pass | 21 passed, 3 skipped by design | PASS | — |
| ST-08 | Tests | new unit suite, 3 runs | stable | 79 passed + 18 expected-fail, identical ×3 | PASS (no flakiness) | — |
| ST-09 | Data | `assets.json` covered by validation | validated | never read by validate.ts | FAIL | SR-4 |

## B. Route × viewport sweep (`scripts/sweep.mjs`)
| ID | Scope | Expected | Actual | Status | Bug |
|---|---|---|---|---|---|
| SW-01 | Chromium, 24 routes × 13 viewports (312 loads) | no page errors, failed requests, 4xx/5xx or overflow | 0 errors, 0 failed requests; overflow only at 3840 on `/race*` | FAIL (1 case) | BUG-017 |
| SW-02 | FF, 24 routes × 2 viewports | same | 0 errors; benign warnings; 1 aborted responsive image | PASS | — |
| SW-03 | WK, 24 routes × 2 viewports | same | 0 errors | PASS | — |
| SW-04 | Unknown routes (`/definitely/not/here`, `/dossiers/nobody`, `/spin/nope`, `/race/moments/does-not-exist`) | in-app not-found page | "Not in the archive" pages with titles | PASS | — |
| SW-05 | `/race/not-a-stage` | not-found message or fallback | silently shows `/race` (no message) | PASS (acceptable fallback; noted) | — |
| SW-06 | Query `?foo=<script>` | not reflected | not reflected | PASS | — |
| SW-07 | Per-route `<title>` | unique and spoiler-safe | all 24 unique | PASS | — |
| SW-08 | axe WCAG 2.2 AA | 0 serious | 4 rule families | FAIL | BUG-015, see ACCESSIBILITY.md |

## C. Functional (per section)
| ID | Section | Scenario | Expected | Actual | Status | Bug |
|---|---|---|---|---|---|---|
| F-01 | Race | 1890 map, stars, cards, article (existing e2e) | works | works | PASS | — |
| F-02 | Race | `?map=modern`, 14 markers, stage select/close | works | works | PASS | — |
| F-03 | Race | pinch zoom (CDP touch emulation) | ×3+ scale | passes | PASS (emulated) | — |
| F-04 | Race | sealed stars at ch. 0, reveal one | no titles; reveal works | works | PASS | — |
| F-05 | Race | "Selected stage only" + gated place (Gettysburg, ch. 56, at ch. 5) | place stays sealed | place named | FAIL | BUG-002 |
| F-06 | Race | stage record at ch. 45 lists only reached places | Mackinac (ch. 52) hidden | shown | FAIL | BUG-009 |
| F-07 | Race | moment page, art withheld | no name | caption names character | FAIL | BUG-008 |
| F-08 | Race | external tiles offline | map still usable | markers and route drawn | PASS | — |
| F-09 | Race | 4K layout | no horizontal scroll | 17 px | FAIL | BUG-017 |
| F-10 | Dossiers | progress ch. 30 seals Lucy (existing e2e) | sealed | sealed | PASS | — |
| F-11 | Dossiers | sources at low progress | no sealed names | Ball Breaker, D4C, Ticket to Ride cited | FAIL | BUG-001 |
| F-12 | Dossiers | sealed dossier by direct URL | no name, art or title | neutral | PASS | — |
| F-13 | Dossiers | sealed portraits not downloaded at ch. 0 | none fetched | none fetched | PASS | — |
| F-14 | Dossiers | event chapter ranges past progress | hidden | end chapter shown | FAIL | BUG-020 |
| F-15 | Dossiers | graph has text alternative | yes | `role=img` + list | PASS | — |
| F-16 | About | at ch. 0 | no later names | Stand names, Valentine, Lucy | FAIL | BUG-003 |
| F-17 | About | credit links resolve | all valid | one link is prose → 404 | FAIL | BUG-016 |
| F-18 | Spin 01 | Fibonacci / animate / reset (existing e2e) | works | works | PASS | — |
| F-19 | Spin 01 | Iterations 8 → 12 | 12 squares | stays at 8 | FAIL | BUG-004 |
| F-20 | Spin 01 | Fibonacci n = 2 | fits the frame | cut off | FAIL | BUG-014 |
| F-21 | Spin 01/02/03 | Greek symbols in labels | ω φ θ | Ω Φ Θ | FAIL | BUG-024 |
| F-22 | Spin 02 | controls and drag (existing e2e) | works | works | PASS | — |
| F-23 | Spin 02 | pause, ω, axis before the scene loads | applied | ignored; spins | FAIL | BUG-005 |
| F-24 | Spin 02 | ω = 0, max 12, −1, 1e9, "abc" (×100) | clamped, finite | no NaN or Infinity | PASS | — |
| F-25 | Spin 02 | Reset ×30, pause ×40 | stable | stable | PASS | — |
| F-26 | Spin 02 | GLB 404, corrupt, HTML | fallback sphere | "model unavailable: plain sphere shown" | PASS | — |
| F-27 | Spin 02 | second finger during drag | no fling | unclamped fling (unit) | FAIL | BUG-011 |
| F-28 | Spin 02 | no WebGL | text fallback | shown | PASS | — |
| F-29 | Spin 02 | rotation is frame-rate independent, no drift, about its own centre | yes | verified by unit tests (agent) | PASS | — |
| F-30 | Spin 03 | spiral formulas update (existing e2e) | works | works | PASS | — |
| F-31 | Spin maths | φ, Fibonacci (Binet), ratios, log-spiral b | correct | correct | PASS | — |
| F-32 | Spin maths | arc-deviation figure | accurate | +14 % bias | FAIL | BUG-019 |
| F-33 | Deploy | missing static file | 404 | 200 text/html | FAIL | BUG-006 |
| F-34 | Data | visible texts say nothing past their gate (ch. 55 Lucy, ch. 83 Ball Breaker, …) | nothing later | "Love Train", "Gyro is killed", "he kills Valentine" | FAIL | BUG-025 |
| F-35 | Race | stage-7 photo caption before ch. 62 | neutral | "Independence Hall" | FAIL | BUG-026 |
| F-36 | All | independent spoiler sweep, 46 routes × 5 progress levels (230 loads) | no other leaks | none beyond BUG-001/003/025 | PASS | — |

## D. User scenarios from the brief (1–30)
| ID | Scenario | Status | Evidence / bug |
|---|---|---|---|
| U-01 | First visit | PASS | progress prompt, no sealed downloads (`sealedimg.mjs`) |
| U-02 | Repeat visit (persisted progress) | PASS | existing e2e |
| U-03 | All pages in sequence | PASS | sweep |
| U-04 | Fast page switching ×100 | PASS | `navigation100` |
| U-05 | Repeated button presses | PASS | rotation controls ×100, reset ×30 |
| U-06 | Double and triple clicks | PASS | `dblclick.mjs`: Pause toggles once per click, Reset ×2 stable, double-clicked stage link adds no duplicate history entry, 0 errors |
| U-07 | Several controls at once | PASS | ω, axis and direction interleaved ×100 |
| U-08 | Reload during animation | PASS | `history` (two reloads 200 ms apart) |
| U-09 | Reload while resources load | PASS | same |
| U-10 | Back / Forward | PASS | `history`, existing e2e |
| U-11 | Deep link to an inner page | PASS | sweep, existing e2e |
| U-12 | Several tabs | FAIL | BUG-012 |
| U-13 | Resize during interaction | PASS | monkey, `listeners2` resize |
| U-14 | Minimise and restore tab | NOT TESTED | `visibilitychange` path only code-reviewed (handled in RotationExperiment) |
| U-15 | Long stay (10 min soak) | PASS | flat heap, DOM and listeners; r⊥ stable (PERFORMANCE.md › Soak) |
| U-16 | Keyboard only | FAIL | BUG-010 (no trap found) |
| U-17 | Touch screen | PASS (emulated) | real device NOT TESTED |
| U-18 | Slow network | PASS | perf mobile profile; GLB slow (PERF-2) |
| U-19 | Connection lost | PASS | `chunk-offline`, `tiles-offline` |
| U-20 | Connection restored | PASS | `chunk-offline` recovery |
| U-21 | Cleared localStorage | PASS | every script starts from a fresh context |
| U-22 | Corrupt settings | PASS | `storage-corrupt`, spoiler extremes |
| U-23 | Fast spoiler toggling ×100 | PASS | `spoilerToggle100` |
| U-24 | Leave during map load | PASS | `mapRemount50` |
| U-25 | Leave during 3D load | PASS | `leave-during-glb`, `spinRemount50` |
| U-26 | Return to a closed section | PASS | remount tests |
| U-27 | Return after long inactivity | NOT TESTED | needs wall-clock idle |
| U-28 | Reduced motion | FAIL | BUG-007 |
| U-29 | Low-performance device | PASS (emulated, 4× CPU) | perf |
| U-30 | Non-existent route | PASS | SW-04 |

## E. Stress and robustness
| ID | Test | Status |
|---|---|---|
| X-01 | 100 transitions | PASS |
| X-02 | 50 + 50 Spin 02 mounts: WebGL contexts released | PASS |
| X-03 | 50 map mounts | PASS |
| X-04 | 100 ω + 100 axis/direction changes | PASS |
| X-05 | 100 stage switches | PASS |
| X-06 | 100 spoiler changes | PASS |
| X-07 | Seeded monkey (300 actions) | PASS |
| X-08 | Listener / DOM growth over repeated visits | PASS (no monotonic growth) |
| X-09 | 10-min soak (same run as U-15) | PASS |
| X-10 | Storage throws | PASS |
| X-11 | WebGL context loss and restore on a real GPU | NOT TESTED (headless only; restore path suspected: see ARCHITECTURE) |
| X-12 | Browser zoom 80–200 %, high DPR | NOT TESTED |

## Totals (counted mechanically from the rows above)
- Planned checks: **95** (U-15 and X-09 are one soak run listed in two sections)
- Executed: **91** · PASS **68** · FAIL **23** · BLOCKED **0** · SKIPPED **0** · NOT TESTED **4**
- Every FAIL row maps to a bug ID or SR finding. One bug can appear in several rows (e.g. BUG-024), and some bugs are covered only by unit tests (BUG-013, 018, 021–023).


Automated test inventory added by this audit:
- `tests/unit/qa-spin.test.ts`: 28 tests (21 pass, 7 `it.fails`)
- `tests/unit/qa-data-race.test.ts`: 10 tests (5 pass, 5 `it.fails`)
- `tests/unit/qa-spoilers-arch.test.tsx`: 12 tests (6 pass, 6 `it.fails`)
- `tests/e2e/qa-regressions.spec.ts`: 11 tests × 2 projects (10 `test.fail` + 1 control per project; BUG-010 desktop only) → 21 as expected, 1 skipped
