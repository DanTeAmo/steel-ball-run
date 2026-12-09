# Steel Ball Run — The Transcontinental Archive

An unofficial, interactive archive of *Steel Ball Run*, the seventh part of *JoJo's Bizarre Adventure*
by Hirohiko Araki — art-directed as an avant-garde fashion magazine crossed with a manga: acid-lime covers,
ultra-condensed poster type, speed lines, manga panels with hard shadows, op-art moiré, and a separate
colour story for every character. It has three linked sections:

- **The Race**: an interactive map of the nine stages from San Diego Beach to Trinity Church, with
  stage records, events, results, a chapter timeline and a "map at chapter" replay.
- **The Dossiers**: files on Johnny Joestar, Gyro Zeppeli, Diego Brando, Funny Valentine and Lucy
  Steel, plus a relationship network that shows only source-confirmed connections.
- **The Spin**: a laboratory of three experiments (golden ratio, rotational dynamics, spiral
  geometry) that keeps the fiction apart from the mathematics.

A spoiler filter runs across all three: set your last-read chapter and everything revealed later is
sealed, including names, results, abilities, map routes and graph edges.

> Fan project. Not affiliated with or endorsed by Hirohiko Araki, Shueisha or any rights holder.
> *Steel Ball Run* and its characters belong to their owners.

![Home](docs/screenshots/1440_.webp)

| The Race | The Dossiers |
|---|---|
| ![The 1890 race map with the 2nd stage open](docs/screenshots/1440_race_2nd-stage.webp) | ![Gyro Zeppeli dossier](docs/screenshots/1440_dossiers_gyro-zeppeli.webp) |
| **A key moment** | |
| ![Moment article: the Gettysburg junkyard](docs/screenshots/1440_race_moments_gettysburg-junkyard.webp) | |
| **Experiment 01: Golden Ratio** | **Experiment 02: Rotational Dynamics** |
| ![Golden ratio](docs/screenshots/1440_spin_golden-ratio.webp) | ![Rotation](docs/screenshots/1440_spin_rotational-dynamics.webp) |

<img src="docs/screenshots/390_race_6th-stage.webp" width="260" alt="The 1890 race map on a phone, 6th stage" />

## Features

**The Race** (`/race`, `/race/:stageId`, `/race/moments/:slug`)
- The default view is a georeferenced 1886 Rand McNally wall map (public domain) with the route drawn as a
  red line from San Diego to the star at Trinity Church. Stars mark key moments: hovering one shows a card
  with a picture and summary, and clicking opens a short article. Moments with no known place sit in an
  "off the map" rail instead of being placed on the route. Numbered badges on the line open each
  stage. On a stage you can see, moments past your reading progress show as blank, dashed "sealed"
  stars that you can unseal one at a time; they carry no title, picture or chapter. Pan, zoom and fly-to-stage work as on a map, including two-finger pinch zoom on touch screens.
- MapLibre GL map. Local Natural Earth base layers always load. An optional OpenFreeMap detail layer
  can be toggled, and the map falls back to the local layers if the tiles are unreachable.
- Fourteen real places, marked as confirmed or approximate, with their coordinates.
- An approximate route reconstruction drawn as great-circle legs between named places, clearly
  labelled as such. Places that cannot be tied to a real site are not plotted.
- The camera flies to the selected stage, which is highlighted. Stage records include results,
  events, linked dossiers and sources.
- A chapter timeline (1–95) with stage bands, event ticks and a "map at chapter" scrubber.
- Layer toggles, a "selected stage only" filter, a reset button and a journey-progress bar.
- Without WebGL the page shows a printed SVG map instead.

**The Dossiers** (`/dossiers`, `/dossiers/:characterId`)
- A catalogue with search and filtering. Search cannot match the names of sealed files.
- Each file has a biography, origin, motivation, abilities and Stand with their stages (ACTs),
  facts with uncertainty notes, linked stages, events, places and relationships.
- A Cytoscape relationship network with zoom, pan, node and edge selection, neighbour
  highlighting, type filters and a reset. An accessible text list mirrors the graph.

**The Spin** (`/spin`, `/spin/:experimentId`)
- *01 Golden Ratio*: golden or Fibonacci tiling, an animated construction, zoom toward the pole, a
  grid, square sizes, and the quarter-arc approximation against the true golden spiral. The page
  measures the largest gap between the two curves (about 1.3% of the rectangle's height) and shows
  a ratio-convergence table.
- *02 Rotational Dynamics*: a Three.js steel sphere with angular velocity, axis (x, y, z or
  oblique) and direction controls, an orbit camera, coordinate axes, the marked point's trajectory,
  a wireframe mode, pause, reset and live read-outs (rpm, period, r⊥, speed).
- *03 Spiral Geometry*: Archimedean, logarithmic and golden spirals, live formulas, parameters,
  turns, scale, a polar grid and an animated drawing.

**Across the site**
- Spoiler protection is saved in `localStorage`. You can unseal single records; lists show only a
  neutral "N later entries sealed" line, never the chapters.
- Records link to each other by stable ids: stages to dossiers, dossiers to stages and places,
  abilities to experiments, experiments to dossiers.
- The layout adapts to phone, tablet and desktop. It supports keyboard focus and a skip link, and
  respects `prefers-reduced-motion`.

## Design system

| | |
|---|---|
| Palette | Ink #121116, Ivory #F2ECE0, Acid Lime #D5F542, Electric Purple #7829E8, Crimson #C92C48, Cobalt #3455DB, Dusty Pink #D69BA8, Desert Gold #CBA35C — never all at once |
| Type | Big Shoulders Display (poster), Bodoni Moda italic (editorial), Archivo (text), IBM Plex Mono (data), Dela Gothic One (verified Japanese only) |
| Sections | Home: lime magazine cover. Race: crimson + cobalt manga cartography. Dossiers: five layouts and palettes, one per character. Spin: purple op-art laboratory |
| Devices | Outline type, speed lines, halftone, manga panels with hard shadows, moiré rings, fiction/fact stamps, kinetic marquees |
| Motion | GSAP cover reveal and scroll-driven layers on the home page, diagonal wipes between sections, all off under `prefers-reduced-motion` |

## Tech stack

React 19, TypeScript (strict), Vite 8, Tailwind CSS 4, React Router 8, MapLibre GL JS 6, Three.js,
Cytoscape.js, GSAP. Tests use Vitest, React Testing Library and Playwright. Linting and formatting
use ESLint and Prettier. There is no backend: data is local JSON and GeoJSON.

## Architecture

```
src/
  app/            router (lazy routes) and providers
  components/     layout (header, footer), navigation, ui (controls, citations, error boundary)
  features/
    race/         RaceMap (MapLibre), ArchiveMapSvg (SVG/no-WebGL), route reconstruction, timeline, panels
    dossiers/     Portrait, RelationshipNetwork + RelationshipGraph (Cytoscape)
    spin/         GoldenRatio, Rotation (+ RotationScene, Three.js), Spiral experiments
    spoilers/     settings store, context, <Sealed>, <GatedList>, settings dialog
  data/           JSON + GeoJSON records, sources, validate.ts, index.ts (typed access, derived links)
  hooks/ utils/   motion, media queries, golden-ratio and spiral maths, projection, formatting
scripts/          data validation, outline generation, image optimisation, SPA fallback, screenshots
tests/unit        Vitest (data integrity, maths, spoilers, navigation)
tests/e2e         Playwright (deep links, map, persistence, experiments, mobile menu)
```

- All data goes through `src/data/index.ts`. Reverse links (character → stages, stage → characters)
  are derived from events and never stored twice.
- `npm run validate-data` checks ids, slugs, cross-references, chapter ranges, citations,
  coordinates and spoiler-gate consistency. It runs before every build and in the tests.
- MapLibre, Cytoscape, Three.js and GSAP are separate chunks loaded only by the pages that use
  them. The home page loads none of them, apart from GSAP, which it imports dynamically for the
  title reveal.
- The WebGL scenes cap the pixel ratio at 2, pause when off-screen or in a hidden tab, and free
  every GPU resource on unmount.

## Getting started

Requires Node.js 22.22 or later.

```bash
npm install
npm run dev            # http://localhost:5173
```

### Production build

```bash
npm run build          # validate data → typecheck → vite build → dist/404.html
npm run preview        # serve dist on http://localhost:4173
```

To host under a sub-path, such as GitHub Pages project sites, build with
`BASE_PATH=/repo-name/ npm run build`. Deep links work on GitHub Pages through `404.html`, on
Cloudflare Pages through `public/_redirects`, and on Vercel through `vercel.json`.

### Tests

```bash
npm test               # unit and component tests
npx playwright install chromium   # first time only
npm run build && npm run e2e      # end-to-end tests at 1440×900 and 390×844
npm run lint
```

## Known limitations

- **Character artwork is not licensed.** The six character images are official Araki artwork added
  at the owner's request as fan material. Review the rights before any public deployment, or replace
  the files (see ASSETS.md).
- **Single-source facts:** most chapter numbers for ability debuts and Corpse events come from JoJo's
  Bizarre Encyclopedia alone. Disputed figures are shown as disputed (see SOURCES.md).
- **The route is a reconstruction** between named places, not the manga's trail. The 1st stage has
  no drawn line because its goal cannot be located.
- **Spoiler protection** is a reading courtesy, not access control: the data files are public.
- **Modern detail tiles** come from OpenFreeMap and need a network connection; everything else
  works offline once loaded.
- Labels on the OpenFreeMap layer can repeat a marker's name at some zoom levels.

## Possible next steps

- Licensed artwork and further dossiers (Steven Steel, Hot Pants, Pocoloco, Sandman and others).
- A second source for every chapter number, checked against the printed volumes.
- A Corpse-part layer on the map, and a stage-by-stage standings chart.
- Localisation of the interface.

## Credits

*Steel Ball Run* and all character artwork © Hirohiko Araki / LUCKY LAND COMMUNICATIONS / Shueisha.
Map data: Natural Earth (public domain), OpenFreeMap and © OpenStreetMap contributors. Historical
photographs: public domain (see ASSETS.md). Type: Big Shoulders Display, Archivo, Bodoni Moda, Dela
Gothic One, IBM Plex Mono (SIL OFL 1.1).
