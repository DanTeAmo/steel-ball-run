# Compatibility

## Browsers actually run
| Engine | Version (Playwright build) | How | Coverage |
|---|---|---|---|
| Chromium | Playwright chromium-1255 (headless) | sweep, existing e2e, new e2e, stress, negative, perf | 24 routes × 13 viewports (312 loads) + all scripted scenarios |
| Firefox | Playwright build (installed for this audit) | sweep | 24 routes × 390×844 and 1440×900 |
| WebKit | Playwright WebKit 27.2 (installed for this audit) | sweep | 24 routes × 390×844 and 1440×900 |

**Not run:** branded Chrome, Edge, real Safari (macOS/iOS), real Android or iOS devices, Firefox Android. Mobile results come from viewport emulation (Chromium touch emulation for pinch) and **are not real-device testing**. Edge exists on this machine but wasn't driven separately. It shares Chromium's engine, so the Chromium findings are expected to apply.

## Results
| Check | Chromium | Firefox | WebKit |
|---|---|---|---|
| All 24 routes render, no page errors or failed requests | PASS | PASS | PASS |
| Three.js steel ball renders (screenshot) | PASS | PASS | PASS (`screenshots/sweep/webkit-1440x900-_spin_rotational_dynamics.png`) |
| 1890 map and `?map=modern` render | PASS | PASS | PASS |
| Console noise | Cytoscape "custom wheel sensitivity" warning on `/dossiers` | same, plus a benign "WebGL context was lost" from the `hasWebGL()` probe and cube-map `generateMipmap` lazy-init warnings | same Cytoscape warning |
| Aborted request | — | `lucy-steel.webp` `NS_BINDING_ABORTED` on `/race/moments/trinity-vault` at 390 px (responsive source switch; image still shown) | — |
| Greek symbol uppercasing (BUG-024) | FAIL | FAIL | FAIL |
| Horizontal overflow | only at 3840×2160 on `/race*` (BUG-017) | none at tested sizes | none at tested sizes |

## Viewports (Chromium)
320×568, 360×800, 375×667, 390×844, 430×932, 768×1024, 1024×768, 1280×720, 1366×768, 1440×900, 1920×1080, 2560×1440, 3840×2160. No horizontal overflow except BUG-017 at 3840. Screenshots of 320, 390, 1440 and 3840 for every route: `screenshots/sweep/`.

## Environment fallbacks (Chromium, `logs/negative.json`)
| Condition | Result |
|---|---|
| WebGL disabled (`--disable-webgl --disable-3d-apis`) | PASS: `?map=modern` → SVG map; 1890 map still works (no WebGL needed); Spin 02 → text fallback; Dossiers fine |
| `localStorage` throws on every call | PASS: all pages render; progress works in memory for the session |
| Corrupt values in every storage key | PASS: defaults restored, no crash |
| Offline after first paint, then a lazy route | PASS: RouteError "Archive fault … Reload"; recovers when online |
| External tile host unreachable | PASS: map, markers and route still drawn |
| GLB 404, corrupt GLB, HTML served as GLB | PASS: "model unavailable: plain sphere shown", scene keeps running |
| `prefers-reduced-motion: reduce` | FAIL for Spin 02 (BUG-007); PASS for home CSS |

## Not covered
Browser zoom 80–200 % (only emulated through viewport widths), high DPR (all runs at DPR 1), orientation-change events, real touch hardware, screen readers.
