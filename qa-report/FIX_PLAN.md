# Fix plan (prioritised, dependency-aware)

Status: Waves 1–4 applied (see BUGS.md statuses). Still open: verification on a Vercel preview (step 9) and the legal items. Each step lists files, the change, the tests to flip from `fails` to normal, what could break, and how to check it.

## Wave 1 — P0 spoiler leaks (before any further promotion of the site)
**1. BUG-001 dossier sources**
- **Files:** `src/pages/CharacterPage.tsx:65`
- **Change:** `allSources = [...c.sourceIds, ...abilities.filter(a => canSee(a.chapter, abilityKey(a))).flatMap(a => a.sourceIds)]`. Use the same reveal key the ability block uses.
- **Tests:** flip e2e BUG-001 and the matching `it.fails` in `qa-spoilers-arch.test.tsx`.
- **Could break:** the full source list when protection is off. The existing e2e and a ch. 95 check cover it.

**1b. BUG-025 texts that outrun their gate** (content work; no code risk)
- **Files:** `src/data/relationships.json` (`rel-lucy-valentine`, `rel-diego-valentine-conflict`), `src/data/events.json` (`ev-ball-breaker`, `ev-act4`, `ev-independence-hall`, `ev-gettysburg`, `ev-d4c`, `ev-love-train`), `src/data/abilities.json` (`spin`)
- **Change:** end each text at its gate, or split the later part into a new record with the later `chapter`. Keep `sourceIds` (CLAUDE.md canon rules).
- **Guard:** a `validate.ts` rule that rejects a text citing "chapter N" with N > gate, or naming an ability, event or character gated later (prototype in `review-scripts/text-outruns-gate.mjs`).
- **Tests:** flip e2e BUG-025, and re-run the reviewer's leak sweep.

**2. BUG-002 "Selected stage only" gate** (S2/P1 after review; cheap, so it stays in this wave)
- **Files:** `src/pages/RacePage.tsx:78-83`, `:148-151`
- **Change:** in only-mode, filter `(only.has(id) || id === placeId) && placeVisible(l)`, where `placeVisible` is the same predicate the normal branch uses.
- **Tests:** flip e2e BUG-002 and `qa-data-race` D1. The control test must stay green.
- **Could break:** "Selected stage only" showing a stage's own visible places. Check `/race/4th-stage` at ch. 95.

**3. Shared fix for the class (optional but recommended):** add one helper `visibleSources(...)` / `useGatedList(...)` so future lists can't forget the gate.

## Wave 2 — P1 functional and remaining spoiler and release items
**4. BUG-005 + BUG-018 Spin 02 scene sync** (one change)
- **Files:** `src/features/spin/RotationExperiment.tsx:30-46`
- **Change:** keep `pRef.current = p` and `visibleRef`. After construction, `scene.apply(pRef.current, true)` and `scene.setRunning(inView && !document.hidden)`.
- **Tests:** flip e2e BUG-005 and the `qa-spin` rAF test.
- **Could break:** Reset, drag-to-turn (existing e2e), the telemetry interval.

**5. BUG-007 reduced motion** (depends on 4, same file)
- **Change:** `DEFAULTS.paused = prefersReducedMotion`, and disable flick inertia when reduced.
- **Tests:** add an e2e with `reducedMotion: 'reduce'` asserting the angle is stable; flip the `qa-spin` test.

**6. BUG-004 golden ratio iterations**
- **Files:** `src/hooks/motion.ts` (`useProgress`)
- **Change:** track `complete = raw >= prevMax`; when complete and not playing, follow the new max.
- **Tests:** flip e2e BUG-004 and the `qa-spin` test. Existing e2e "animates and resets" must pass.
- **Could break:** the play, pause and resume construction flow.

**7. BUG-003 About page** (needs an owner decision first)
- **Options:** (a) gate rows by `chapter` with "N credits sealed — show all (spoilers)", or (b) a single click-through "Credits contain spoilers".
- **Files:** `src/pages/AboutPage.tsx:61-63,127-138,165-177`
- **Tests:** flip e2e BUG-003.

**8. BUG-008 moment caption**
- **Files:** `src/pages/MomentPage.tsx:101-103`
- **Change:** render `figcaption` only when `artOk`.
- **Tests:** flip the `qa-data-race` test.

**9. BUG-006 rewrite + SR-1 caching + SR-3 headers** (do together; deploy to a Vercel *preview* to verify)
- **Files:** `vercel.json`, `public/_redirects`, `vite.config.ts` (`build.assetsDir: 'static'`)
- **Change:** rewrite only non-asset paths, `immutable` on `/static/*`, short cache on `/assets/*`, CSP in **report-only** first.
- **Tests:** flip e2e BUG-006. Manually check deep links `/race/7th-stage` and `/dossiers/lucy-steel` on the preview URL, `?map=modern` under the CSP, and Spin 02 (blob: textures).
- **Could break:** deep links (HIGH if the regex is wrong), MapLibre worker or tiles under CSP.

## Wave 3 — P2
**10. BUG-010 focus**
- `RootLayout.tsx:14-20`: focus `<main>` only when `section` changes. `RacePage` focuses the stage panel heading on selection. Flip e2e BUG-010.

**11. BUG-012 cross-tab**
- `SpoilerContext.tsx`: `storage` listener → `setSettings(parseSettings(e.newValue))`. Flip the unit test. Guard against write loops (the save effect writes the same value; compare before saving).

**12. BUG-013 `usePersistedState(null)`**
- Handle `initial === null`. Optionally add a validator parameter (also fixes the `{"modern":"no"}` type merging).

**13. BUG-011 two-finger flick**
- `RotationScene.ts:326-331`: zero the flick velocity and reset the cursor. Flip the unit test. Verify on a real touch device.

**14. BUG-014 Fibonacci n = 2**
- `GoldenRatioExperiment.tsx:79`: `viewBox` width `max(PHI, c.width)`.

**15. BUG-015 `<summary>` button**
- `RacePage.tsx:354-360`: move the button outside `<summary>`. Re-run axe.

**16. BUG-024 Greek symbols**
- A `<Sym>` span with `normal-case` in the Spin labels (`RotationExperiment`, `GoldenRatioExperiment`, `SpiralExperiment`, `SpinPage`, home). Re-run `scripts/greek.mjs` and expect empty lists.

**17. BUG-016 + SR-4 + SR-6 assets**
- Render non-URL `source` as text.
- Add an `assets.json` check to `validate.ts` (file exists with exact case, or `published:false`; every `public/assets` file covered; `source` is https).
- Owner: decide on `johnny-and-gyro.webp` and `horse-in-motion`.

**18. BUG-009 place gates**
- **Owner decision:** honour `place.chapter` on stage routes, or drop it for route places.

**19. PERF-1/3**
- Portrait `srcset`/`sizes`, reserve image boxes on About.
- **Measure:** `scripts/perf.mjs` mobile LCP < 4 s, CLS < 0.1.

**20. Accessibility contrast and target size**
- Review the 48 contrast nodes. Raise purple-on-ink text to ≥ 4.5:1 (or mark it decorative with `aria-hidden` where it duplicates content). Space the clustered stars.

## Wave 4 — P3
BUG-017 (`Math.min(100, …)`), BUG-019 (point-to-segment distance), BUG-020 (clip the end chapter to progress), BUG-021 (ignore 0-size boxes, min scale > 0), BUG-022, BUG-023, SR-8 (`textContent`), SR-9 (robots and OG; consider `noindex` given L-1), SR-10, tech debt in ARCHITECTURE.md.

## Dependencies
- 4 → 5 (same component and state refs).
- 9 must ship as one deploy and be checked on a preview URL.
- 3 (helper) makes 1, 7 and the BUG-020 fix simpler. Do it first if refactoring is approved.
- 7 and 18 are blocked on owner decisions.
