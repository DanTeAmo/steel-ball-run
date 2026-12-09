# QA notes: The Spin (WebGL and maths audit)

Scope: `src/features/spin/*`, `src/utils/{golden,spirals,webgl}.ts`, `src/pages/{SpinPage,ExperimentPage}.tsx`,
`tests/unit/math.test.ts`. I also read `src/hooks/motion.ts` (`useProgress`, `useInView`) because the experiments depend on it.

Test file: `tests/unit/qa-spin.test.ts`. Run it with `npx vitest run tests/unit/qa-spin.test.ts`. Result: **21 passed, 7 expected fail**.
Every `it.fails` test asserts the correct behaviour and currently fails. I removed `.fails` in a temporary copy and checked that each one fails for the stated reason (the assertion messages are quoted below).
The RotationScene tests stub only the GPU-facing parts: `WebGLRenderer`, `OrbitControls`, `GLTFLoader` (a controllable promise) and `steelStudio`. The scene graph, the quaternion maths and the pointer handlers run unmodified.

---

## Confirmed defects

### 1. Raising "Iterations" above 8 draws nothing new (Experiment 01)
- **Severity:** S2. This is the main control of the experiment. Iteration counts 9 to 12 never appear unless the user presses Resume or Reset.
- **Where:** `src/hooks/motion.ts` `useProgress` (`const [raw, setRaw] = useState(max)`, `value = Math.min(raw, max)`), used by `src/features/spin/GoldenRatioExperiment.tsx:41`. Squares are hidden at `GoldenRatioExperiment.tsx:105` (`vis = t - i`).
- **Evidence:** Test `CONFIRMED (S2): raising "Iterations" above the initial 8…` fails with `expected [ …8 rects ] to have a length of 12 but got 8`. The readings show 12 terms and the ratio table has 12 rows, but the figure keeps 8 squares and the true spiral stops at 8 quarter turns. The button label also switches to "Resume", because `complete` is now false.
- **Root cause:** `raw` is set to `max` only on mount (and on reset/play). When `max` grows while idle, `value` stays at the old `max`. Lowering works because of the `Math.min` clamp.
- **Fix:** In `useProgress`, if the hook is not playing and was complete, follow `max`. For example, track `wasComplete` and `setRaw(max)` in an effect when `max` changes. A simpler option is to call `prog.reset()` from the Iterations `onChange`.

### 2. Two-finger gesture flings the ball with a stale, unclamped hand velocity (Experiment 02)
- **Severity:** S3. On touch devices, starting a camera pinch or orbit while one finger is on the ball sends the ball spinning, often at more than 100 rad/s.
- **Where:** `src/features/spin/RotationScene.ts:326-331` (second pointer sets `this.drag = null` and returns), `:363-370` (clamp and the "held still >80 ms" rule run only in `onPointerUp` while a drag is active), `:401` (loop applies `flick` whenever `!this.drag`).
- **Evidence:**
  - `CONFIRMED (S3): a second finger … does not fling the ball…`: finger 1 makes a quick drag, rests for 500 ms, then finger 2 lands. The next frame turns the body by **1.92 rad** (expected 0).
  - `CONFIRMED (S3): the flick never exceeds FLICK_MAX…`: after finger 2 lands, `flick` is **261.8 rad/s**, against `FLICK_MAX = 30`.
  - In both cases, when finger 1 later lifts, `onPointerUp` returns early because `drag` is already null, so the 80 ms rule and the clamp never run.
- **Root cause:** The hand-over to the camera drops the drag without settling the flick.
- **Fix:** In the `pointers.size > 1` branch, call `this.flick.set(0, 0, 0)` before nulling `drag`. Also restore `cursor = 'grab'`. Alternatively, run the same release logic as `onPointerUp` (staleness check and clamp).

### 3. Fibonacci tiling at 2 iterations overflows the figure (Experiment 01)
- **Severity:** S3. A visible rendering error at a slider value the UI allows.
- **Where:** `GoldenRatioExperiment.tsx:79` (viewBox width is fixed at `PHI * H + 2·PAD`) against `fibonacciConstruction(2)`, which produces a 2 × 1 rectangle (`c.width = 2`). The rectangle is drawn at `:98` with `W = c.width * H`.
- **Evidence:** Test `CONFIRMED (S3): the Fibonacci tiling at 2 iterations…` fails with `expected 1200 to be less than or equal to 1010.82`. The second square (x 600 to 1200) and the right edge of the outer rectangle are cut off by about 190 SVG units. Ratios for other n: n=1 gives 1, n=3 gives 1.5, n=4 gives 1.667 (inside the 40-unit padding), and n≥5 converge to φ. Only n=2 overflows.
- **Fix:** Size the viewBox from `Math.max(PHI, c.width)`, or set the Iterations slider minimum to 3 in Fibonacci mode.

### 4. Reduced motion ignored: the steel ball auto-spins and keeps spinning after a flick (Experiment 02)
- **Severity:** S3. It breaks a project rule: CLAUDE.md says "Respect `prefers-reduced-motion`".
- **Where:** `RotationExperiment.tsx:8-16` (`DEFAULTS.paused = false`, `omega = 2`) and `:35-36` (`setRunning(true)`). Nothing in `src/features/spin/` reads `usePrefersReducedMotion`; grep finds no match. Flick inertia (`RotationScene.ts:401-411`) is not gated either.
- **Evidence:** Test `CONFIRMED (S3, project rule)…`: with `matchMedia('(prefers-reduced-motion: reduce)')` returning true, the scene is created with `paused: false, omega: 2` (`expected false to be true`). The Pause button prevents a WCAG 2.2.2 failure, but the project rule is stricter. The other two experiments do respect it through `useProgress`.
- **Fix:** Start with `paused: true` when `usePrefersReducedMotion()` is true, and possibly skip flick inertia.

### 5. Render loop starts even when the canvas is already off-screen or the tab is hidden (Experiment 02)
- **Severity:** S4. Wasted GPU and battery: the loop renders every frame off-screen until the canvas has scrolled into view once.
- **Where:** `RotationExperiment.tsx:35-36` calls `setRunning(true)` unconditionally after the async `import('./RotationScene')`. The visibility effect at `:47-52` ran earlier, when `sceneRef.current` was still null, and does not rerun until `inView` changes.
- **Evidence:** Test `CONFIRMED (S4): a scene created while the canvas is off-screen…`: IntersectionObserver reports "not intersecting" before the chunk resolves, and the last `setRunning` call is `true` (`expected true to be false`). This is realistic: the `three` chunk is large and on phones the canvas sits below the tall page header. A hidden tab (`document.hidden`) takes the same path, although browsers throttle rAF there.
- **Fix:** Replace `setRunning(true)` with `setRunning(inViewRef.current && !document.hidden)`, using a ref that mirrors `inView`.

### 6. The printed "arc vs spiral" deviation is about 14% too high (Experiment 01)
- **Severity:** S4. A numerical inaccuracy in a stated figure.
- **Where:** `src/utils/golden.ts:134-147` (`maxArcDeviation`) takes the distance to the nearest *vertex* of a 120-sample-per-quarter-turn polyline. The result is printed at `GoldenRatioExperiment.tsx:211`.
- **Evidence:** The page says "at most **1.32%** of the rectangle's height". A dense reference (4000 samples per quarter turn, point-to-segment distance, and separately 20 000 samples point-to-vertex) gives **1.154%**. The vertex spacing (about 0.016 near the outer arc) is comparable to the deviation itself. The test `maxArcDeviation is within 2 % …` passes at its 15% tolerance and records the bias (it always over-estimates).
- **Fix:** Measure point-to-segment distance, or minimise over θ analytically (golden-section search per arc point). Raising the sample count alone is too slow on this O(N·M) path.

### 7. `fibonacciConstruction().pole` is garbage (latent)
- **Severity:** S4. Latent: the UI only uses the pole of the golden construction (`GoldenRatioExperiment.tsx:50,62`).
- **Where:** `golden.ts:64` (`total = Math.max(iterations, 40)`) together with `golden.ts:125-131`.
- **Evidence:** `fibonacciConstruction(6).pole.x = 98516.125`, and n=2 gives `(5.4e6, -8.7e6)`, even though the rectangle is 1.625 × 1. A Fibonacci rectangle is used up after n cuts, so the later hidden cuts have zero or negative sizes. Test `CONFIRMED (S4, latent)` fails with `expected 98516.125 to be less than or equal to 1.625`.
- **Fix:** Pass a flag to stop after `iterations` cuts for the Fibonacci case. Alternatively, drop `pole` from the return type of `fibonacciConstruction`, or document that it has no pole.

---

## Potential issues (unconfirmed)

- **WebGL context loss and restore** (`RotationScene.ts`): there are no `webglcontextlost`/`restored` handlers. Three r18x handles loss internally: it calls `preventDefault` and `render()` becomes a no-op. On restore, however, the PMREM environment (`steelStudio`, a `WebGLRenderTarget`) comes back as an empty texture. The ball is metallic (metalness 0.88 on the placeholder and the GLB), so it would likely render almost black until the page reloads. Not tested on a GPU. Suggested fix: on `webglcontextrestored`, rebuild `steelStudio`.
- **"Point's speed" and "ω (signed)" while paused or during a hand turn** (`RotationExperiment.tsx:195-204`): these show `ω·r⊥` from the slider, so a paused ball reads, for example, "1.638 R/s". `telemetry.angle` and "Revolutions" count only the simulated spin, not hand turns or flicks, although the `Telemetry.angle` doc says "total rotation". This may be intentional ("speed at the set ω"). Product should decide.
- **Reset during OrbitControls damping** (`RotationScene.ts:375-385`): `reset()` moves the camera home but does not clear OrbitControls' residual damped `sphericalDelta`, so the camera can drift slightly after Reset if the user had just orbited. Not reproduced in a browser.
- **Cursor stays `grabbing`** when a second pointer cancels the drag (`RotationScene.ts:328-330`). This is cosmetic and mostly invisible on touch screens.
- **Other objects inside the GLB** are never disposed (only `SteelBall` is taken from `scene`). This is harmless if the file contains only that mesh, which I did not inspect.

## Technical debt

- `golden.ts:18` doc comment says "k = 1 … n-1", but the function returns n ratios (k = 1 … n).
- `GoldenRatioExperiment.tsx:85-92`: the clipPath is in `userSpaceOnUse` on the transformed `<g>`, so it scales with zoom and clips nothing beyond what the SVG viewport already clips. The SVG IDs `gr-clip` and `sp-clip` are global. Both are fine with one experiment per page, but would collide if the component were rendered twice.
- `RotationScene.ts:144` and `:255`: the placeholder geometry and material are disposed on model load and again in `dispose()`. A second `dispose()` is a no-op in three, so this is harmless.
- The Archimedean slider allows `a = 0`, so `r(0) = 0` and the tip marker starts on the pole. This is fine, and noted only for completeness.
- `math.test.ts:27-28` checks error sign alternation only for k = 3 and 4. The new tests cover all k and the φ² contraction.

## Verified OK

**Maths (independent references, in `qa-spin.test.ts`):**
- φ = (1+√5)/2 = 2cos(π/5), 1/φ = φ−1, φ² = φ+1.
- `fibonacci(n)` equals Binet's formula `round(φⁿ/√5)` up to F(70), which is exact in float64. n = 0, negative or NaN gives `[]`. Overflow would start only beyond about n = 1476; the UI goes up to 13.
- `fibonacciRatios`: Cassini sign alternation (below φ for odd k), and the error shrinks by about φ² per step. n = 0 and n = 1 are handled.
- `goldenConstruction`: the squares tile the rectangle exactly (Σ areas + the φ⁻¹¹·φ⁻¹² remainder = φ), lie inside it, do not overlap, have sizes φ⁻ⁱ (labels `1, 1/φ, 1/φⁱ` are correct), and consecutive quarter arcs join (C⁰-continuous). The pole matches the analytic value (existing test).
- `trueGoldenSpiral`: radius ratio is exactly φ per quarter turn about the pole, it turns clockwise on screen, and it passes through the arc junctions (existing test).
- `spirals.ts`: `GOLDEN_B` = ln φ/(π/2) = 0.3063489625, and e^(2π·b) = φ⁴. The golden spiral samples coincide with the logarithmic spiral at b = `GOLDEN_B`. The per-turn growth labels are right (+2πb, ×e^(2πb), ×φ⁴). `sampleSpiral` ends at θ = turns·2π for fractional turns, and turns = 0 still gives 2 points. `maxRadius` equals the sampled maximum at every slider extreme and stays finite (worst case about 4e12). Degree labels on the polar grid are consistent with y-up drawing.
- Slider inputs are `type=range`, so `Number(value)` cannot produce NaN. No NaN path is reachable from the UI.

**RotationScene:**
- Frame-rate independence: 120 frames at 60 fps and 60 frames at 30 fps give the same pose (angle difference < 1e-9). The 0.05 s clamp only slows the spin below 20 fps, which is intentional.
- Quaternion drift: after 20 000 frames, |q| = 1 to 1e-11 without per-frame normalisation (float64). The drag path normalises explicitly.
- Rotation is about the centre: r⊥ stays constant to 1e-12 over 200 frames. A GLB authored off-centre is re-centred on its bounding box (tested).
- Paused, and ω = 0, never turn the body. Direction −1 is the exact inverse of +1. Slider range is 0–12, so there is no negative ω. The `omega > 0` guard is correct.
- Single-finger flick: clamped to 30 rad/s, decays exponentially (frame-rate independent `exp(-k·dt)`), and snaps to 0. Holding still for more than 80 ms before release leaves the ball still. `pointercancel` clears the flick.
- Trackball maths: Holroyd's sheet `z = d²≤½ ? √(1−d²) : ½/√d²`. Camera-to-world conjugation `cam·turn·cam⁻¹` is correct. Angle and axis are extracted with `|w|`, and the axis is negated for w < 0 (shortest arc). Pointer capture is taken on the primary button or touch. Right and middle buttons pass to OrbitControls.
- Lifecycle: `dispose()` cancels rAF via `setRunning(false)`, disconnects the ResizeObserver, removes all 4 canvas listeners, and disposes the controls. Every geometry, material and texture goes through `disposables`, including the PolarGridHelper and the GLB textures. It also disposes the PMREM target, disconnects the Timer from `visibilitychange` (`timer.dispose()`), nulls `scene.environment`, calls `renderer.dispose()` and `forceContextLoss()`, and removes the canvas. `steelStudio` frees the equirect source and the PMREMGenerator straight away.
- GLB resolving **after** `dispose()`: the late geometry, material and textures are disposed, and the renderer is not touched (tested). A load that rejects after dispose is silent; before dispose it sets `model = 'error'` (tested).
- `loop` returns immediately once `running` is false, so no frame runs after dispose.
- React: the dynamic-import effect handles unmount before resolve (`disposed` flag) and StrictMode's double invoke. The `visibilitychange` listener is removed on cleanup, and the telemetry interval is cleared. `apply(p)` on every params change and `reset()` (`apply(DEFAULTS, true)` then `reset()`) are consistent.
- `hasWebGL()` caches its result and releases the probe context via `WEBGL_lose_context`. WebGL absent gives the text fallback, and the buttons are disabled.

**Pages:** `ExperimentPage` resolves unknown slugs to `NotFoundPage` and filters related characters through `canSee`. `canonNote` is wrapped in `<Sealed>`. The `SpinPage` mini-figures are static SVG. Nothing in either page is spoiler-relevant beyond what is already gated.
