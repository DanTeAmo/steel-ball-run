# Release checklist

Status as of this audit (`765e9ad`). ☐ = open, ☑ = met.

## Blocking (must be met)
- ☑ BUG-001 fixed: dossier sources respect spoiler progress
- ☑ BUG-025 fixed: no visible text describes events past its gate (plus the validator rule)
- ☑ BUG-002 fixed: "Selected stage only" respects place gates
- ☑ About page (BUG-003): credits gated by progress, "show all credits" toggle (decision taken in the fix pass, to confirm with the owner)
- ☐ Legal: owner has consciously accepted or mitigated L-1 (unlicensed Araki art in public repo and deploy) and L-2 (unverified cover provenance, possible "DIODIO" spoiler on the home cover)
- ☑ Build, typecheck, lint, data validation, unit and e2e green
- ☑ `npm audit`: 0 vulnerabilities; no secrets in tree or history
- ☑ No crash, error or leak under stress, negative and monkey testing (Chromium)

## Should be met
- ☑ BUG-004, BUG-005, BUG-007, BUG-008 fixed
- ☑ CI: `findBy`/`waitFor` 5 s and test timeout 15 s (tests/setup.ts, vite.config.ts); e2e canvas preconditions 20 s (8 unit tests timed out under heavy load; stable when idle)
- ◐ BUG-006 / SR-1 / SR-3: rewrite excludes assets, caching and headers (CSP report-only) written in vercel.json and mirrored by `vite preview`; **still to verify on a Vercel preview**
- ☑ BUG-010, BUG-015, BUG-024 fixed; contrast 42 → 0 axe nodes (`logs/contrast-after.log`). Target size of overlapping stage badges left to the map work in progress
- ◐ PERF-1: 480 px portrait copies + `srcset`: desktop home portraits ≈ 1.5 MB → 0.38 MB. Phones (2.6× density) still take the full file by design; mobile LCP not re-measured
- ☑ `robots.txt`: pages indexable, `/assets/characters/` disallowed (keeps the unlicensed art out of image search); OG tags without an image

## Verification before promoting to production
- ☑ All `test.fail`/`it.fails` converted to normal tests and green (unit 107, e2e 48 + 4 skipped by design)
- ☐ `qa-report/scripts` release run (see REGRESSION_PLAN.md) clean
- ☐ Manual: real iOS Safari and Android Chrome check of Race, Spin 02 and the spoiler panel
- ☐ Deep links on the preview URL: `/race/7th-stage`, `/race/moments/race-start`, `/dossiers/gyro-zeppeli`, `/spin/rotational-dynamics`, `/about`, and a 404 route
