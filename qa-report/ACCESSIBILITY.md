# Accessibility audit (WCAG 2.2 AA, applicable parts)

## Method
- **Automated:** axe-core 4.x injected into every route at 1440×900 in Chromium, rules `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa` (`scripts/sweep.mjs`, results in `logs/sweep-chromium.json` › `axe`). 24 routes.
- **Manual / scripted:** keyboard tab-through of `/race` (200 Tabs, 76 unique stops, no trap), keyboard stage selection (`scripts/focuscheck.mjs`), reduced-motion emulation (`scripts/negative.mjs`), Greek-symbol rendering (`scripts/greek.mjs`), code review of focus management and ARIA (`agent-notes/arch-dossiers-spoilers.md`).
- **Not done:** a real screen reader (NVDA, VoiceOver), browser zoom 200 % reflow on every page, Windows High Contrast. See Limitations.

## Automated results (axe)
| Rule | Impact | Routes | Nodes | Where | Assessment |
|---|---|---|---|---|---|
| `color-contrast` | serious | 15 of 24 | 48 | e.g. home marquee `.text-purple` on ink; `.label` read-outs in Race legend | Real. Purple #7829E8 on ink #121116 is about 2.9:1, below 4.5:1 for normal text. Some hits are decorative marquee text, which axe can't exclude. Needs a per-node review; see FIX_PLAN. |
| `label-content-name-mismatch` | serious | 24 of 24 | 29 | header logo `a[aria-label="Steel Ball Run archive, home"]` | Real but minor (WCAG 2.5.3). Visible text "STEEL BALL RUN Transcontinental Archive" is not the start of the accessible name. Fix: `aria-label="Steel Ball Run Transcontinental Archive, home"` or drop the aria-label. |
| `nested-interactive` | serious | all `/race*` | 6 | `<summary>` contains the "Hide legend" `<button>` (`RacePage.tsx:354-360`) | **BUG-015** |
| `target-size` | serious | all `/race*` | 17 | 28 px star buttons on the 1890 map (`.h-7.min-w-7`) that sit closer than 24 px to a neighbour | Real (WCAG 2.5.8). Clustered stars overlap their targets. Pinch or zoom is the workaround, but give the hit area spacing or merge the cluster. |

No violations on `/about`, `/spin`, `/dossiers/johnny-joestar`, `/race/moments/*` or the 404 pages beyond the logo name mismatch.

## Manual findings
| ID | Finding | Status |
|---|---|---|
| BUG-010 | Focus jumps to `<main>` on in-page stage selection; the next Tab goes back to stage 1 | FAIL (confirmed) |
| BUG-007 | Spin 02 auto-rotates under `prefers-reduced-motion: reduce` | FAIL (confirmed) |
| BUG-024 | ω/φ/θ shown as Ω/Φ/Θ (visual only; DOM and accessible names are correct) | FAIL (visual) |
| A11Y-N1 | Graph nodes can't be selected with the keyboard (`RelationshipGraph.tsx:196`). Mitigated: the graph is `role="img"` with a label pointing to the text list below it, which carries the same relationships. | Tech debt |
| A11Y-N2 | Mobile menu doesn't move focus into the opened menu (from code review) | Potential |
| — | Skip link present (code; not exercised). `<main>` receiving focus is right when the section changes, but the same code fires on in-page stage selection: that is BUG-010. | PASS for section changes only |
| — | Spoiler panel is a native modal `<dialog>` (code review); Escape closes it (existing e2e). Focus restoration not separately verified. | PASS (partial) |
| — | No keyboard trap in 200 Tabs on `/race` | PASS |
| — | Under reduced motion no CSS animation is running on the home page (scripted). GSAP skip is from code review only. | PASS (partial) |
| — | Map alternatives: the stage list and records are text; `?map=modern` without WebGL falls back to an SVG map; the 3D experiment shows read-outs and a text fallback without WebGL | PASS |
| — | Every route type has a descriptive `<title>`; sealed records keep a neutral one. All sealed moments share "Sealed moment" by design: a unique title would leak. | PASS |
| — | `<html lang="en">`; Japanese only in `.jp` spans | PASS (lang attr on `.jp` spans not verified) |

## Limitations
- No assistive technology was run. Results are axe plus scripted keyboard checks.
- Contrast was checked by axe only on the default state of each page, not hover, focus or open panels.
- Touch was tested only as Chromium touch emulation (pinch e2e). No real device was used.
