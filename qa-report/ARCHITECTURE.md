# Architecture review

Scope: all of `src/` (9 074 lines TS/TSX, 196 modules in the build), `scripts/`, configs. Detailed notes per area are in `agent-notes/*.md`.

## Overall
The structure matches CLAUDE.md, and the static gates are clean (`tsc` strict, ESLint and `validate-data` all exit 0; no `any`, `TODO` or `FIXME` in `src`).
- **Data layer:** JSON plus GeoJSON are read only through `src/data/index.ts`, with derived reverse links. `validate.ts` is shared by the build and the tests. The data agent found no duplicate ids, no dangling references, and all chapters within 1–95.
- **Routing:** every page is lazy, with one root `RouteError` that recovers from chunk-load failures (verified offline, see `logs/negative.json`).
- **Heavy libraries are code-split:** MapLibre (1.09 MB), Three (641 kB), Cytoscape (441 kB) and GSAP (114 kB) load only on the pages that use them (build log).
- **Imperative widgets clean up after themselves.** `RotationScene.dispose()`, `map.remove()` and `cy.destroy()` all run on unmount. In the stress runs, 52 Three.js and 25 MapLibre contexts were created, and all but the live one were released, with no rAF loop left on idle pages (`logs/stress-console.log`, `logs/stress-monkey_spinLoadRace.json`).
- **Spoiler logic is centralised** (`spoilerStore.ts`) and parses storage defensively (NaN, negative, huge or string values and throwing storage were all verified).

**Where the defects cluster:** the consumers of that system, i.e. pages that gate some lists but not others (BUG-001, 002, 003, 008, 009, 020). There is no single "visible records" selector that every page must use, so each page re-implements gating and can forget a list.

## Real defects (code-level), with impact shown
See BUGS.md. Architecture-relevant root causes:
1. **Async-constructed imperative objects miss state changes made before they exist:** BUG-005 (params) and BUG-018 (visibility). Same pattern, one fix: keep the latest props in a ref and apply them after construction.
2. **Derived progress state not following its max:** BUG-004 (`useProgress`).
3. **Persisted-state helper:** BUG-013 (`null` default). There is also no schema validation: a merged object can carry wrong types such as `{"modern":"no"}`, which was reproduced harmlessly in `storage-corrupt`.
4. **Single source of truth for spoilers is per tab only:** BUG-012 (no `storage` event).
5. **Layout focus management keyed on `pathname`:** BUG-010.

## Technical debt (no user-visible defect proven)
| Area | Item |
|---|---|
| Spoilers | Reveal keys use array indices (`bio:${id}:${i}`, `CharacterPage.tsx:126,150,207`), so reordering data silently changes which records a reader has unsealed. Prefer stable ids. |
| Spoilers | The `revealed` list is capped at 500 entries in `parseSettings`, silently. |
| Data | `validate.ts` doesn't read `assets.json` (SR-4) or check GeoJSON geometry type, route continuity, event-before-place-gate, or `winnerChapter` within the stage. `moments.ts` hard-codes art filenames outside the data layer. |
| Race | `AntiqueMap`: the fly animation's rAF isn't cancelled on unmount (it runs up to 1.1 s more), the wheel listener is re-attached on every view change, and fly-to effects disable exhaustive-deps. |
| Race | `ArchiveMapSvg` uses fixed DOM ids (`svgmap-title`, `hatch`); its place circles are unlabelled, so without WebGL places can't be picked on the map. |
| Race | No `ErrorBoundary` around `RaceMap`/`AntiqueMap` (CLAUDE.md asks for one around widgets that can throw). A MapLibre constructor failure would replace the whole page with RouteError instead of the SVG fallback. Not reproduced: it needs a GPU blocklist case. |
| Race | The georef fit leans on single control points (leave-one-out: New Orleans 300 px, Mackinaw City 109 px on an 8000 px sheet). It's acceptable on the route; the "Cañon City independent check" has no recorded value or test. |
| Race | The modern map marks the layer "failed" for any error message containing "openfreemap", including glyph errors, which can flash a false failure. |
| Spin | Two-sided cleanup of the placeholder geometry (harmless). `golden.ts:18` doc comment is off by one. Global SVG ids `gr-clip`, `sp-clip`. |
| Spin | After a WebGL context restore, the PMREM environment is probably not regenerated, so the metallic ball would render dark. **Unverified**: it needs a real GPU context-loss test. |
| Dossiers | Cytoscape `wheelSensitivity` is customised, which logs a warning on every Dossiers visit in all three engines. Graph refits on every resize, discarding the user's pan and zoom. Without `ResizeObserver` the instance is never destroyed. |
| Dossiers | `'line-style': 'data(lineStyle)' as never` type escape. |
| Build | Vite `assetsDir` shares `assets/` with unhashed `public/assets/`, which blocks safe immutable caching (SR-1). `@types/cytoscape` is redundant. |
| Repo | `assets-src/` is gitignored, so the GLB generator and spoiler crops can't be rebuilt from a clone. `SESSION_HANDOFF.md` (40 kB) is tracked and contains local paths. |

## Optional improvements (preference, not defects)
- A `useVisible(records)` selector, or a `<GatedSources>` component, so pages can't forget to gate a list. This would prevent the BUG-001/003/020 class.
- Move the Greek-symbol rendering into a `<Sym>` component (BUG-024).
- One `useLatest(value)` ref helper for imperative scenes (BUG-005/018).
