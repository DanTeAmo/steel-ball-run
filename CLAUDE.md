# Steel Ball Run — The Transcontinental Archive

Unofficial fan archive for *Steel Ball Run* (JoJo's Bizarre Adventure Part 7, Hirohiko Araki).
Static SPA: React 19 + TypeScript (strict) + Vite 8 + Tailwind 4 + React Router 8.
Sections: **The Race** (MapLibre map), **The Dossiers** (characters + Cytoscape graph),
**The Spin** (three math/physics experiments: SVG + Three.js).

## Commands
- `npm run dev` / `npm run build` (validates data, typechecks, builds, writes 404.html) / `npm run preview`
- `npm test` (Vitest + RTL), `npm run e2e` (Playwright against preview on :4173), `npm run lint`
- `npm run validate-data` — referential/structural checks of `src/data`, story texts against their gates, and the asset register (`assets.json` ↔ `public/assets`); also runs before build
- `npm run gen:outline` — regenerate `src/data/generated/us-outline.json` from Natural Earth
- `node scripts/optimize-images.mjs` — `assets-src/*` originals → `public/assets/*.webp`
- `node scripts/portrait-variants.mjs` — `-480.webp` / `-800.webp` copies of the dossier portraits (needed by `srcset`)
- `node scripts/screenshots.mjs <outDir> [routes] [viewports]` — review screenshots (set `MSYS_NO_PATHCONV=1` in Git Bash)

## Canon rules (non-negotiable)
- Never invent characters, abilities, events, quotes, stages, results, coordinates or chapters.
- Every story fact needs `sourceIds` (see `src/data/sources.json`) and a `chapter` (1–95, collected-volume numbering; Ultra Jump restarted its own count at what is now ch. 25).
- When sources disagree, record both (`conflict` on stages, `uncertain` on facts) — do not pick one.
- Only plot real places with real coordinates. Santa Maria Novella Church, the Green Tomb and Sugar Mountain have no coordinates on purpose. Route lines are labelled "approximate reconstruction".
- Write short original text; never copy encyclopedia prose. Canon research notes live in `docs/canon-research.md`.
- Character art: only official Araki artwork from *Steel Ball Run*, verified per file (see `docs/character-art-manifest.md`), added at the owner's request and NOT licensed — record every file in ASSETS.md and `src/data/assets.json`. Crop out printed chapter titles or anything that spoils beyond the dossier's opening chapter. Never invent likenesses.
- Japanese text only where verified (title スティール・ボール・ラン, `nameJa` in characters.json).

## Architecture
- `src/data/*.json` + `geo/locations.geojson` are the single source of truth; read them only through `src/data/index.ts` (typed collections, lookups, derived reverse links such as `stagesForCharacter`). Do not store reverse links in JSON.
- `src/data/validate.ts` is shared by the build script and tests — extend it when adding fields.
- Spoilers: `features/spoilers`. `canSee(chapter, revealKey)`; `<Sealed>` for single values, `<GatedList>` for lists (it hides *which* chapters hold future entries). Sealed UI must never show names, titles or images of hidden content. On the 1890 map, moments of a visible stage that are past the reader's progress are drawn as sealed stars (`SealedMomentCard`: stage only, no title/art/chapter); a moment unsealed by hand ignores the "map at chapter" scrubber. Dossiers open at `firstChapter` (first appearance under that name).
- Heavy libs are code-split: MapLibre (`features/race/RaceMap`, worker via `setWorkerUrl`), Cytoscape (`RelationshipGraph`), Three.js (`RotationScene`, imperative class with full `dispose()`), GSAP (dynamic import on home only).
- `maplibre-gl.css` is unlayered and beats Tailwind utilities — style map containers via wrappers.
- The Race defaults to the 1890 map (`AntiqueMap`): a public-domain Rand McNally 1886 scan, georeferenced in `data/geo/antique-map.json` (polynomial fit in `georef.ts`), with the route as a Catmull–Rom curve and event stars from `features/race/moments.ts`. `?map=modern` switches to MapLibre. Never place an event without `locationId`/`routePlacement` on the route. Moment articles live at `/race/moments/:slug`.
- Experiment 02 loads Gyro's steel ball from `public/assets/models/steel-ball/` (`steel-ball.glb`, or `steel-ball-mobile.glb` on small touch screens; chosen and prefetched in `steelBallAsset.ts`, parsed with GLTFLoader + MeshoptDecoder in `RotationScene`) and lights it with `studio.ts`. Do not edit the GLBs by hand: change `assets-src/models/steel-ball/` and run `node scripts/pack-steel-ball.mjs` (meshopt geometry, WebP textures, both variants). The scene redraws only when something moves. The body frame, marker and telemetry are independent of the model's display pose.
- `scripts/optimize-images.mjs` skips `assets-src/characters` and `assets-src/maps`: those are hand-prepared (spoiler crops, two map resolutions). Regenerate them by hand only.
- WebGL absent → SVG map (`ArchiveMapSvg`) / text fallback. Widgets that can throw sit in `ErrorBoundary`.

## Design (BIZARRE system, v0.2)
- Tokens in `src/styles/index.css`: ink #121116, ivory #F2ECE0, lime #D5F542, purple #7829E8, crimson #C92C48, cobalt #3455DB, pink #D69BA8, gold #CBA35C. Legacy names (coal, paper, blood, dust) alias the new palette.
- Type: Big Shoulders Display (`.poster`, condensed uppercase headlines), Bodoni Moda italic (`.editorial`), Archivo (body), IBM Plex Mono (numbers/coordinates), Dela Gothic One (`.jp`, verified Japanese only).
- Devices: `.outline-text` (set `--stroke`), `.panel`/`.panel-cut` (manga panel + hard shadow), `.halftone`, `SpeedLines`, `Marquee`, `MoireRings`, `Stamp` (fiction vs fact).
- Section colours: home cover lime; Race crimson/ivory with a cobalt map; Dossiers per-character themes in `features/dossiers/themes.ts` (five layouts in `DossierHero`); Spin purple/ink/lime.
- Dossier motifs must not hint at abilities the reader may not have reached (e.g. no "parallel worlds" motif for Valentine).
- One orchestrated entrance per page (GSAP on home, CSS wipe elsewhere). Respect `prefers-reduced-motion`.
