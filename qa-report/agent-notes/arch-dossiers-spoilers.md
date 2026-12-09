# QA notes: architecture, dossiers, spoiler system

Scope: src/app, src/main.tsx, src/components, src/hooks, src/features/spoilers, src/features/dossiers,
pages Home / Dossiers / Character / About / NotFound / RouteError, src/styles/index.css, tests/unit/spoilers.test.tsx.

Test file: `tests/unit/qa-spoilers-arch.test.tsx`. Run it with `npx vitest run tests/unit/qa-spoilers-arch.test.tsx`.
Result: 6 passed and 6 expected failures. Each `it.fails` is a confirmed defect. I flipped every one of them to `it` once
to check that each fails on the intended assertion. eslint and tsc are clean on the file.

## Confirmed defects

### D1. A dossier's source list names sealed abilities (S1, spoiler leak)
- **Where:** `src/pages/CharacterPage.tsx:65` (`allSources = [...c.sourceIds, ...abilities.flatMap((a) => a.sourceIds)]`), rendered at `:358` via `SourceList` (`src/components/ui/SourceList.tsx:10-19`).
- **Evidence:** the tests `Valentine dossier at ch. 25…`, `Gyro dossier at ch. 1…` and `Lucy dossier at ch. 36…` fail as expected:
  - At ch. 25, Valentine's page shows "JoJo Wiki: Dirty Deeds Done Dirt Cheap". The ability is first seen in ch. 61 and named in ch. 62.
  - At ch. 1, Gyro's page shows "JoJo Wiki: Ball Breaker" (ch. 83) and "JoJo Wiki: Saint's Corpse" (through `scan`, ch. 30).
  - At ch. 36, Lucy's page shows "JoJo Wiki: Ticket to Ride" (ch. 71). The same pattern applies to Johnny/Tusk (ch. 19, named 26) and Diego/Scary Monsters (ch. 28, named 31).
- **Root cause:** the citation list is built from every ability, not from the abilities the reader can see. The visible text (GatedList) is gated correctly; the sources are not.
- **Fix:** build the list from visible records only: `abilities.filter(a => canSee(a.chapter, 'ability:'+a.id))`. Ideally also take the description items' `sourceIds` only when that item is visible. If a sealed ability's name is still sealed (`namedChapter`), drop its eponymous source too.

### D2. The About page lists Stand names, late characters and spoiling asset captions at any progress (S2, spoiler leak)
- **Where:** `src/pages/AboutPage.tsx:127-138` (every `sources` title), `:165-177` (every `assets.json` title and use), and `:61-63` (prose naming "Funny Valentine's printed age").
- **Evidence:** the test `About page at ch. 0 must not list…` fails as expected. At ch. 0 the page shows "Dirty Deeds Done Dirt Cheap", "Ticket to Ride", "Ball Breaker", "Scary Monsters", "Tusk", "Saint's Corpse", "Lucy Steel" and "Funny Valentine". The asset table adds "Final standings moment" (Trinity Church), "Final-stage moment", "Funny Valentine — chapter 72 figure" and "Diego Brando — chapter 68 colour page". The footer links here as "Canon sources for every record".
- **Root cause:** the colophon is not spoiler-aware. CLAUDE.md requires that sealed UI never show names; the About page says protection hides "everything revealed later".
- **Fix:** do not drop the credits. Collapse the story-source and character-art rows behind one `Sealed`/disclosure ("N story sources sealed beyond your progress"), or gate each row by the earliest chapter that uses it. Another option is neutral labels with a reveal. Reword the Valentine sentence. This needs an owner decision, because attribution must stay reachable.

### D3. A stale tab overwrites spoiler settings saved by another tab (S3)
- **Where:** `src/features/spoilers/SpoilerContext.tsx:26-29`. The provider never listens for the `storage` event, and `saveSettings` writes the whole object (`spoilerStore.ts:52-58`).
- **Evidence:** the test `a stale tab does not clobber progress saved by another tab` fails as expected. Tab B sets ch. 50. Tab A, still at ch. 0, unseals one record and writes back `maxChapter: 0`, so B's progress is lost. Until a reload, the tabs also disagree on what is sealed.
- **Fix:** add `window.addEventListener('storage', e => e.key === STORAGE_KEY && setSettings(parseSettings(e.newValue)))` with cleanup. Optionally, merge `revealed` instead of overwriting it.

### D4. RootLayout moves focus to `<main>` on every pathname change, including in-page stage selection (S3, a11y)
- **Where:** `src/components/layout/RootLayout.tsx:14-20`.
- **Evidence:** the test `selecting a stage keeps keyboard focus in the stage list` fails as expected. After activating a stage link in `nav[aria-label=Stages]` (/race → /race/:slug), `document.activeElement` is `<main>`. RacePage stays mounted and the link stays in the DOM, so without this effect focus would stay on the link. A keyboard or screen-reader user is thrown back to the top of main after every stage pick or panel close (`navigate(withMap('/race'))`). The same happens from moment links.
- **Fix:** focus `<main>` only when the top-level section or route id changes. Alternatively, skip it when navigation state carries a flag such as `{ keepFocus: true }`, or when `location.pathname` keeps the same first segment.

### D5. Event chapter ranges reveal how long a visible event lasts (S4, minor leak)
- **Where:** `src/pages/CharacterPage.tsx:296` (`<ChapterTag from={e.chapter} to={e.endChapter} />`).
- **Evidence (code and data):** `ev-act4` spans ch. 85–89. A reader at ch. 85 sees "ch. 85–89" on Johnny's, Valentine's and Lucy's pages, which tells them the confrontation runs to ch. 89. Ten events have `endChapter > chapter`.
- **Fix:** clamp the displayed end to `settings.maxChapter` when protection is on, or show "ch. 85–" while the end is beyond progress.

## Potential issues (not proven defects, or a judgement call)

- **Home cover alt names protagonists at ch. 0.** `src/pages/HomePage.tsx:20-21`: the `HERO_ALT` text "Gyro Zeppeli … Johnny Joestar …" renders at any progress, while the dossier strip on the same page seals both (Gyro ch. 1, Johnny ch. 2). The art itself shows them as well. This is arguably fine for a series cover, but it contradicts "Sealed UI must never show names". Owner call.
- **Character URLs are their names.** Sealed dossiers are reachable at `/dossiers/funny-valentine`, so the slug spoils if a link is ever shared. In-app links to sealed dossiers are gated (`ExperimentPage:30`, `MomentPage:44`, Home and Dossiers). The sealed page itself leaks nothing (verified).
- **Graph nodes are not keyboard reachable.** `src/features/dossiers/RelationshipGraph.tsx:196-202`: the canvas container has `role="img"`. Node selection, which drives "Connections of X" and the "Open dossier" link at `RelationshipNetwork.tsx:179`, is pointer-only. Edges have a button list alternative; nodes do not. Suggest a list or select of visible nodes. (S3 a11y)
- **The graph's ResizeObserver refits on every resize.** `RelationshipGraph.tsx:123-126` calls `cy.fit` on every resize, which throws away the user's pan and zoom (including mobile URL-bar resizes). If `ResizeObserver` is missing (old Safari), the constructor throws after `cytoscape()` was created. The ErrorBoundary catches it, but `cy` is never destroyed (no cleanup registered).
- **ScrollRestoration plus `navigate()` for stage selection** (RacePage:124 and Link at :236) scrolls the window to the top on each stage pick on mobile. Use `preventScrollReset` if that is unintended.
- **The `revealed` list is capped at 500 on parse** (`spoilerStore.ts:35`) and keeps the oldest entries, so newer reveals are silently dropped after a reload. Unrealistic today.
- **`setMaxChapter` does not clamp in memory** (`SpoilerContext.tsx:35-38`). It is clamped on the next load. Current callers pass 0..95 only.
- **`usePersistedState` merges shallowly without type checks** (`src/hooks/usePersistedState.ts:10-13`). An array `initial` would come back as a plain object (`{...[], ...parsed}`). Stored `{route: "x"}` would replace a boolean field with a string. There are no array callers today (RacePage, AntiqueMap).
- **The RouteError chunk heuristic** (`src/pages/RouteError.tsx:7`) misses Safari's "Importing a module script failed." and falls back to the generic message. RouteError also sets no `document.title`, so the old page title stays.
- **Every route error replaces the whole layout.** The only ErrorBoundary is on the root route (`router.tsx:15`), so header, footer and SpoilerPanel disappear. Child errors could keep the chrome if the children got their own `ErrorBoundary`.
- **Mobile menu** (`SiteHeader.tsx:120-151`): opening it locks body scroll but neither moves focus into it nor traps focus. It is not marked as a dialog, so this is acceptable, but Tab can wander behind the overlay.
- **Phone hero image lacks `onError`** (`HomePage.tsx:212`). It relies on the desktop copy (CSS-hidden, still loaded) to flip `heroArt`.
- **Dossiers index strip** (`DossiersPage.tsx:472`): `href="#file-x"` points to an id that does not exist while search or the group filter hides that file.

## Technical debt

- Reveal keys depend on array index: `bio:${id}:${i}`, `motive:${id}:${i}`, `ability-text:${id}:${i}` (CharacterPage:126,150,207). Reordering the data silently changes which records a reader has unsealed.
- In StrictMode dev, the `first` ref in RootLayout survives the double effect run, so `<main>` is focused on initial load in dev only.
- `'line-style': 'data(lineStyle)' as never` (RelationshipGraph.tsx:80) is a type escape hatch.
- `themes.ts` `note` fields are unused at runtime (documented as such).
- `useDocumentTitle` has no cleanup. Fine, because every route sets a title. A sealed or unknown dossier sets "File not found" from CharacterPage after NotFoundPage sets "Not in the archive" (the parent effect runs last).
- No `any`, no TODO/FIXME, and no unused runtime dependencies in scope. `innerHTML` appears only in RaceMap (escapes `<`), which is outside this scope.

## Verified OK

- `parseSettings`: null, an array or a string as JSON; a string or negative or fractional or Infinity `maxChapter`; non-boolean flags; a non-array `revealed`. All fall back conservatively (tested).
- `isChapterVisible`: NaN and non-integer chapters beyond progress stay hidden, ch. 0 is always visible, and ch. 95 is visible at 95 (tested).
- localStorage throwing `SecurityError` on read and `QuotaExceededError` on write: the provider renders defaults and in-memory reveals still work (tested). `usePersistedState` wraps both calls in try/catch as well.
- A sealed dossier opened by direct URL has no name, Japanese name, Stand name or `<img>` anywhere in the DOM, including attributes, and `document.title` is "File D-004 | …" (tested).
- At ch. 20, /dossiers mentions Lucy or Valentine in no text and no attribute, including the relationship list and the Cytoscape data input, which gets only visible nodes and edges (tested).
- The GatedList "N later … sealed" line names no chapter (tested). Hidden items never render, and "Reveal the next one" reveals the earliest one.
- Cytoscape: the instance is destroyed and the ResizeObserver disconnected on unmount. Edge labels appear only on focus. Callbacks go through a ref, so there are no stale closures.
- HomePage GSAP: lazy-imported, skipped under reduced motion, and `gsap.context(...).revert()` on unmount kills tweens and ScrollTriggers. A `cancelled` flag guards a resolve that arrives after unmount.
- `prefers-reduced-motion`: a global CSS override (`index.css:459-467`) covers the marquee, spin-slow, page-enter, panel-in, menu-enter and hover transitions. The Cytoscape reset animation and `useProgress` also check it.
- SpoilerPanel uses native `<dialog>` with `showModal`, so it gets focus trapping, Esc, return of focus, a backdrop click to close and `aria-labelledby`.
- Listener cleanup is correct in `useMediaQuery`, `usePrefersReducedMotion`, `useInView`, the SiteHeader Escape key handler and body overflow.
- Every `target="_blank"` link has `rel="noreferrer"` (which implies noopener). No `dangerouslySetInnerHTML` in scope.
- Routing: every page is lazy; `*` gives NotFoundPage; an unknown dossier slug gives NotFoundPage "dossier"; basename comes from BASE_URL.
