# Confirmed defects

Audit of `main` @ `765e9ad`, 2026-12-09. Environment unless stated: Windows 11, Node 24.19, production build served by `vite preview` on :4173, Playwright 1.65 Chromium (headless, SwiftShader WebGL), 1440×900.

Every defect here has a reproduction: a browser script (`qa-report/scripts/*.mjs`), a failing-by-design test (`it.fails` / `test.fail`), or both. Each test was flipped to a normal test once to check that it fails on its stated assertion. Remove the `.fails` marker when the bug is fixed.

Severity S0–S4 and priority P0–P3 are defined in the audit brief. In this project, spoiler leaks rank high because "Sealed UI must never show names, titles or images of hidden content" is a non-negotiable rule in CLAUDE.md.

| ID | Title | Section | Sev | Pri |
|---|---|---|---|---|
| BUG-001 | ~~Dossier source list names sealed abilities (all five dossiers)~~ **fixed** | Dossiers / spoilers | S1 | P0 |
| BUG-025 | ~~Visible story texts describe events from later chapters~~ **fixed** | Data / spoilers | S1 | P0 |
| BUG-002 | ~~"Selected stage only" bypasses the place spoiler gate~~ **fixed** | Race / spoilers | S2 | P1 |
| BUG-003 | ~~About page ignores reading progress~~ **fixed**  | About / spoilers | S2 | P1 |
| BUG-004 | ~~Golden ratio: raising Iterations above 8 draws nothing new~~ **fixed**  | Spin 01 | S2 | P1 |
| BUG-005 | ~~Rotation: controls used before the 3D scene loads are ignored (UI says paused, ball spins)~~ **fixed**  | Spin 02 | S3 | P1 |
| BUG-006 | ~~Missing static files are served as `200 text/html` (SPA catch-all)~~ **fixed**  | Deploy config | S3 | P1 |
| BUG-007 | ~~Spin 02 ignores `prefers-reduced-motion`~~ **fixed**  | Spin 02 / a11y | S3 | P1 |
| BUG-008 | ~~Moment page captions withheld art with the sealed character's name~~ **fixed**  | Race / spoilers | S4 | P2 |
| BUG-009 | ~~A place's own `chapter` gate is ignored when it lies on a visible stage route~~ **fixed**  | Race / spoilers | S3 | P2 (owner decision) |
| BUG-010 | ~~Keyboard focus jumps to `<main>` when a stage is picked~~ **fixed**  | Layout / a11y | S3 | P2 |
| BUG-011 | ~~Second finger flicks the ball with an unclamped, stale speed~~ **fixed**  | Spin 02 | S3 | P2 |
| BUG-012 | ~~No cross-tab sync; a stale tab overwrites progress saved in another~~ **fixed**  | Spoilers | S3 | P2 |
| BUG-013 | ~~`usePersistedState` drops stored values when the default is `null` (legend open state never restored)~~ **fixed**  | Hooks / Race | S3 | P2 |
| BUG-014 | ~~Fibonacci tiling at 2 iterations is cut off by the viewBox~~ **fixed**  | Spin 01 | S3 | P2 |
| BUG-015 | ~~Button nested inside `<summary>` (legend)~~ **fixed**  | Race / a11y | S3 | P2 |
| BUG-016 | ~~About credit link for the cover art opens the 404 page~~ **fixed**  | About | S4 | P2 |
| BUG-017 | ~~Scrubber width is 101.2 % → horizontal scroll at 3840 px~~ **fixed**  | Race | S4 | P3 |
| BUG-018 | ~~Rotation render loop starts while the canvas is off-screen~~ **fixed**  | Spin 02 / perf | S4 | P3 |
| BUG-019 | ~~"At most X % of the height" deviation figure is about 14 % too high~~ **fixed**  | Spin 01 | S4 | P3 |
| BUG-020 | ~~Dossier event ranges show end chapters past the reader's progress~~ **fixed**  | Dossiers / spoilers | S4 | P3 |
| BUG-021 | ~~1890 map gets a negative or NaN scale in a box under 32 px or 0×0~~ **fixed**  | Race | S4 | P3 |
| BUG-022 | ~~Mixed star cluster labels sealed moments with the wrong stage and says "1 moments" (latent)~~ **fixed**  | Race | S4 | P3 |
| BUG-023 | ~~`fibonacciConstruction().pole` is garbage (latent, unused by UI)~~ **fixed**  | Spin utils | S4 | P3 |
| BUG-024 | ~~Uppercase labels turn ω, φ, θ into Ω, Φ, Θ (wrong maths notation)~~ **fixed**  | Spin / visual | S3 | P2 |
| BUG-026 | ~~Stage-7 photo caption and alt text name Independence Hall before its gate~~ **fixed**  | Race / spoilers | S4 | P3 |

Severity after the independent review: S1 ×2 · S2 ×3 · S3 ×11 · S4 ×10 = **26**. BUG-025 and BUG-026 were found by the reviewer; BUG-002 was lowered S1→S2, BUG-005 S2→S3 and BUG-008 S3→S4 on the reviewer's arguments (see the review section). BUG-006 stays S3: the reviewer proposed S4, but it breaks `robots.txt` and turns missing-asset errors into misleading parse errors.

---

### BUG-001 — Dossier source list names sealed abilities
- **Section / category:** Dossiers · spoiler leak
- **Severity / priority:** S1 / P0
- **Preconditions:** spoiler protection on, progress below a character's later abilities
- **Steps:** set progress to ch. 1 → open `/dossiers/gyro-zeppeli` → scroll to "Sources"
- **Expected:** sources only for content the reader can see
- **Actual:** links titled "JoJo Wiki: Ball Breaker" (ch. 83) and "JoJo Wiki: Saint's Corpse" (ch. 30). At ch. 25 Valentine's page cites "Dirty Deeds Done Dirt Cheap" (ch. 61); at ch. 36 Lucy's page cites "Ticket to Ride" (ch. 71). The independent review showed it affects **every** dossier: at ch. 10 Johnny's cites "Tusk" and Diego's cites "Scary Monsters" (`screenshots/NEW-ch10_*`).
- **Frequency:** 100 %
- **Root cause:** `src/pages/CharacterPage.tsx:65` builds `allSources` from every ability, sealed ones included. It is rendered at `:358` (`<SourceList ids={allSources} />`).
- **Evidence:** `logs/leakcheck.log`, `screenshots/leak-ch1_dossiers_gyro_zeppeli.png`, e2e `qa-regressions.spec.ts` › BUG-001, unit `qa-spoilers-arch.test.tsx`
- **Impact:** names the protagonists' late-story abilities to first-time readers, the exact thing the archive promises to prevent
- **Fix:** collect sources only from abilities that pass `canSee(a.chapter, revealKey)`
- **Regression risk:** low. Check that fully revealed dossiers still list every source.
- **Regression tests:** e2e BUG-001; extend `leakcheck.mjs` to every character at `firstChapter`
- **Status:** **Fixed** (Wave 1, uncommitted): `CharacterPage.tsx` cites only abilities passing `canSee(chapter, 'ability:id')` and, when set, the `namedChapter` gate. Tests flipped: 3 unit, 3 e2e, plus an e2e control at full progress.

### BUG-002 — "Selected stage only" bypasses the place spoiler gate
- **Section / category:** Race · spoiler leak
- **Severity / priority:** S2 / P1. Needs the non-default toggle plus a `?place=` link; lowered from S1 after review.
- **Steps:** progress ch. 5 → turn on "Selected stage only" (persisted as `sbr:race:only-selected`) → open `/race/1st-stage?place=trinity-church`
- **Expected:** sealed place record ("This place", as with the mode off)
- **Actual:** full place record headed "TRINITY CHURCH" with its note (place gated at ch. 91)
- **Frequency:** 100 %
- **Root cause:** `src/pages/RacePage.tsx:78-83`. In only-mode the filter is `only.has(l.id) || l.id === placeId` with no chapter check, and the panel (`:148-151`) treats any id in `visibleLocations` as visible. By code reading, the same branch also draws named MapLibre markers for a sealed selected stage (`/race/9th-stage?map=modern`); this was not reproduced because headless WebGL could not be inspected for marker labels.
- **Evidence:** `screenshots/R1-place-only-true.png` vs `R1-place-only-false.png`, e2e BUG-002 with a passing control test, unit `qa-data-race.test.ts`
- **Fix:** in only-mode, intersect with the normal gate
- **Regression risk:** low–medium. "Selected stage only" must still show the stage's own visible places.
- **Status:** **Fixed** (Wave 1, uncommitted): `RacePage.tsx` intersects "selected stage only" with the normal visibility rule. Unit and e2e flipped; verified on the modern map: a sealed 9th stage at ch. 5 now draws 0 markers (it drew named markers before), a visible stage keeps its places.

### BUG-025 — Visible story texts describe events from later chapters
- **Section / category:** Data (`relationships.json`, `events.json`, `abilities.json`) · spoiler leak
- **Severity / priority:** S1 / P0
- **Found by:** independent reviewer; re-verified in the data and the browser
- **Steps:** progress ch. 55 → `/dossiers/lucy-steel` (or ch. 83 → `/race/moments/ball-breaker`)
- **Expected:** a record visible at chapter N says nothing that happens after N
- **Actual:** the gating code is correct, but the texts outrun their own gate:
  - `rel-lucy-valentine` (gate 50): "…uses her, as the Corpse's host, to power Love Train" (ch. 77)
  - `rel-diego-valentine-conflict` (gate 64): "…ends with Diego's death in chapter 76"
  - `ev-ball-breaker` (gate 83): "In chapter 84 Gyro is killed by Valentine"
  - `ev-act4` (gate 85): "In chapter 89 he kills Valentine…"
  - `ev-independence-hall` (gate 62): "In chapter 64 Diego infiltrates…"
  - `ev-gettysburg` (gate 56) names Tusk ACT3 (ch. 59)
  - minor: `abilities.json` `spin` (gate 43, cites ch. 54); `ev-d4c`, `ev-love-train` one chapter early
- **Frequency:** 100 % at the progress values above
- **Root cause:** content: a record's prose summarises its whole arc, while its `chapter` gate marks where it begins. Nothing in `validate.ts` compares cited chapters or later-gated names with the record's gate.
- **Evidence:** `logs/verify-new.log`, `screenshots/NEW-ch55_dossiers_lucy_steel.png`, `NEW-ch83_race_moments_ball_breaker.png`, e2e BUG-025, reviewer's `review-scripts/text-outruns-gate.mjs` and `review-scripts/out/leak-sweep.log`
- **Impact:** major deaths and the climax are revealed to readers a few chapters short of them, which is the worst kind of leak for this site
- **Fix:** split such texts. Either keep the gated part in the record and move the rest into a separate record gated at the later chapter, or end the text at the gate. Add a validator rule: no "chapter N" with N > gate, and no names of abilities, events or characters gated after the record.
- **Regression risk:** content only. Canon wording must stay sourced (CLAUDE.md).
- **Status:** **Fixed** (Wave 1, uncommitted): 11 texts trimmed to their gate (8 events, 2 relationships, Valentine biography[1]); `ev-d4c` retitled "Valentine's Stand" (name sealed until ch. 62 per canon notes). Every removed fact already exists as its own correctly gated record. New validator rule `textsOutrunningGates` in `validate.ts` (chapter citations and recorded names vs gate) runs on every build; 3 new unit tests; e2e flipped.

### BUG-003 — About page ignores reading progress
- **Section / category:** About · spoiler leak
- **Severity / priority:** S2 / P1
- **Steps:** progress ch. 0 → `/about`
- **Actual:** the sources table lists every source title (Stand names such as "Dirty Deeds Done Dirt Cheap", "Tusk", "Ball Breaker", plus "Lucy Steel"). The asset table lists captions such as "Funny Valentine — chapter 72 figure", and the prose names "Funny Valentine's printed age".
- **Root cause:** `src/pages/AboutPage.tsx:61-63` (prose), `:127-138` (sources), `:165-177` (assets) render unconditionally
- **Evidence:** `logs/leakcheck.log`, `screenshots/leak-ch0_about.png`, e2e BUG-003
- **Impact:** a visitor reading the credits sees names they haven't reached. Severity is below BUG-001 because About is a credits page that is less likely to be read mid-story.
- **Fix (needs an owner decision):** gate rows by chapter, with one "N entries sealed" line. Attribution must stay reachable, for example behind an explicit "show all credits (spoilers)" toggle.
- **Status:** **Fixed** (Wave 2–4): About credits are gated: a source opens at the first chapter any record cites it (and not before the Stand/character/place in its title is reached); an asset opens when the names in its title are reached. Sealed rows collapse into one line with a "Show all credits (spoilers)" button. Prose no longer names Valentine, the Green Tomb, Sugar Mountain or Kansas City. Unit and e2e flipped, plus toggle and spoilers-off tests.

### BUG-004 — Golden ratio: raising Iterations above 8 draws nothing new
- **Section:** Spin · Experiment 01 · functional
- **Severity / priority:** S2 / P1
- **Steps:** `/spin/golden-ratio` → Iterations slider 8 → 12
- **Expected:** 12 squares / quarter-turns
- **Actual:** the drawing stays at 8 (10 `<rect>`s at both values). The read-outs say 12, and the play button switches to "RESUME".
- **Root cause:** `src/hooks/motion.ts` `useProgress` initialises progress with `useState(max)` and clamps `value = Math.min(raw, max)`. Progress only returns to `max` on mount, reset or play, so a larger `max` leaves it short. Used at `GoldenRatioExperiment.tsx:41,105`.
- **Evidence:** `logs/verify-agents.log`, `screenshots/BUG-golden-iterations.png`, e2e BUG-004, unit `qa-spin.test.ts`
- **Fix:** when progress was complete and not playing, follow `max`, or call `prog.reset()` on change
- **Regression risk:** low. The "Animate construction" / pause / resume flow must still work (existing e2e covers it).
- **Status:** **Fixed** (Wave 2–4): `useProgress` follows `max` once the construction is complete. Unit and e2e flipped.

### BUG-005 — Rotation: controls used before the 3D scene loads are ignored
- **Section:** Spin · Experiment 02 · state synchronisation (race condition)
- **Severity / priority:** S3 / P1 (lowered from S2 after review: transient, and fixed by the next control change)
- **Preconditions:** a slow network or a slow device, so the Three.js chunk or GLB takes a moment
- **Steps:** open `/spin/rotational-dynamics` → before the ball appears, press Pause (or change ω, axis, direction)
- **Expected:** the scene starts paused, or with the chosen parameters
- **Actual:** the button says "RESUME" (paused) but the ball spins at the default 2 rad/s. Swept angle went 0.8 → 10.4 rad over 10 s. Axis or ω changes are likewise lost until the user touches that control again.
- **Frequency:** 100 % when the input happens before the scene exists (reproduced with a 3 s chunk delay)
- **Root cause:** `src/features/spin/RotationExperiment.tsx:30-46`. The scene is built from `DEFAULTS` inside the async import, and `useEffect(() => sceneRef.current?.apply(p), [p])` already ran (with a null ref) when `p` changed.
- **Evidence:** `scripts/verify-spinrace.mjs` output in this report, `screenshots/BUG-005-paused-but-spinning.png`, e2e BUG-005
- **Fix:** construct with the current params (keep `p` in a ref) or call `apply(pRef.current, true)` right after construction
- **Regression risk:** low. Check Reset and the drag-to-turn e2e.
- **Status:** **Fixed** (Wave 2–4): The scene is built from the latest controls and visibility (`pRef`, `runRef`), not from DEFAULTS. Unit and e2e flipped.

### BUG-006 — Missing static files are served as `200 text/html`
- **Section:** Deploy config (`vercel.json`, `public/_redirects`) · release
- **Severity / priority:** S3 / P1
- **Steps:** `GET /assets/models/steel-ball/missing.glb`, `GET /robots.txt`
- **Expected:** 404
- **Actual:** `200 text/html` (the app shell). The GLB loader then fails with `SyntaxError: Unexpected token '<'` (reproduced: `logs/negative.json`, `glb-html`). Crawlers see soft-404s, and an old chunk after a redeploy gets HTML. RouteError catches that last case.
- **Root cause:** `vercel.json` rewrites `/(.*)` → `/index.html`. `_redirects` has `/* /index.html 200`. `vite preview` behaves the same.
- **Evidence:** curl results above, e2e BUG-006, `agent-notes/security-release.md` SR-2
- **Fix:** exclude `/assets/` (and files with an extension) from the rewrite, e.g. `"source": "/((?!assets/|.*\\.[a-z0-9]+$).*)"`
- **Regression risk:** medium. Deep links such as `/race/7th-stage` must still rewrite; test on a Vercel preview.
- **Status:** **Fixed** (Wave 2–4): `vite build.assetsDir: 'static'` separates hashed output from `public/assets`. `vercel.json` rewrites everything except `/static/`, `/assets/`, favicon and robots, so missing files 404; `vite preview` mirrors it (`staticNotFound` plugin). e2e flipped, plus a deep-link control. **Not yet verified on a Vercel preview.** `public/_redirects` (Cloudflare Pages) unchanged: its rules cannot return 404.

### BUG-007 — Spin 02 ignores `prefers-reduced-motion`
- **Severity / priority:** S3 / P1 (breaks a CLAUDE.md rule)
- **Steps:** emulate `reducedMotion: 'reduce'` → `/spin/rotational-dynamics`
- **Actual:** the ball auto-rotates (angle 7.1 → 9.2 rad in 1.5 s), and flick inertia also stays on. The home page correctly runs no CSS animations.
- **Root cause:** nothing in `features/spin` reads the preference. Scene starts with `paused: false` (`RotationExperiment.tsx:8-16, 35-36`).
- **Evidence:** `logs/negative.json` › `reduced-motion`; unit `qa-spin.test.ts`
- **Fix:** start paused when `useReducedMotion()` is true, and keep the manual controls
- **Status:** **Fixed** (Wave 2–4): With prefers-reduced-motion the ball starts paused and a flick does not keep spinning. Unit flipped, new e2e.

### BUG-008 — Moment page captions withheld art with the sealed character's name
- **Severity / priority:** S4 / P2 (lowered after review: the reader unsealed this moment, and its text already names the person)
- **Steps:** progress ch. 10 → `/race/moments/d4c` → "Reveal" this moment only
- **Actual:** the image is withheld (Valentine's dossier opens at ch. 25), but the figcaption reads "Funny Valentine, artwork by Hirohiko Araki — © Hirohiko Araki / Shueisha". The same happens on `ticket-to-ride` (Lucy).
- **Root cause:** `src/pages/MomentPage.tsx:101-103` renders the caption regardless of `artOk`
- **Evidence:** `screenshots/M1-moment-caption.png`, unit `qa-data-race.test.ts`
- **Fix:** render the caption only with the art, or use a neutral "Artwork sealed"
- **Status:** **Fixed** (Wave 2–4): The caption is rendered only with the picture. Unit flipped.

### BUG-009 — A place's own chapter gate is ignored on visible stage routes
- **Severity / priority:** S3 / P2. Owner decision: is a stage's announced goal public?
- **Steps:** progress ch. 45 → `/race/6th-stage`
- **Actual:** "Straits of Mackinac" (place gated ch. 52) appears in the stage record's photo caption and "Mapped places", and clicking it opens the full place panel
- **Root cause:** `RacePage.tsx:82` (`viaStages.has(l.id)`) and `StagePanel.tsx:23,169-174` skip the place's `chapter`
- **Evidence:** `screenshots/BUG-mackinac-ch45.png`, `agent-notes/race-data.md` potential #1
- **Fix:** either honour `place.chapter` everywhere or remove the field for route places (document the decision)
- **Status:** **Fixed** (Wave 2–4): Decision: honour `place.chapter` everywhere. A place on a visible stage stays sealed until its chapter (map markers, "Mapped places" via GatedList); a stage unsealed by hand shows all its places. New unit tests with a control.

### BUG-010 — Keyboard focus jumps to `<main>` when a stage is picked
- **Severity / priority:** S3 / P2 (WCAG 2.4.3 Focus Order)
- **Steps:** `/race`, Tab to the "Cañon City to Kansas City" stage link, Enter
- **Actual:** focus lands on `<main>`. The next Tab goes to the **1st** stage link, not the 5th stage or the opened record.
- **Root cause:** `src/components/layout/RootLayout.tsx:14-20` focuses `<main>` on every `pathname` change, including in-page selection where the Race page stays mounted
- **Evidence:** `scripts/focuscheck.mjs` output, e2e BUG-010
- **Fix:** focus `<main>` only when the top-level section changes, and move focus to the stage panel heading on selection
- **Status:** **Fixed** (Wave 2–4): `RootLayout` keeps focus when the focused control is still inside `<main>`. Unit and e2e flipped.

### BUG-011 — Second finger flicks the ball with an unclamped, stale speed
- **Severity / priority:** S3 / P2
- **Steps (touch):** drag the ball with one finger, hold still more than 80 ms, then put down a second finger
- **Actual:** the ball is flung at the last drag velocity (test: 261.8 rad/s against the 30 rad/s cap; 1.92 rad turned in the next frame)
- **Root cause:** `src/features/spin/RotationScene.ts:328-331` sets `drag = null` on the second pointer without clearing the flick. The cap and the hold rule live only in `onPointerUp` (`:363-370`, `:401`).
- **Evidence:** unit `qa-spin.test.ts` (`it.fails`)
- **Fix:** clear the flick velocity (and the grabbing cursor) in the `pointers.size > 1` branch
- **Status:** **Fixed** (Wave 2–4): A second finger zeroes the flick and resets the cursor. Unit tests flipped.. Not reproduced on a real touch device.

### BUG-012 — No cross-tab sync; a stale tab overwrites progress saved in another
- **Severity / priority:** S3 / P2
- **Steps:** tab A at ch. 0, tab B sets ch. 50 → in tab A, unseal one record
- **Actual:** storage is rewritten with ch. 0 + that record, and tab B's ch. 50 is lost. Tab A never reflects B's change without a reload (`logs/negative.json` › `two-tabs`).
- **Root cause:** `src/features/spoilers/SpoilerContext.tsx:26-29` saves the whole object and has no `storage` listener
- **Evidence:** unit `qa-spoilers-arch.test.tsx`; browser `two-tabs`
- **Fix:** listen for `storage` on `tca.spoilers.v1` and `setSettings(parseSettings(e.newValue))`
- **Status:** **Fixed** (Wave 2–4): `SpoilerProvider` adopts settings from a `storage` event; an equal value keeps the same object, so tabs do not echo. Unit flipped.

### BUG-013 — `usePersistedState` drops stored values when the default is `null`
- **Severity / priority:** S3 / P2
- **Actual:** `sbr:race:legend-open` (`RacePage.tsx:45-48`, default `null`) is never restored after reload. `typeof null === 'object'` is not handled, and a stored `false` fails the `typeof parsed === typeof initial` check.
- **Root cause:** `src/hooks/usePersistedState.ts:10-13`
- **Evidence:** unit `qa-data-race.test.ts`
- **Fix:** treat `initial === null` explicitly, or accept a validator
- **Status:** **Fixed** (Wave 2–4): A `null` default accepts the stored value. Unit flipped.

### BUG-014 — Fibonacci tiling at 2 iterations is cut off
- **Severity / priority:** S3 / P2
- **Root cause:** `GoldenRatioExperiment.tsx:79` sizes the viewBox for width φ, but at n = 2 the rectangle is 2 × 1, so the second square ends at x = 1200 against a viewBox edge of ≈ 1011
- **Evidence:** unit `qa-spin.test.ts`
- **Fix:** viewBox width `max(PHI, c.width)`, or minimum 3 in Fibonacci mode
- **Status:** **Fixed** (Wave 2–4): The viewBox and clip use `max(φ, width)`. Unit flipped.

### BUG-015 — Button nested inside `<summary>` (legend)
- **Severity / priority:** S3 / P2 (axe `nested-interactive`, serious)
- **Location:** `src/pages/RacePage.tsx:354-360`. The "Hide legend" `<button>` sits inside the `<summary>`, so screen readers announce a control within a control and the summary's toggle and the button can conflict.
- **Evidence:** `logs/sweep-chromium.json` (all `/race*` routes)
- **Fix:** move the button out of `<summary>` (position it absolutely over it)
- **Status:** **Fixed** (Wave 2–4): The Hide-legend button sits beside `<summary>` in a shared positioned wrapper (also visible when the legend is closed). Checked by screenshot.

### BUG-016 — About credit link for the cover art opens the 404 page
- **Severity / priority:** S4 / P2
- **Root cause:** `AboutPage.tsx:168` uses `a.source` as `href`. For `art-cover-pointing` the value is prose ("Supplied by the site owner; publication not yet identified"), so the browser resolves it as a relative URL.
- **Fix:** render non-URL sources as text; validate `source` in `validate.ts`
- **Status:** **Fixed** (Wave 2–4): A non-URL `source` is printed as text. `validate-data` now checks the asset register (SR-4).

### BUG-017 — Scrubber width 101.2 % → horizontal scroll at 3840 px
- **Severity / priority:** S4 / P3
- **Root cause:** `src/features/race/RaceTimeline.tsx:146` sets `width: X(limit) + 1.2 %`, which is 101.2 % at `limit = 95`. At 3840×2160 the document scrolls 17 px sideways.
- **Evidence:** `logs/sweep-chromium.json`, `screenshots/BUG-4k-overflow_race.png`
- **Fix:** `Math.min(100, …)`
- **Status:** **Fixed** (Wave 2–4): `Math.min(100, …)`.

### BUG-018 — Rotation render loop starts while off-screen
- **Severity / priority:** S4 / P3 (battery)
- **Root cause:** `RotationExperiment.tsx:35-36` calls `setRunning(true)` unconditionally after the async import. The visibility effect already ran with a null ref.
- **Fix:** start with `inView && !document.hidden` read from a ref
- **Status:** **Fixed** (Wave 2–4): Fixed with BUG-005: the loop starts only if the canvas is visible. Unit flipped.

### BUG-019 — Arc deviation figure about 14 % too high
- **Severity / priority:** S4 / P3
- **Root cause:** `src/utils/golden.ts:134-147` measures to the nearest sample point instead of the nearest segment. The page shows 1.32 %; a dense reference gives 1.154 %.
- **Status:** **Fixed** (Wave 2–4): Point-to-segment distance; the unit test now requires < 2 % of the dense reference (was < 15 %).

### BUG-020 — Event ranges show end chapters past progress
- **Severity / priority:** S4 / P3
- **Root cause:** `CharacterPage.tsx:296` prints `ch. start–end` even when `end > maxChapter`, which hints at how long an arc lasts
- **Status:** **Fixed** (Wave 2–4): `ChapterTag` drops an end chapter past progress everywhere (dossier events, moments, stage panel). New unit test, red without the fix.

### BUG-021 — 1890 map negative or NaN scale in a tiny box
- **Severity / priority:** S4 / P3
- **Root cause:** `AntiqueMap.tsx:184-212`, `mapView.ts:11`: `size.w - 32` goes negative. `clamp` allows `s = 0`, and the next zoom divides by zero.
- **Evidence:** unit `qa-data-race.test.ts`
- **Status:** **Fixed** (Wave 2–4): Home scale and minimum zoom are clamped to ≥ 1e-3. Unit flipped. (only when hidden or in a box under 32 px)

### BUG-022 — Mixed star cluster label (latent)
- **Severity / priority:** S4 / P3
- **Root cause:** `AntiqueMap.tsx:576` takes the stage of the cluster's first item and does not pluralise correctly. No cluster in today's data mixes stages.
- **Status:** **Fixed** (Wave 2–4): The label names the sealed moments' own stages and says "1 moment". Unit flipped.

### BUG-023 — `fibonacciConstruction().pole` garbage (latent)
- **Severity / priority:** S4 / P3
- **Root cause:** `golden.ts:64,125-131` keeps cutting 40 times past the rectangle, so cut sizes go negative and the pole is at x ≈ 98 516 for n = 6. The UI does not use it.
- **Status:** **Fixed** (Wave 2–4): The construction stops when the rectangle is used up. Unit flipped.

### BUG-024 — Uppercase labels turn ω, φ, θ into Ω, Φ, Θ
- **Section:** Spin (all three experiments) and the Spin index · visual / content correctness
- **Severity / priority:** S3 / P2. In a page that teaches notation, Ω (ohm, or a different quantity) replaces ω (angular velocity).
- **Steps:** open `/spin/rotational-dynamics` and look at the slider label
- **Actual:** "ANGULAR VELOCITY Ω", "Ω (SIGNED)". `/spin/golden-ratio`: "GOLDEN (Φ)", "F(K+1)/F(K) AGAINST Φ". `/spin/spiral-geometry`: "R AT Θ = 0". The same happens in Chromium, Firefox and WebKit (`screenshots/glyph-omega-*.png`).
- **Root cause:** `.label` / `.poster` apply `text-transform: uppercase`, which maps Greek lowercase to capitals. The DOM text is correct, so accessible names are fine.
- **Evidence:** `scripts/greek.mjs` output (list above)
- **Fix:** wrap symbols in `<span className="normal-case">`, or add a small `<Sym>` component
- **Status:** **Fixed** (Wave 2–4): Shared `<Greek>` keeps lowercase Greek letters lowercase in all control labels; φ on /spin and home, and the F(k+1)/F(k) caption fixed. `greek.mjs` reports no hits.

### BUG-026 — Stage-7 photo caption and alt text name Independence Hall before its gate
- **Severity / priority:** S4 / P3 (same class as BUG-009)
- **Found by:** independent reviewer
- **Actual:** from ch. 56 (stage 7 opens) the stage photo's caption and `alt` say "Independence Hall", while the place and its event are gated at ch. 62
- **Fix:** neutral caption until ch. 62, or accept it as the stage's public goal (owner decision, together with BUG-009)
- **Status:** **Fixed** (Wave 2–4): Decision (with BUG-009): the stage photo caption and alt are neutral ("Stage 7, a period photograph") until the pictured place is reached. New unit test.

---

## Independent review (summary)
Full notes: `agent-notes/independent-review.md`.
- All 24 original bugs were re-checked and **confirmed**; none is a false positive. The BUG-011 line number was corrected to `:328-331`.
- **New defects:** BUG-025 (S1); BUG-001 widened to all dossiers; BUG-026 (S4).
- **Spoiler sweep:** 46 routes × progress {0, 10, 24, 35, 60}, 230 loads. Other than BUG-001, BUG-003 and BUG-025, nothing leaked: sealed stages and dossiers, all 24 moment pages, prev/next links, stage winners, the relationship graph, Spin and home were clean.
- **Test quality issues raised, and what changed:**
  1. Expected-fail tests could pass on a setup timeout. Preconditions now wait 20 s, so the failure lands on the leak assertion (checked for each test in `logs/e2e-qa-regressions.json`).
  2. The BUG-002 test used Trinity Church, which this report calls public. It now uses Gettysburg (gated ch. 56, on no route) and has a control that passes.
  3. BUG-010 only asserted "not `<main>`". It now requires focus on the 4th-stage link or inside the stage record.
  4. BUG-001 was covered on one dossier only. Now Gyro, Johnny and Diego are covered, and a BUG-025 test was added.
  5. BUG-006 tests `vite preview`, not Vercel. Noted in the test: a `vercel.json` fix must also be checked on a preview deploy.
  6. **Under heavy load, 8 unit tests failed on 1-second `findBy` timeouts, 5 of them pre-existing.** Idle runs are stable (3 × identical). This is a CI flakiness risk: raise the `findBy` timeout or the test timeout in CI.

## Rejected or downgraded (false positives)
- **"Trinity Church" visible at ch. 0** on `/race` intro, legend, start marker. The race's announced finish line is public from the start, so this is not a leak; recorded in BUG-009's decision.
- **Firefox "WebGL context was lost" warning** comes from `utils/webgl.ts`, which deliberately calls `loseContext()` on its probe canvas. Benign.
- **Firefox `generateMipmap … lazy initialization` warnings** are a perf note from the cube env map, not a defect.
- **Dev server `/race?map=modern` timeout:** `networkidle` never settles because external tiles keep streaming. Not an app error.
- **My first BUG-005 and BUG-010 e2e drafts passed for the wrong reason** (assertions ran before the scene or effect existed). Both were rewritten and re-verified.
