# QA notes: Map & Data (race-data)

Scope: `src/data/*`, `scripts/validate-data.mjs`, `src/features/race/*`, `src/pages/RacePage.tsx`,
`src/pages/MomentPage.tsx`, `src/utils/projection.ts`, the existing data/mapView/moments tests.
Test file: `tests/unit/qa-data-race.test.ts` (5 regression guards that pass, plus 5 `it.fails` for
confirmed defects; each `it.fails` was checked as a plain `it` to make sure it fails for the stated reason).
`npm run validate-data`: passes. Full unit suite: passes, including the expected failures.

## Confirmed defects

### D1. "Selected stage only" mode skips the spoiler gate for places (S1, spoiler leak)
- **Where:** `src/pages/RacePage.tsx:78-83` (`visibleLocations`), `:148-151` (panel choice)
- **Evidence:** test `a sealed place opened by ?place= stays sealed in "selected stage only" mode`.
  With `sbr:race:only-selected = true` and reading progress at ch. 5, `/race/1st-stage?place=trinity-church`
  renders the `LocationPanel` (`<h2 id="loc-trinity-church">Trinity Church</h2>`, plus the note "The finish
  line of the race…"). Trinity Church is gated at ch. 91. A control test with the mode off shows "Sealed until".
- **Root cause:** when `only` is set, the filter returns `only.has(l.id) || l.id === placeId` with no chapter
  check. The panel then accepts a place as soon as it is in `visibleLocations`
  (`canSee(...) || visibleLocations.some(...)`), so the seal is skipped.
  The same branch also adds every `routeLocationIds` entry of the selected stage, *even if that stage
  is sealed*. Example: `/race/9th-stage?map=modern` at ch. 5 with the mode on makes RaceMap draw named markers
  for Union Beach, Coney Island, Brooklyn Bridge and Trinity Church. The route line is correctly
  withheld because `visibleStages` keeps the gate. (This is inferred from the code: jsdom has no WebGL, so the
  test only exercises the panel path.)
- **Fix:** in only-mode, intersect with the normal gate:
  `(only.has(l.id) && (l.chapter <= view || viaStages.has(l.id))) || ...`, and drop the bare `l.id === placeId`.
  Gate the panel on `canSee(loc.chapter, place:key) || (l.chapter <= view || viaStages.has(l.id))`
  and do not reuse `visibleLocations` for it.

### D2. `usePersistedState` throws away stored values when `initial` is `null` (S3)
- **Where:** `src/hooks/usePersistedState.ts:10-13`. It shows up in `RacePage.tsx:45-48` (`sbr:race:legend-open`).
- **Evidence:** test `usePersistedState restores a stored boolean when the initial value is null`. Stored `false`
  comes back as `null`.
- **Root cause:** `initial === null` skips the object branch. In the primitive branch,
  `typeof parsed ('boolean') === typeof initial ('object')` is false, so `initial` is returned. The legend
  open/closed choice is saved but never restored after a reload.
- **Fix:** handle `initial === null` explicitly (accept any non-undefined parsed value, or take a validator).

### D3. The moment page hides the art of a sealed character but its caption names them (S3, spoiler rule)
- **Where:** `src/pages/MomentPage.tsx:101-103`
- **Evidence:** test `a moment page does not caption artwork it has withheld`. At ch. 10, after revealing only
  `event:ev-valentine-appears`, the image is correctly withheld (`artOk` false) but
  `<figcaption>Funny Valentine, artwork by Hirohiko Araki — © …</figcaption>` still renders.
  CLAUDE.md says sealed UI must never show the names of hidden content. In today's data each summary also
  names the person, so the extra exposure is small, but the caption is still a leak in its own right.
- **Fix:** render the figcaption only when `artOk` (or show a neutral "Artwork sealed" caption).

### D4. A mixed star cluster on the 1890 map gives the wrong stage for its sealed moments (S4, latent)
- **Where:** `src/features/race/AntiqueMap.tsx:576`
- **Evidence:** test `a mixed star cluster names the stage of its sealed moment`, built on a synthetic cluster
  (an open stage-7 moment plus a sealed stage-8 moment at the same spot). The label reads
  "1 moments: The Gettysburg junkyard. 1 sealed moment on stage **7**". It should say stage 8. The test also
  shows the grammar slip "1 moments".
- **Root cause:** `sealedText` uses `g.items[0].m.stage.number`, the first item of the cluster, which is usually
  an open one. With today's data no cluster at home zoom mixes stages (the closest pair, Gettysburg and
  Independence Hall, is about 45 px apart at home zoom and about 32 px at minimum scale; the merge threshold is 26 px).
- **Fix:** list the distinct stage numbers of the sealed items, and pluralise from `open.length`.

### D5. The 1890 map draws with a negative or NaN scale when its box is under 32 px or 0×0 (S4)
- **Where:** `src/features/race/AntiqueMap.tsx:184-193` (`homeView`), `:199-212` (`clamp`), `src/features/race/mapView.ts:11`
- **Evidence:** test `the 1890 map keeps a positive, finite scale in a zero-size box`. When ResizeObserver
  reports 0×0 (for example a `display:none` ancestor), `homeView().s = min(-32/6800, -32/3050) < 0`, so the
  sheet is mirrored. `view` is not clamped until the first user gesture. `minScale` is then 0, so
  `clamp` can set `s = 0`, and the next `zoomAround` divides by `v.s = 0`, which gives NaN or Infinity
  for `tx`/`ty`.
- **Fix:** skip `setSize` for zero sizes (keep the last good size), `Math.max(1, size.w - 32)` in `homeView`,
  and give `clamp` a minimum scale above 0.

## Potential issues (not proven by a test, or a design question)

1. **Gated places show through stage routes.** `RacePage.tsx:82` (`viaStages.has(l.id)`) and
   `StagePanel.tsx:23,169-174` ("Mapped places") list every route place of a visible stage, whatever its own
   `chapter` gate. Example: at ch. 45 the 6th stage lists "Straits of Mackinac" and its note
   ("the frozen crossing… at the end of the 6th stage"), but the place is gated at ch. 52. Clicking it opens
   the full LocationPanel (D1's panel rule, `visibleLocations.some`). In practice a place's `chapter` gate
   only works for places that are on no stage route (Gettysburg, Independence Hall). Either drop the field
   or respect it.
2. **The page copy names the finish before its gate.** The RacePage intro ("…to Trinity Church in
   Manhattan"), the 1890 legend ("Finish, Trinity Church") and the start marker's `title` show it at any
   progress, but `trinity-church.chapter = 91`. This is probably intentional (the race's public goal), but
   it conflicts with the place gate.
3. **The scrubber and the stage list disagree.** The stage list (`stageKnown`, based on `limit`) lets a
   reader open a stage that `visibleStages` (based on the scrubber `view`) does not draw. The record
   opens, but neither map draws or flies to the stage (`AntiqueMap.tsx:256-263` finds no
   segment and no stage).
4. **A sealed moment page shows the stage title and chapter.** `MomentPage.tsx:27,31` print `m.stage.title`
   even when the stage itself is sealed, and the chapter. The chapter matches `<Sealed>` elsewhere; the
   stage title ("9th Stage — Final") reveals little. A hand-revealed moment on a sealed stage
   prints `m.stage.from → m.stage.to` (`:82`), which is the stage's goal.
5. **No ErrorBoundary around the maps.** `RaceMap`/`AntiqueMap` (`RacePage.tsx:293-319`) have no
   `ErrorBoundary`. CLAUDE.md asks for one around widgets that can throw. If `new MLMap(...)` throws
   (context creation fails after `hasWebGL()` succeeded, or the GPU is blocklisted), or a lazy chunk fails to load
   offline, the root `RouteError` replaces the whole Race page instead of falling back to `ArchiveMapSvg`.
6. **Bad persisted layer settings are only half-validated.** `usePersistedState` merges stored objects as
   they are. `sbr:race:layers = {"modern":"no"}` gives a truthy string to `checked` and to the layer toggles,
   and an array is spread into the object.
7. **Georef extrapolation.** The second-order fit is well constrained on the route. Residuals: median
   about 19 px, worst 52 px (El Paso), on an 8000 px sheet. But it leans on single anchors: leave-one-out
   errors are New Orleans **300 px**, Mackinaw City 109 px, El Paso 90 px, San Diego 67 px. The
   start (San Diego) has a 33 px residual, which is about 53 screen px at the maximum zoom of 1.6. No
   points lie in the Pacific Northwest, Florida or Maine. The note says "Cañon City was kept out of the fit as an
   independent check", but no pixel value or test records that check. The fit is only used forwards
   (geo→px); there is no inverse, so pointer→lng/lat is not possible (and not needed today).
8. **The Green Tomb gets an implicit coordinate.** `ev-green-tomb` uses `routePlacement: 0.88`, which
   `moments.ts:155-160` turns into a lng/lat (about 22 screen px from Kansas City at home zoom). It is
   labelled illustrative, as CLAUDE.md allows, but it is the only "no coordinates on purpose" site
   that the map draws at a specific point.
9. **The modern map reports a false failure.** The RaceMap `error` handler marks the modern layer `'failed'` when any
   message contains "openfreemap", including glyph errors. The message can briefly show even
   though the tiles load (`sourcedata` later sets `'ok'`). No status is reported for the local Natural Earth
   GeoJSON when the reader is offline: the map is just empty paper.

## Technical debt

- **validate.ts gaps** (checked: none of these is violated by today's data):
  - nothing reads `assets.json`: no id uniqueness, no file-existence check, no check that every
    `portrait` and every `moments.ts` photo is recorded there. The new test covers portraits and photos.
  - `img-coronado` in `assets.json:133-134` points at `assets/landscapes/san-diego-coronado-birds-eye-1880s.webp`,
    which does not exist (the file is marked "Reserve… not published"). An existence check would need an
    exemption for it.
  - `moments.ts` `ART_FOR` filenames are hard-coded strings outside the data layer.
  - GeoJSON `geometry.type === 'Point'` and the coordinate array length are not checked.
  - Nothing checks that an event's chapter is not earlier than its place's gate, that stage
    routes are continuous (stage n's first place = stage n−1's last), that stage start chapters rise with
    `number`, that `winnerChapter` falls within the stage, or that an event's `characterIds` have
    `firstChapter ≤ event.chapter`. The new test covers continuity and the place gate; the rest hold today.
  - The +1 slack in `e.chapter > stage.endChapter + 1` is undocumented.
- `AntiqueMap`: no unmount cleanup for `anim.current` (the rAF loop keeps calling `setView` for up to 1.1 s
  after unmount). The wheel listener is re-attached on every `view` change (deps include `view`). The
  fly-to effects disable exhaustive-deps, so `padding` and `stages` changes do not refly.
- `AntiqueMap` pointer tracking: a pointer pressed on a star (`onUi`) is tracked but not captured. If
  it is released outside the box, its entry stays in `pointers` until the same id is reused. Harmless for mouse
  (constant id); unlikely for touch (implicit capture).
- `ArchiveMapSvg` uses fixed DOM ids (`svgmap-title`, `hatch`). Two instances on one page would clash.
  Its place circles have no names or labels, so without WebGL places can't be selected from the map.
- `RaceMap` camera effect: if a stage is selected while `visibleLocations` lacks its points, nothing
  happens and no message is shown.
- `index.ts:locationsForCharacter` uses a non-null assertion on `locationById.get(id)!`. It is safe only because validation runs first.

## Verified OK

- No duplicate ids or slugs in any collection. Every reference resolves: characterIds, stageId,
  locationId, sourceIds, relationship endpoints, ability owners, experiment links, `routeLocationIds`.
  All chapters are integers in 1–95. Stages are numbered 1–9 with no gaps, and `endChapter ≥ startChapter`.
- Every coordinate is [lon, lat], inside the contiguous-US box, and matches the coordinates in
  `docs/canon-research.md`. Philadelphia deliberately uses the Parkway point, as that doc's note says.
- Santa Maria Novella Church, the Green Tomb and Sugar Mountain have **no** location features. The 1st stage
  draws no route line (one mapped place), and its badge sits off the line.
- Events with neither `locationId` nor `routePlacement` are `unmapped` and appear only in `OffMapMoments`. No
  event has both. `routePlacement` is only used on stages with ≥2 mapped places.
- Characters in events and relationships are never dated before their dossier gate. Abilities postdate
  their owners' `firstChapter`.
- Every portrait, moment photo and stage photo exists in `public/assets` and is listed in `assets.json`.
  Every `ART_FOR` key is a real event id.
- Sealed moments: the map star (`aria-label` "Sealed moment on stage N"), `SealedMomentCard`
  (stage title only) and the OffMapMoments star show no title, art or chapter. No link or slug to a sealed
  moment is rendered anywhere: clicking a sealed star only opens the sealed card, and the MomentPage
  prev/next links skip sealed moments. Invalid `/race/moments/:slug` → NotFoundPage, document
  title "Moment not found". Invalid `/race/:stageId` → an inline "no stage" notice (the slug is escaped by React).
  `/race/moments` with no slug matches `race/:stageId`, which shows "no stage 'moments'" (acceptable).
- The "map at chapter" scrubber cannot go past the spoiler limit (`Math.min(scrub.value, limit)`) and resets
  when the limit changes. Moments unsealed by hand ignore the scrubber, as documented.
- `?map=modern` is the only value that switches the map. Unknown values and parameters fall back to
  1890, and `place` is kept when the style is switched. No WebGL → `ArchiveMapSvg` with a notice.
- RaceMap lifecycle: one map per mount, `map.remove()`, ResizeObserver disconnect and marker
  removal in cleanup. Callbacks go through a ref, so there are no stale closures. Effects wait for
  `ready`. `setWorkerUrl` is set at module load. Rapid stage switching only queues interruptible
  `flyTo`/`fitBounds`. Remote tile and glyph failures are caught by the `error` handler and do not break the
  local layers. Marker labels escape `<`.
- Georef `solve` (Gauss–Jordan with partial pivoting and a degeneracy guard) and the centred inputs are
  numerically sound. Every place projects to finite pixels inside `homeBounds` (test).
- `zoomAround`/`pinchView` are correct (existing tests). Pinch handles 0-distance starts. Clicks after a
  pan or pinch are swallowed for 350 ms.
- `parseSettings` (spoilers) handles corrupt JSON and wrong types. `sbr:race:only-selected` and
  `cartouche-hidden` accept only booleans.
- `projection.ts` Albers constants match the standard USGS setup. `us-outline.json` viewBox (1000×620) matches `VIEW`.
