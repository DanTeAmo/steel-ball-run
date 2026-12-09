# Independent review of the QA audit

Reviewer: independent agent, 2026-12-09, `main` @ 765e9ad, preview on :4173 (restarted mid-review).
Status: complete.

## Bug verdicts

Method: every claim re-read against `src/` at 765e9ad; UI claims re-run in Chromium against :4173
(own scripts in `qa-report/review-scripts/`), and every `it.fails` / `test.fail` was flipped to a plain
test in a copy (`review-scripts/flip/`, `review-scripts/e2e-flip/`) to see *why* it fails.

Baseline note: since ~18:34 the tree has uncommitted non-audit edits (`RotationScene.ts` texture
dispose, re-packed GLB, ASSETS.md) and `dist/` was rebuilt from them. They do not change any verdict.
Line numbers below are checked against `git show 765e9ad:<file>` (e.g. BUG-011 second-pointer branch
is `RotationScene.ts:328-331` at 765e9ad, `:336-339` in the dirty tree).

| Bug | Verdict | Line numbers | Notes |
|---|---|---|---|
| BUG-001 | CONFIRMED, scope understated | `CharacterPage.tsx:65`, `:358` correct | Sweep: all 5 dossiers leak through Sources (Johnny→"Tusk" at p10, Diego→"Scary Monsters" at p10/24, Gyro→"Saint's Corpse"/"Ball Breaker", Valentine→D4C, Lucy→Ticket to Ride). S1 right. |
| BUG-002 | CONFIRMED, SEVERITY WRONG → S2/P1 | `RacePage.tsx:76-85` (filter at :82-83), panel `:148-151` | Mechanism real, but needs a non-default toggle *and* a hand-made `?place=` deep link to another stage's place; the demonstrated name (Trinity Church) is the publicly announced finish the team itself accepts as public. The stronger, unproven variant is the modern/SVG map: `only` = route of the selected stage with no stage gate, so `/race/9th-stage?map=modern` in only-mode would hand Coney Island/Brooklyn Bridge to `RaceMap` and `ArchiveMapSvg` (`:309`, `:328`). Should be fixed, but S1 overstates it. |
| BUG-003 | CONFIRMED | `AboutPage.tsx:61-63`, `:127-138`, `:165-177` correct | Sweep: 26–37 hits per progress on `/about` (Stand names, Lucy, Valentine, Coney Island, Brooklyn Bridge, Independence Hall). S2 fair. |
| BUG-004 | CONFIRMED | `motion.ts:42-47`; `GoldenRatioExperiment.tsx:41,105` | Flipped unit fails on the assertion ("length 12 but got 8"). S2 acceptable (S3 also defensible). |
| BUG-005 | CONFIRMED, SEVERITY WRONG → S3/P2 | `RotationExperiment.tsx:29-46` correct | Real race, but the window is only the RotationScene chunk download, and the next touch of any control re-applies all params (`apply(p)` gets the full object). Annoying, not a broken feature. |
| BUG-006 | CONFIRMED (config), SEVERITY WRONG → S4/P2 | `vercel.json`, `public/_redirects` | Reproduced on preview only for `Accept: */*` / `text/html`; `Accept: application/octet-stream` gets 404. Hygiene/SEO issue; stale-chunk case is already caught by RouteError. Its e2e test checks `vite preview`, not the deploy config (see test issues). |
| BUG-007 | CONFIRMED | `RotationExperiment.tsx:8-16, 35-36` | Flipped unit fails on its assertion. CLAUDE.md rule break; S3 right. |
| BUG-008 | CONFIRMED, SEVERITY WRONG → S4/P3 | `MomentPage.tsx:101-103` correct | Only reachable after the reader explicitly unseals that moment, and the unsealed page's own text already names the person ("Funny Valentine, President of the United States..." on `the-president`; "Valentine's Stand..." on `d4c`; "Lucy manifests..." on `ticket-to-ride`). The caption adds no information — it is an inconsistency, not a leak. |
| BUG-009 | CONFIRMED (owner decision) | `RacePage.tsx:82`, `StagePanel.tsx:23, 169-174` | Also applies to stage photos (NEW-3). S3/S4. |
| BUG-010 | CONFIRMED (code + unit flip: `activeElement` is `<main>`) | `RootLayout.tsx:14-20` correct | See e2e results below. |
| BUG-011 | CONFIRMED | report says `RotationScene.ts:326-331`; actual `:328-331` at 765e9ad | Flipped unit fails on assertion (261.8 > 30). |
| BUG-012 | CONFIRMED | `SpoilerContext.tsx:26-29` (save effect is `:29`) | Flipped unit: `expected 0 to be 50`. |
| BUG-013 | CONFIRMED | `usePersistedState.ts:10-13` | Flipped unit: `expected null to be false`. |
| BUG-014 | CONFIRMED | `GoldenRatioExperiment.tsx:79` | 1200 > 1010.8. |
| BUG-015 | CONFIRMED (code) | `RacePage.tsx:354-360` | |
| BUG-016 | CONFIRMED | `AboutPage.tsx:168`; `assets.json` source is prose | |
| BUG-017 | CONFIRMED | `RaceTimeline.tsx:146` | |
| BUG-018 | CONFIRMED | `RotationExperiment.tsx:35-36` | |
| BUG-019 | CONFIRMED by code, figure not re-measured | `golden.ts:134-147` | |
| BUG-020 | CONFIRMED | `CharacterPage.tsx:296` | Same "range end" hint exists in the stage list (`RacePage.tsx:255`, "ch. 60–91") and `StagePanel.tsx:41`; arguably by design. |
| BUG-021 | CONFIRMED | `AntiqueMap.tsx:187` | |
| BUG-022 | CONFIRMED | `AntiqueMap.tsx:576` (also `:580`, `:584` "1 moments") | |
| BUG-023 | CONFIRMED | `golden.ts:125-131` | 98 516 vs 1.625. |
| BUG-024 | CONFIRMED (code) | `.label` `index.css:142-148`, `Controls.tsx:20`, `RotationExperiment.tsx:151,195`, `GoldenRatioExperiment.tsx:238,283`, `SpiralExperiment.tsx:180` | Accessible text correct. S3 is defensible on a notation page; S4 also reasonable. |

No bug is a false positive. Disagreements are severity only: BUG-002 (S1→S2), BUG-005 (S2→S3),
BUG-006 (S3→S4), BUG-008 (S3→S4).

## Test-quality issues

Runs (all against the restarted :4173):
- `npx vitest run`, idle machine: **8 files, 79 passed, 18 expected fail, 0 failed** (3.7 s).
- `npx vitest run` while my sweep and the soak were running: **8 failed** (40 s), including 5
  pre-existing tests in `spoilers.test.tsx` and 3 QA "verified OK" tests — all `Unable to find
  role="heading"` after the default 1 s `findBy` timeout while lazy routes load.
- `npx playwright test tests/e2e/qa-regressions.spec.ts --reporter=list`: **15 passed, 1 skipped**
  (14 expected failures + 2 controls; BUG-010 skipped on the mobile project by design).
- Flipped copies (`.fails` removed): idle, all 18 unit and all 7 e2e cases fail **on their stated
  assertion** (e.g. "length 12 but got 8", "261.8 ≤ 30", "Expected 404 Received 200", e2e BUG-005
  angle 1.0 → 7.2 rad while the button says Resume). The team's "each test was flipped once" claim holds.

Issues:
1. **Expected-failure tests pass for the wrong reason under load.** Under CPU load the flipped unit
   copies for BUG-001 (Valentine, Gyro), BUG-002 and BUG-008 failed with `Unable to find role="heading"`
   (timeout), not with the leak assertion. As `it.fails`, such a timeout is reported as a pass, so a
   fixed bug on a slow CI box can still show "expected fail" and a real regression in rendering is
   hidden. Fix: give route-level `findBy*` an explicit timeout (e.g. 10 s), or assert the page loaded in
   a separate normal test, or write these as normal tests asserting the bug's presence with a
   comment.
2. **BUG-006 e2e tests the wrong system.** It hits `vite preview`, whose SPA fallback is Vite's, not
   `vercel.json`/`_redirects`. Fixing the deploy config will not flip it, so the `test.fail` will stay
   "green" forever. Test the config (unit-test the rewrite regex) or run against a Vercel preview.
3. **BUG-002 tests use the one place the team declares public** (`trinity-church`). A fix that
   whitelists the announced finish would legitimately leave the test failing. Use a gated route place
   such as `mackinac-straits` or `independence-hall`.
4. **BUG-010 e2e assertion is weak:** `main` not focused would also pass if focus were dropped to
   `<body>`. Assert focus is on the stage record heading (the proposed fix) or within `nav[aria-label=Stages]`.
5. **BUG-001 coverage is narrow:** e2e checks only Gyro/"Ball Breaker"; units cover three dossiers.
   Johnny (Tusk at p10) and Diego (Scary Monsters at p10–27) are uncovered.
6. **BUG-008 unit test demonstrates a non-leak:** it unseals `ev-valentine-appears`, whose own h1 and
   summary name Funny Valentine; the asserted caption adds nothing new (supports the S4 downgrade).
7. **BUG-005 e2e** waits for `/loading the steel ball/` to have count 0, which is also true before that
   text first appears; it worked in my runs only because the 3 s route delay keeps the line visible.
8. **No test catches NEW-1** (text outrunning its chapter gate). A data test is cheap: fail when any
   gated text contains "chapter N" with N greater than its gate, or names an ability/character whose
   chapter is later (see `review-scripts/text-outruns-gate.mjs`).
9. Minor: BUG-011 has two `it.fails` for one defect (`qa-spin.test.ts:416`, `:432`); fine, but count
   18 expected fails ≠ 18 bugs.

## New defects found

Sweep: `review-scripts/leak-sweep.mjs` (progress 0/10/24/35/60, protection on, 46 routes each = 230
loads, document.title + innerText + textContent + href/alt/title/aria-label/src + SVG titles; terms
derived from characters/abilities/events/locations/stage winners). Raw log:
`review-scripts/out/leak-sweep.log` (0 load errors). Data-level check:
`review-scripts/text-outruns-gate.mjs`. Browser confirmation: `review-scripts/verify-text-leaks.mjs`
(screenshots `review-scripts/out/leak-p*.png`).

### NEW-1 (S1/P0) Gated texts narrate deaths and Stands from later chapters
The gate of a record is its *start* chapter, but several texts describe what happens up to many
chapters later. The sweep and the chapter-reference scan found, all confirmed in Chromium:

| Data (file:line) | Gate | Leaked text | Seen at |
|---|---|---|---|
| `relationships.json` `rel-diego-valentine-conflict` | ch. 64 | "their struggle ends with Diego's death in chapter 76" | p70 `/dossiers/diego-brando`, `/dossiers/funny-valentine` (12 chapters early) |
| `relationships.json:45-47` `rel-lucy-valentine` | ch. 50 | "Later he uses her, as the Corpse's host, to power Love Train." (Love Train ch. 77, host ch. 71) | p55 and p60 `/dossiers/lucy-steel`, `/dossiers/funny-valentine` |
| `events.json:136-139` `ev-ball-breaker` | ch. 83 | "In chapter 84 Gyro is killed by Valentine." | p83 `/race/moments/ball-breaker`, `/race/8th-stage` (stage panel event list) |
| `events.json:143` `ev-act4` | ch. 85 | "In chapter 89 he kills Valentine, and the Corpse separates from Lucy." | p85 `/race/moments/tusk-act4` |
| `events.json:87` `ev-gettysburg` | ch. 56 | "Tusk ACT3 first appears here, in chapter 59." | p57 `/race/moments/gettysburg-junkyard`, `/race/7th-stage` (browser-confirmed) |
| `events.json` `ev-independence-hall` | ch. 62 | "In chapter 64 Diego infiltrates Independence Hall to kill the President." | p62 `/race/moments/independence-hall` (browser-confirmed) |
| `abilities.json` `spin.stages[0]` | ch. 43 | "...in chapter 54 Gyro uses ..." | p43–53 (data scan) |
| `ev-d4c`, `ev-love-train`, `d4c.stages` | 61 / 77 | "full name follows in chapter 62" / "named in chapter 78" | 1 chapter early, minor |

Deaths of two leads and of the villain shown before the reader reaches them is the worst kind of
spoiler for this product; it is not caught by `validate.ts` or by any QA test because all gating
logic is correct — the *data* outruns its gate. Fix: gate multi-chapter records' later sentences
at their own chapter (split into `{text, chapter}` parts like stage summaries), or gate on
`endChapter`; add a validator rule that a text may not cite `chapter N` with N > its gate.
The QA team missed this class entirely (their leak check used 10 hand-picked cases).

### NEW-2 (S2) BUG-001 is wider than reported: every dossier leaks, not three
Same root cause (`CharacterPage.tsx:65`), but the sweep shows it on all five dossiers, e.g. p10
`/dossiers/johnny-joestar` cites "JoJo Wiki: Tusk" (ch. 19); p10/p24 `/dossiers/diego-brando`
cites "JoJo Wiki: Scary Monsters" (ch. 28); p10 Gyro cites "Saint's Corpse" (ch. 20) besides
"Ball Breaker". Fold into BUG-001 (scope), not a separate fix.

### NEW-3 (S4) Stage-7 photo caption names Independence Hall before its chapter
`moments.ts` `STAGE_PHOTO['stage-7']` alt/caption "Independence Hall, Philadelphia, 1900" is shown
from ch. 56 (p60 `/race/7th-stage`, visible text and `img alt`); place and event gate at ch. 62.
Same class as BUG-009 (route places/photos skip place gates). Owner decision; low impact.

### Checked and clean (no leak found)
- p0–p60: home, `/race`, all nine `/race/Nth-stage` (sealed stages show only number + "sealed until
  ch. N"), `/dossiers` list, sealed dossiers, all 24 moment pages (sealed moments show only stage
  title and chapter; prev/next links use only visible moments), all spin pages, stage winners
  (`<Sealed>` in `StagePanel.tsx:83-95`), relationship graph (nodes and edges filtered in
  `RelationshipNetwork.tsx:25-34` before Cytoscape gets them). Hrefs of sealed moments are not
  rendered (slugs such as `d4c`, `ball-breaker` would otherwise leak).
- Accepted/false positives in the log: "San Diego Beach" and "Trinity Church" (announced start and
  finish), Gyro/Johnny in the home cover alt text at p0 (premise), "Slow Dancer" (Johnny's horse,
  known from the start), "Pocoloco third" in the ch. 12 stage-1 passage, "retirements",
  "The golden rectangle" (experiment subtitle), Valentine's origin "Philadelphia" on his card.
- `/about` at every progress: BUG-003 (already reported); its source table also lists place names
  (Coney Island, Brooklyn Bridge, Independence Hall) — part of BUG-003's scope.

## Contradictions / overstatements

- **BUGS.md rejects "Trinity Church at ch. 0" as public, yet BUG-002 (S1) uses Trinity Church as its
  leak.** Either the name is public (then BUG-002's demonstration shows no leak) or it is not (then
  `/race` intro and legend leak it at ch. 0). The real S1-grade path in BUG-002 is the unverified
  modern/SVG-map variant.
- **ACCESSIBILITY.md lists "`<main tabindex=-1>` receives focus on navigation" as PASS** while BUG-010
  is the same behaviour reported as a FAIL. The PASS row should be qualified (section changes only).
- **ACCESSIBILITY.md "Every route has a unique, descriptive `<title>` — PASS":** all sealed moments
  share "Sealed moment" (deliberately). "Unique" is overstated; "neutral for sealed records" is accurate.
- **`agent-notes/race-data.md` "Verified OK: Characters in events and relationships are never dated
  before their dossier gate"** is true, but it reads as a spoiler-safety clearance for the data; the
  texts of those records narrate later chapters (NEW-1). The leakcheck (10 hand-picked cases) is
  presented as a leak audit; the 230-load sweep finds a leak class it could not see.
- **BUG-001 "At ch. 25 Valentine…, at ch. 36 Lucy…"** understates scope (all five dossiers).
- **Line numbers:** all correct within a line or two at 765e9ad, except BUG-011 (`:326-331` →
  `:328-331`). Readers of the dirty tree will see RotationScene lines shifted by +8.
- **Unit-suite "exit 0"** (QA_PROGRESS stage 2) is true only on an idle machine; under the soak load
  8 tests fail on timeouts (see test issue 1). Not a product defect, but the suite is load-sensitive.
- SECURITY/ARCHITECTURE: no PASS claim found without stated evidence; the PMREM context-loss item is
  honestly marked unverified.

## Release verdict

**NOT READY.** The product's one non-negotiable promise is that sealed content stays sealed.
- NEW-1: data texts reveal the deaths of Diego (12 chapters early), Gyro and Valentine, plus Love
  Train and Lucy's role, to readers who set their progress correctly. Every reader passing through
  ch. 50–88 meets at least one.
- BUG-001: every dossier's Sources list names later Stands/the Corpse from ch. 1.
- BUG-003: About names everything at ch. 0.

All three are small fixes (data edits plus a validator rule; one `canSee` filter; gating or a "show
all credits" toggle). With those fixed and BUG-002 closed, the remaining items (BUG-004/005/007 in
The Spin, BUG-006 deploy rewrite, a11y BUG-010/015) would make it **CONDITIONALLY READY**: none blocks
use, but BUG-004 (Iterations slider does nothing above 8) and BUG-007 (CLAUDE.md reduced-motion rule)
should ship in the same pass.

Status: COMPLETE.
