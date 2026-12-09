# Performance

All numbers come from `scripts/perf.mjs` (`logs/perf.json`), the production build served by `vite preview` on localhost with a cold cache, Chromium headless with **SwiftShader software WebGL**. Profiles:
- **desktop:** 1440×900, no throttling.
- **mobile:** 390×844, CDP 4× CPU slowdown, 150 ms latency, 1.6 Mbps down.

Localhost has no TLS or CDN latency, so real-world first visits will be slower than "desktop". WebGL-heavy numbers (Spin 02 long tasks, fps) reflect a software rasteriser and **overstate real GPU cost**. Lighthouse was not run (not installed); metrics come from `PerformanceObserver` (LCP, CLS, longtask) and are approximations, e.g. TBT ≈ Σ(longtask − 50 ms).

## Build output (`logs/build.log`)
| Chunk | Raw | Gzip | Loaded on |
|---|---|---|---|
| maplibre | 1 092 kB | 300 kB | `/race?map=modern` only |
| maplibre worker | 524 kB | — | same |
| three | 641 kB | 160 kB | `/spin/rotational-dynamics` |
| cytoscape | 441 kB | 139 kB | `/dossiers` |
| index (app shell + React + router) | 338 kB | 107 kB | every page |
| gsap | 114 kB | 45 kB | home only (dynamic) |
| CSS | 234 kB | 86 kB | every page (mostly @fontsource `@font-face` rules; actual font files load on demand: 7 woff2 per page) |

Code splitting works as documented. No chunk-size warnings (limit raised to 1 200 kB in `vite.config.ts`).

Static media: `steel-ball.glb` **5.7 MB**; `rand-mcnally-1886-hi.webp` 4.97 MB (loaded only on zoom; `lo` is 1.05 MB); portraits 147–524 kB each.

## Page metrics
| Route | Desktop LCP | Desktop TBT≈ | Mobile FCP | Mobile LCP | Mobile CLS | Transfer |
|---|---|---|---|---|---|---|
| `/` | 752 ms | 23 ms | 1.53 s | **7.36 s** | 0.007 | 2.08 MB |
| `/race` | 528 ms | 0 | 1.50 s | 2.33 s | 0.002 | 1.34 MB |
| `/race?map=modern` | 204 ms | 71 ms | 1.51 s | 2.32 s | 0.001 | 0.76 MB (+ external tiles) |
| `/dossiers` | 212 ms | 0 | 1.56 s | **7.20 s** | 0.008 | 1.98 MB (desktop) |
| `/dossiers/johnny-joestar` | 212 ms | 0 | 1.52 s | 5.02 s | 0.001 | 0.76 MB |
| `/spin/rotational-dynamics` | 1.52 s | **1 744 ms** | 1.53 s | 2.38 s | 0.041 | **6.05 MB** (network idle at 33 s on slow 4G) |
| `/spin/golden-ratio` | 220 ms | 0 | 1.50 s | 2.34 s | 0.017 | 0.32 MB |
| `/about` | 208 ms | 0 | 1.49 s | 5.21 s | **0.158** | 0.82 MB |

Click-to-next-frame on the first button in `<main>` ranged from 5 to 80 ms. The 80 ms was Spin 02 while the scene was initialising.

## Issues (performance class)
| ID | Issue | Evidence | Suggested fix |
|---|---|---|---|
| PERF-1 | Home and Dossiers LCP above 7 s on throttled mobile. On `/dossiers` the LCP is the Johnny portrait (418 kB). At ch. 95 the home page pulls six portraits (1.7 MB) although `loading="lazy"`: they sit inside Chromium's lazy-load distance on a phone. | `logs/weights.log` | Serve portraits at card size (`srcset`/`sizes`, about 400 px wide, ≈ 40–80 kB), `fetchpriority="high"` on the single LCP image |
| PERF-2 | Spin 02 transfers 6 MB (GLB 5.7 MB); with slow 4G the model arrives around 30 s. The plain-sphere placeholder and status line keep the page usable. | `logs/perf.json` | Draco/Meshopt geometry and KTX2 textures, or a smaller default with a high-detail upgrade |
| PERF-3 | About CLS 0.158 on mobile (above the 0.1 "good" threshold) | `logs/perf.json` | Reserve image boxes (`width`/`height` or aspect-ratio) on the About figures; check font swap |
| PERF-4 | No long-term caching of hashed assets (SR-1); every repeat visit revalidates about 40 files | `vercel.json` | See SECURITY.md SR-1, including the shared `assets/` folder trap |
| PERF-5 | Rotation loop runs while off-screen until first scrolled into view (BUG-018) | code + unit test | — |

## Stress and leak results (`logs/stress-console.log`, `logs/stress-monkey_spinLoadRace.json`, `logs/listeners*.log`)
Metrics were taken after forced GC (`HeapProfiler.collectGarbage`), via CDP `Performance.getMetrics`, with a wrapped `getContext` counting WebGL contexts created and lost.

| Test | Result |
|---|---|
| 100 client-side page transitions | PASS. Heap 3.1 → 8.1 MB (lazy chunks now resident), DOM nodes 694 → 987 (ends on a different page), listeners 219 → 212, 0 errors |
| 50 full-load and 50 client-side mounts of Spin 02 (some mid-GLB) | PASS. 52 contexts created, **52 lost** (none leaked), 0 canvases left, **0 rAF callbacks/s** on the idle page afterwards, heap 7.8 MB |
| 50 mounts of the 1890 map and MapLibre | PASS. 25 contexts created, 25 lost, 0 rAF/s afterwards, heap 11.3 MB |
| 100 ω changes (incl. 0, max 12, −1, 1e9, "abc"), 100 axis and direction changes, 40 pause, 30 reset | PASS. No NaN, Infinity or undefined in read-outs, 0 errors, 1 live context |
| 100 stage switches (every third with `?map=modern`) | PASS. Final URL and heading consistent, 35 created / 34 lost (1 live), 0 errors |
| 100 changes of the spoiler chapter slider | PASS. Storage ends consistent (`maxChapter: 30`), correct sealing, 0 errors |
| Seeded monkey test (seed 20261209, 300 random valid actions incl. resizes, drags, wheel, history) | PASS (no error, no crash). Steps in `logs/monkey-steps.txt`. Listener count 219 → 904 at the end; follow-up isolation (`listeners2/3.log`) shows counts rise and fall with what is mounted (modern map, legend, markers) and stay flat over 4 navigation rounds and 30 repeat visits. **No monotonic growth found.** |
| Leaving Spin 02 while the GLB is downloading | PASS. No canvas left, no error |
| 10-minute soak, ω = 12 rad/s | see below |

## Soak
`logs/stress-soak.json`: Spin 02 running for 10 min at ω = 12 rad/s (slider max; the script asked for 100 and it clamped). That is about 1 150 revolutions, sampled every ~30 s after forced GC.

| t | 2 s | 155 s | 308 s | 461 s | 584 s |
|---|---|---|---|---|---|
| heap (MB) | 5.8 | 6.4 | 6.4 | 6.4 | 6.2 |
| DOM nodes | 574 | 575 | 575 | 575 | 575 |
| JS listeners | 242 | 242 | 234 | 234 | 234 |
| rAF/s (SwiftShader) | 12 | 12 | 8 | 11 | 13 |
| marked point r⊥ | 0.819 R | 0.819 R | 0.819 R | 0.819 R | 0.819 R |

**PASS.** No memory, DOM or listener growth, 0 errors and warnings. r⊥ is identical to 3 decimals for the whole run, so the quaternion integration doesn't drift (it agrees with the unit-level drift test). Frame rate fluctuated 5–13 rAF/s under the software rasteriser. The dips coincide with outside load (a concurrent rebuild in the working tree around 18:34–18:37, and the reviewer's browser runs) and recover fully, so there is no degradation trend. Real-GPU fps was not measured.

Note: during the session the working tree gained an uncommitted 6.4 MB re-pack of `steel-ball.glb` (not part of this audit). PERF-2 numbers refer to the audited 5.7 MB file; the new file adds about 0.66 MB.

## Not measured
Real-GPU fps, GPU memory, INP from real input, Firefox or WebKit performance, production CDN behaviour, battery. CPU throttling was applied only in the mobile profile.
