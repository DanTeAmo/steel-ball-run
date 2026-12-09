# QA Progress — Steel Ball Run archive audit

Resume file. Updated after each stage.

## Baseline
- Date: 2026-12-09
- Branch `main`, HEAD `765e9adbae2f91759b6797a7ce80eb1372db2e26`, working tree clean at start (the user's earlier edits had already been committed as 765e9ad).
- Node v24.19.0, npm 11.17.0, Windows 11 (Git Bash + PowerShell).
- No commits, pushes or deploys. `src/` untouched. New files only: `qa-report/**`, `tests/unit/qa-{spin,data-race}.test.ts`, `tests/unit/qa-spoilers-arch.test.tsx`, `tests/e2e/qa-regressions.spec.ts`.
- Environment change: `npx playwright install firefox webkit` (user-level Playwright cache, not the project). axe-core installed only in the session scratchpad.

## Stage log
| # | Stage | Status | Notes |
|---|---|---|---|
| 1 | Repo survey, git state | done | 9 074 lines TS/TSX in `src`, 5 unit files (47 tests), 1 e2e spec |
| 2 | Static gates | done | validate-data, typecheck, lint, unit all exit 0 |
| 3 | Production build + npm audit | done | build OK, 0 vulnerabilities |
| 4 | Parallel code review (4 subagents) | done | `agent-notes/`; 3 unit files, 18 `it.fails` verified |
| 5 | Browser audit | done | Chromium 13 viewports + axe; Firefox and WebKit at 2 viewports; leak, negative and focus scripts |
| 6 | Stress | done | `logs/stress-console.log`, `logs/stress-monkey_spinLoadRace.json`, `logs/listeners*.log` |
| 6b | Soak 10 min | done: PASS | `logs/stress-soak.json` |
| 6c | Perf | done | `logs/perf.json`, `logs/weights.log` |
| 7 | Reports | done (all 13 files) | |
| 8 | Independent re-check | done | all 24 confirmed; +BUG-025 (S1), BUG-026; 3 severities lowered; tests hardened |
| 9 | Wave 1 fixes (user approved) | done, uncommitted | BUG-001, BUG-025 (+ validator rule), BUG-002. Unit 86 pass + 14 expected-fail; e2e 44 pass, 4 skipped by design; lint, typecheck, build OK |
| 11 | Owner follow-up ("do everything, commit and push") | done | Araki © notice; 800 px portraits; d4c slug → valentines-stand with redirect; hover-card grace period (the e2e flake was a real UX gap); badges avoid stars (axe 0); fan poster removed from history; PERF-2 left as is (KTX2 would not shrink the WebP atlas) |
| 10 | Waves 2–4 (user: "finish all bugs, decide open questions") | done | All 26 bugs fixed; SR-4, SR-8, SR-9, SR-10, PERF-3, contrast, CI timeouts. Decisions listed in BUGS.md. Open: Vercel preview check, L-1–L-3 (legal, owner), PERF-1 on phones, real-device check |

## How to resume
1. `npx vite preview --port 4173 --strictPort` (background)
2. Soak: see 6b. Independent review: re-launch with the brief in this conversation (it checks BUGS.md, the tests and a spoiler sweep at progress 0/10/24/35/60).
3. Write the remaining reports and the summary in Russian, then wait for the user's permission before any fix.

## Defects
26 confirmed: see BUGS.md (S1 ×2, S2 ×3, S3 ×11, S4 ×10). Verdict: NOT READY.

## Out of scope
Uncommitted changes that appeared in the working tree during the audit (not by the audit): `src/features/spin/RotationScene.ts`, `public/assets/models/steel-ball/steel-ball.glb` (6.4 MB), `ASSETS.md`. Left untouched.
