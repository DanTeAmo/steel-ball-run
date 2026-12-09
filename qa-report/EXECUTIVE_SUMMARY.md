# Executive summary

**Verdict: NOT READY** for a wider public release. It becomes **conditionally ready** after a small first wave of fixes.

The application is technically solid. The build, types, lint and data validation are clean, npm audit reports 0 vulnerabilities, and no secrets were found. Stress, monkey and 10-minute soak tests found no crashes, errors or memory, WebGL or listener leaks. It degrades gracefully offline, without WebGL and with broken storage or a broken 3D model, and Chromium, Firefox and WebKit behave the same.

**What blocks release is the archive's central promise: spoiler protection.**
- Every dossier's source list names Stands and abilities the reader hasn't reached (BUG-001).
- Several visible story texts state later deaths and climaxes, e.g. "Gyro is killed by Valentine" shown at chapter 83 (BUG-025).
- The About page and a "selected stage only" path also leak (BUG-003, BUG-002).

All of these are small changes in one page plus data texts. The spoiler engine itself works.

The second blocker is a **legal decision** for the owner: unlicensed official artwork in the public repo and on the deployment, a cover image with no identified source, and a fan poster still in git history.

Next most important: the Golden-ratio experiment stops drawing past 8 iterations (BUG-004). In the 3D experiment, controls used before the scene finishes loading are ignored and the reduced-motion preference is not honoured (BUG-005, BUG-007). Greek symbols display as the wrong capitals, Ω for ω (BUG-024). The deploy config serves missing files as HTML and sets no caching or security headers (BUG-006, SR-1, SR-3). On a throttled phone the home and dossiers pages take about 7 s to show their main image (oversized portraits).

**Numbers:** 95 checks planned, 91 executed (68 PASS, 23 FAIL, 4 not tested). **26 confirmed bugs**: S1 ×2, S2 ×3, S3 ×11, S4 ×10, no blockers (S0). An independent reviewer confirmed every original bug and added one S1.

**Limits:** headless browsers only. No real phones, real Safari, screen reader or real-GPU measurements, and nothing deployed.

Details: QA_REPORT.md, BUGS.md, FIX_PLAN.md.
