# Security, release config and licensing audit

Scope: `D:\steel-ball-run` at `765e9ad` (main). Read-only audit. Secret values are masked.

## Confirmed findings

### SR-1. No caching headers: hashed build chunks are revalidated on every visit (S3)
- Location: `vercel.json` (only `rewrites`), `public/_redirects`.
- Evidence: `vercel.json` = `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`. No `headers` block. Vercel's default for static files is `Cache-Control: public, max-age=0, must-revalidate`.
- Impact: every visit revalidates about 40 content-hashed JS, CSS and font files, plus the 5.7 MB GLB and the map scans. Repeat visits are slower.
- Trap for the fix: Vite's `assetsDir` (`assets/`) is the same folder as `public/assets/`, which holds files without hashes (`characters/*.webp`, `models/steel-ball/steel-ball.glb`, `maps/*.webp`). A blanket `immutable` rule on `/assets/(.*)` would freeze those files in caches when they are replaced in place.
- Fix: either set `build.assetsDir: 'static'` (or similar) and mark `/static/(.*)` `public, max-age=31536000, immutable`, or match only hashed names (for example `/assets/[^/]+-[A-Za-z0-9_-]{8}\.(js|mjs|css|woff2?)`). For the unhashed media, use `max-age=86400, stale-while-revalidate`.

### SR-2. The catch-all SPA rewrite answers missing static files with 200 text/html (S3)
- Location: `vercel.json` (`/(.*)` → `/index.html`), `public/_redirects` (`/*  /index.html  200`).
- Evidence: Vercel serves files from the file system first and applies rewrites to everything else. A request for a file that does not exist (`/assets/characters/nope.webp`, an old `/assets/HomePage-<oldhash>.js` after a redeploy, `/robots.txt`, `/sitemap.xml`, the `maplibre-gl-worker.mjs.map` named in the worker's `//# sourceMappingURL`) gets `index.html` with status 200. Cloudflare Pages behaves the same with `_redirects`.
- Impact:
  - After a deploy, an open tab that loads a stale lazy chunk receives HTML and fails with a MIME error. `src/pages/RouteError.tsx` catches "dynamically imported module", so this case is handled, but the failure is a confusing MIME error rather than a clear 404.
  - A missing GLB, texture or GeoJSON reaches `GLTFLoader` or MapLibre as HTML, which fails with a parse error that is hard to diagnose.
  - Unknown page routes are soft 404s (status 200). The in-app NotFound page renders, but crawlers index it as a real page.
  - `/robots.txt` and `/sitemap.xml` return HTML.
- Fix: limit the rewrite to paths that are not assets, for example `{ "source": "/((?!assets/|favicon\\.svg|robots\\.txt).*)", "destination": "/index.html" }`. Then missing `/assets/*` files return a real 404. Mirror this in `_redirects` (`/assets/*  /404-asset  404` before the catch-all, or similar).

### SR-3. No security headers (S3)
- Location: `vercel.json`. `index.html` has no CSP meta tag either.
- Evidence: there is no `headers` key, so the site sends no CSP, no `X-Content-Type-Options`, no `Referrer-Policy`, no `frame-ancestors`/`X-Frame-Options` and no `Permissions-Policy`.
- Impact: low for a static site with no auth and no user input, but there is no defence in depth, the site can be framed (clickjacking is mostly irrelevant here) and nothing blocks MIME sniffing.
- Fix: a CSP that fits the current code (checked against `dist/`, where `index.html` has no inline scripts):
  ```
  default-src 'self';
  script-src 'self';
  worker-src 'self' blob:;
  style-src 'self' 'unsafe-inline';          # React style={} attrs, MapLibre/Cytoscape inline styles
  img-src 'self' data: blob:;                # GLTFLoader decodes GLB textures via blob: URLs
  font-src 'self';
  connect-src 'self' https://tiles.openfreemap.org;   # ?map=modern: TileJSON, tiles, glyphs
  frame-ancestors 'none'; base-uri 'self'; form-action 'none'; object-src 'none'
  ```
  Add `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Test `?map=modern` and Experiment 02 with the CSP in report-only mode first: MapLibre may need `blob:` in `connect-src` or `child-src` in some versions.

### SR-4. `src/data/assets.json` lists a file that is not deployed and is not validated (S3)
- Location: `src/data/assets.json` entry `img-coronado` (`path: assets/landscapes/san-diego-coronado-birds-eye-1880s.webp`).
- Evidence: a cross-check script compared the 31 files in `public/assets`, the 31 tracked files and the 29 `assets.json` paths. That path is the only one with no matching file. This is intentional: `scripts/optimize-images.mjs:24` `UNPUBLISHED = ['san-diego-coronado-birds-eye-1880s']`, and the entry's `use` is "Reserve: original kept in assets-src/, not published". Even so, the About page lists it as an image in use. Two other entries use patterns rather than paths (`assets/maps/geo/*.geojson`, `assets/maps/rand-mcnally-1886-{lo,hi}.webp`), so their `path` cannot be machine-checked. One entry's `path` is a URL (`https://tiles.openfreemap.org/planet`).
- `validate.ts` and `scripts/validate-data.mjs` never read `assets.json`. Nothing enforces the CLAUDE.md rule that every file in `public/assets` is recorded.
- Fix: add an `assets.json` check to `validate.ts`. Every file under `public/assets` must be covered by an entry (allowing an explicit glob field). Every literal `path` must exist (with the exact case), or the entry carries `"published": false`. Hide unpublished entries on the About page or label them as such.

### SR-5. About page: an asset's "source" link points to a relative URL made from prose (S4)
- Location: `src/pages/AboutPage.tsx:168` `<a href={a.source} target="_blank" ...>` together with `assets.json` `art-cover-pointing.source` = "Supplied by the site owner; publication not yet identified".
- Evidence: this is the only entry with a `source` that is not https. It renders `href="Supplied by the site owner; ..."`, a relative link. Because of SR-2, it opens a new tab on the in-app 404 page with status 200.
- Impact: a broken link in the credits table, on exactly the item with the weakest provenance.
- Fix: render a link only when `source` matches `^https://`, otherwise plain text. Have the validator require `source` to be a URL or set `sourceNote` instead.

### SR-6. Copyrighted art is deployed but unused, and an asset's recorded "use" is stale (S3 legal / S4 code)
- Evidence: a script compared every `.webp`, `.glb` and `.geojson` in `public/assets` against references in `src/**/*.{ts,tsx,json}`, excluding `assets.json`:
  - `assets/characters/johnny-and-gyro.webp` (348 KB) is not referenced. `assets.json` says "Former home cover (file kept)". The unlicensed Araki artwork stays publicly fetchable at a guessable URL and is never shown.
  - `assets/illustrations/horse-in-motion-1878.webp` (232 KB, public domain) is not referenced, yet `assets.json` gives its use as "Homepage directory, The Dossiers", which is stale.
- Fix: move `johnny-and-gyro.webp` back to `assets-src/` (keep its record as unpublished). Delete the horse image or update its `use`. The SR-4 validator could also flag published files that no code references.

### SR-7. External links in the credits table can carry `javascript:` URLs, because nothing validates asset source URLs (S4)
- Location: `AboutPage.tsx:131,168`, `components/ui/SourceList.tsx:12`.
- Evidence: `sources.json` URLs are validated (`validate.ts:96` requires `^https?://`), but `assets.json` `source` is not. React 19 blocks `javascript:` hrefs (it logs an error and replaces the URL), and the data is first-party and static, so this is not exploitable today. It is a gap in the data checks.
- Fix: the same validator rule as SR-5.

### SR-8. Hand-built marker HTML escapes only `<` (S4)
- Location: `src/features/race/RaceMap.tsx:340` `el.innerHTML = \`...${loc.name.replace(/</g, '&lt;')}...\``
- Evidence: `&` and quotes are not escaped. The data is static and first-party (`geo/locations.geojson`), so there is no XSS, but a name containing `&amp;` or `&lt;` would render wrongly.
- Fix: build the two spans with `document.createElement` and set `textContent`.

### SR-9. `index.html` has no share or SEO metadata, and there is no robots.txt or sitemap (S4)
- Evidence: `index.html` has `description`, `theme-color`, an SVG favicon and a title. It has no `og:*`, no `twitter:*`, no `<link rel="canonical">` and no `apple-touch-icon` or PNG fallback icon. `public/` contains only `_redirects`, `assets/` and `favicon.svg`. Because of SR-2, `/robots.txt` returns HTML.
- Per-route titles work: `useDocumentTitle` is used on every page, and spoiler-safe titles are used where needed (`File D-00x`, `Sealed moment`).
- Given the unlicensed art (see the legal section), the owner may prefer `<meta name="robots" content="noindex">` or a `robots.txt` `Disallow: /` until the rights question is settled, rather than adding OG images.
- Fix: add `public/robots.txt`. If indexing is wanted, add OG and Twitter tags with a public-domain image (for example the Rand McNally map) rather than character art.

### SR-10. `@types/cytoscape` is redundant (S4)
- Evidence: `node_modules/cytoscape/package.json` has `"types": "index.d.ts"` (the package ships its own types). Nothing imports `@types/cytoscape`, and the package's own types take precedence.
- Fix: remove it from devDependencies after `npm run typecheck` confirms nothing changes.

## Potential issues (not verified end to end)

- P-1. **Privacy: OpenFreeMap requests are on by default in the modern view.** `?map=modern` sets `layers.modern: true` (`RacePage.tsx:38`). This loads `https://tiles.openfreemap.org/planet` (TileJSON, then tiles) and `https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf` (glyphs, `RaceMap.tsx:63,154`). The visitor's IP address and Referer go to a third party. There is no privacy note on the About page. All HTTPS, so no mixed content. Offline: the failure is handled (`onModernStatus('failed')`, with the message "Modern detail tiles are unreachable"), and the local Natural Earth layers still render. The 1890 default map and everything else are fully self-hosted. Fonts are bundled through @fontsource, there are no CDNs, and there is no analytics. Suggestion: a one-line privacy note, or default the layer to off.
- P-2. **`assets-src/` is gitignored** (`.gitignore`), and it holds the hand-made spoiler crops, the GLB generator (`assets-src/models/steel-ball/generate.py`) and the originals. CLAUDE.md tells contributors to edit `assets-src/models/steel-ball/` and run `pack-steel-ball.mjs`, which is impossible from a clone. This is a reproducibility and bus-factor risk, not a bug. SESSION_HANDOFF says leaving it out was the owner's choice ("без assets-src").
- P-3. **`BASE_PATH` from Git Bash breaks the build.** Running `BASE_PATH=/sbr/ npx vite build` in Git Bash produced `href="/Program Files/Git/sbr/..."` (MSYS path conversion) and a Vite warning that "base should start with a slash". With `MSYS_NO_PATHCONV=1` the output is correct: `/sbr/favicon.svg`, `/sbr/assets/index-*.js`, and no hard-coded `/assets/` strings in the JS chunks. README line 140 documents `BASE_PATH=/repo-name/ npm run build` without this caveat. CLAUDE.md mentions it only for screenshots.
- P-4. **GitHub Pages 404.html fallback.** Deep links work, but they return HTTP 404, so link previews and crawlers see 404 on every deep link. Vercel, the current host, is not affected.
- P-5. **The worker's source map reference** (`dist/assets/maplibre-gl-worker-*.mjs` ends with `//# sourceMappingURL=maplibre-gl-worker.mjs.map`, and that file is not emitted). This only causes a DevTools warning, made worse by SR-2. No app source maps are emitted (`find dist -name '*.map'` finds nothing).
- P-6. **Personal metadata in a public repo.** The commit author email (a personal gmail, masked here as `***@gmail.com`) and local Windows paths (`C:\Users\<user>\...` in `docs/assets-manifest.md:5` and `docs/character-art-manifest.md:5-6`, plus `SESSION_HANDOFF.md`) are in tracked files and history. `SESSION_HANDOFF.md` is tracked and also names the production URL. This exposes little, but the owner may want to know.
- P-7. **The home cover art itself may be a spoiler.** `docs/character-art-manifest.md` says `hero-pointing.webp` may show a scaly tail lettered "DIODIO" hinting at Diego's Stand. This is a canon and spoiler rule question for the content auditor, noted here because the same file has no identified source.

## Licensing and legal risks

- L-1. **Unlicensed official Araki artwork is publicly deployed (HIGH release risk).** Seven files in `public/assets/characters/` (johnny-joestar, gyro-zeppeli, johnny-and-gyro, hero-pointing, diego-brando, funny-valentine, lucy-steel) are © Hirohiko Araki / LUCKY LAND COMMUNICATIONS / Shueisha, recorded as "Not licensed ... review before public release" in both `ASSETS.md` and `assets.json`. `SESSION_HANDOFF.md:236` confirms they are already published in a public GitHub repo (`origin` = github.com/<owner>/steel-ball-run) and on Vercel production. This is the owner's deliberate choice (CLAUDE.md), so it is reported as a risk, not a bug. There is exposure to DMCA takedowns of the repo and the deployment. Mitigations: keep the art out of the public repo (serve it from the deployment only), add `noindex`, add a takedown contact on the About page, and drop the unused `johnny-and-gyro.webp` (SR-6).
- L-2. **`hero-pointing.webp` (the current home cover) has no identified publication.** "Supplied by the site owner; publication not yet identified." Its provenance as official art is unverified, which conflicts with the CLAUDE.md rule "only official Araki artwork ... verified per file".
- L-3. **A fan poster by an unknown artist remains in public git history.** `public/assets/characters/sbr-fan-poster.webp` was added in `40c70c3` ("the artist is unknown and must be credited or the file replaced before public release") and deleted in `765e9ad`. It is no longer in the tree, and `src`, `ASSETS.md`, `docs` and `assets.json` have no stale references to `sbr-fan-poster`. It can still be retrieved from the public repo's history (68,704 bytes). Removing it fully needs a history rewrite (git filter-repo plus a force-push). That is the owner's decision. Note that `johnny-and-gyro-alt.webp` does not exist in `public/`: only `assets-src/characters/johnny-and-gyro-alt.jpg` exists, and `docs/character-art-manifest.md:43` marks it "not published". So there is no stale reference there.
- L-4. **3D model.** `steel-ball.glb` is recorded in `ASSETS.md:67-77` and `assets.json` (`model-steel-ball`): a procedural model by the owner, CC BY-NC 4.0, design © Araki (fan work), with no external meshes or textures. Its provenance is clear, but the generator is not in the repo (P-2), so the "procedural, no external textures" claim cannot be checked from the repo. The licence string also carries the "review before public release" caveat.
- L-5. **GSAP uses the "Standard 'no charge' license"** (gsap.com/standard-license), which is proprietary and not OSI-approved. It is free for this use. Its restriction concerns tools that compete with Webflow, so it does not apply here. Flagged only because it is the one runtime dependency that is not permissive open source.
- L-6. **Third-party data attribution.** OpenFreeMap / OpenMapTiles / © OpenStreetMap contributors (ODbL) are credited in `SiteFooter.tsx:67`, `ASSETS.md:90` and `assets.json`, and through MapLibre's `AttributionControl` (the attribution comes from the TileJSON). Natural Earth (public domain) is credited in the source attribution. OFL fonts are credited on the About page. OK.

## Verified-OK checks

- **Secrets:** `git log --all -p` grepped for api key/secret/token/password/bearer/private key/AKIA/ghp_/sk-/xox/VITE_/prj_/team_. Only false positives (`resetToken`, `js-tokens`, "secret" in story text). No `.env*`, `*.pem`, `*.key` or credentials files ever appear in history. The build reads only `import.meta.env.BASE_URL` and `.DEV`, and no `VITE_*` variables exist, so `dist/` cannot leak env values.
- **`.vercel/`:** ignored by `.gitignore:9` and untracked (`git ls-files .vercel` is empty, and no history touches it). `.vercel/project.json` contains `projectId: ****MASKED` and `orgId: ****MASKED` (project name `steel-ball-run`). These are identifiers, not secrets. `vercel.json` is tracked, as it should be.
- **dist:** no `*.map` files. External domains in the built JS and CSS are documentation and credit links (jojowiki, Wikimedia, Wikipedia, MathWorld, GitHub, naturalearthdata, maplibre/react docs). The only runtime fetch target is `tiles.openfreemap.org`. `dist/` is gitignored, and its `public` copy matches `public/assets` exactly (diff is empty). The empty `fonts/`, `icons/` and `textures/` folders are harmless.
- **XSS:** no `dangerouslySetInnerHTML`, `setHTML`, `insertAdjacentHTML`, `document.write`, `eval` or `new Function` in `src`. The one `innerHTML` is SR-8. There are no MapLibre popups. Cytoscape labels go to a canvas. URL params (`:stageId`, `:characterId`, `:slug`, `:experimentId`, `?place`, `?map`) are used only as lookup keys, and `?map` is compared with `'modern'`. All three `target="_blank"` links have `rel="noreferrer"` (which implies noopener). No `javascript:` hrefs exist in the code. `localStorage` values are parsed and merged over defaults, which is self-scoped only.
- **BASE_PATH:** `vite.config.ts` `base = process.env.BASE_PATH ?? '/'`. The router basename comes from `BASE_URL`. Every runtime asset URL is built from `import.meta.env.BASE_URL`, and there are no root-absolute `/assets` or `href="/..."` strings in `src`. A test build with `BASE_PATH=/sbr/` into the scratch folder was correct (see P-3 for the Git Bash caveat). `scripts/spa-fallback.mjs` copies `index.html` to `404.html` correctly, with a guard for a missing build.
- **Case sensitivity:** a script compared every `assets/...` string in `src`, `scripts`, `tests` and `index.html` (34 unique) with the actual files under `public/`, matching case exactly. 31 match exactly and there are 0 case mismatches. The exceptions are the `img-coronado` path (SR-4) and the two glob patterns. Templated paths (`RaceMap` geo files, the `RotationScene` GLB, `STAGE_PHOTO`, and so on) resolve to literal strings that were included in the check. `core.ignorecase=true` locally, so git would not catch a rename that changes only case. Worth knowing for the future.
- **Asset records:** all 31 files in `public/assets` are tracked, and all appear by filename in `ASSETS.md`. All are covered by `assets.json` (6 through the two pattern entries). The record problems are SR-4 and SR-6.
- **Dependencies:** `package.json` and the lockfile root agree (dependencies and devDependencies are identical). The installed versions match the specs. `npm ls --all` shows only `UNMET OPTIONAL` platform binaries and optional peers (normal); there are no invalid or extraneous packages. The lockfile has no `deprecated` entries. Runtime licences across 42 production packages: 22 MIT, 8 ISC, 3 BSD-3-Clause, 2 BSD-2-Clause, 1 MIT OR Apache-2.0, 5 OFL-1.1 (fonts), and 1 GSAP Standard (L-5). Nothing copyleft. All runtime dependencies are imported (gsap is dynamic on home). The only unused one is `@types/cytoscape` (SR-10). `package.json` `license: UNLICENSED` plus `private: true` is consistent.
- **Chunk-load failure** after a redeploy is caught by `src/pages/RouteError.tsx` (the regex matches "dynamically imported module|Failed to fetch", and the page offers a reload button).
- **Mixed content:** none. Every runtime URL is https, and the only `http://` strings are localhost in the README and w3.org SVG namespaces.
