# Release checklist

Status as of this audit (`765e9ad`). ☐ = open, ☑ = met.

## Blocking (must be met)
- ☑ BUG-001 fixed: dossier sources respect spoiler progress
- ☑ BUG-025 fixed: no visible text describes events past its gate (plus the validator rule)
- ☑ BUG-002 fixed: "Selected stage only" respects place gates
- ☐ Owner decision taken and applied for the About page (BUG-003)
- ☐ Legal: owner has consciously accepted or mitigated L-1 (unlicensed Araki art in public repo and deploy) and L-2 (unverified cover provenance, possible "DIODIO" spoiler on the home cover)
- ☑ Build, typecheck, lint, data validation, unit and e2e green
- ☑ `npm audit`: 0 vulnerabilities; no secrets in tree or history
- ☑ No crash, error or leak under stress, negative and monkey testing (Chromium)

## Should be met
- ☐ BUG-004, BUG-005, BUG-007, BUG-008 fixed
- ☐ CI: raise `findBy` and test timeouts (8 unit tests timed out under heavy load; stable when idle)
- ☐ BUG-006 / SR-1 / SR-3: rewrite excludes assets; caching and security headers verified on a Vercel preview
- ☐ BUG-010, BUG-015, BUG-024 and the contrast review (accessibility)
- ☐ PERF-1: mobile LCP < 4 s on home and Dossiers
- ☐ `robots.txt` decision (index or `noindex` while L-1 is open)

## Verification before promoting to production
- ☐ All `test.fail`/`it.fails` for fixed bugs converted to normal tests and green
- ☐ `qa-report/scripts` release run (see REGRESSION_PLAN.md) clean
- ☐ Manual: real iOS Safari and Android Chrome check of Race, Spin 02 and the spoiler panel
- ☐ Deep links on the preview URL: `/race/7th-stage`, `/race/moments/race-start`, `/dossiers/gyro-zeppeli`, `/spin/rotational-dynamics`, `/about`, and a 404 route
