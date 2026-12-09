# Sources

Every story record in `src/data/` cites one or more ids from [`src/data/sources.json`](src/data/sources.json).
The full research log, with a confidence tag per fact and the list of unresolved conflicts,
is in [`docs/canon-research.md`](docs/canon-research.md). All sources were accessed on 2026-12-08.

## Chapter numbering

Chapters use the collected-volume numbering, 1–95 (24 volumes), the same numbering JoJo's Bizarre
Encyclopedia uses. The serial numbering differs: Ultra Jump restarted at "Chapter 1" with what is now
Chapter 25.

## Story sources

| Id | Source | Used for |
|---|---|---|
| `jw-race` | [JoJo's Bizarre Encyclopedia: Steel Ball Run (Race)](https://jojowiki.com/Steel_Ball_Run_(Race)) | Stages, distances, winners, standings |
| `jw-sbr` | [JoJo's Bizarre Encyclopedia: Steel Ball Run](https://jojowiki.com/Steel_Ball_Run) | Publication, chapter numbering |
| `jw-johnny`, `jw-gyro`, `jw-diego`, `jw-valentine`, `jw-lucy` | JoJo's Bizarre Encyclopedia character pages | Dossiers |
| `jw-tusk`, `jw-scary-monsters`, `jw-d4c`, `jw-ttr`, `jw-spin`, `jw-ball-breaker`, `jw-corpse` | JoJo's Bizarre Encyclopedia ability and item pages | Abilities, events |
| `ja-wiki-sbr` | [Japanese Wikipedia: スティール・ボール・ラン](https://ja.wikipedia.org/wiki/%E3%82%B9%E3%83%86%E3%82%A3%E3%83%BC%E3%83%AB%E3%83%BB%E3%83%9C%E3%83%BC%E3%83%AB%E3%83%BB%E3%83%A9%E3%83%B3) | Independent second source for race figures |
| `en-wiki-sbr` | [English Wikipedia: Steel Ball Run](https://en.wikipedia.org/wiki/Steel_Ball_Run) | Publication, key plot facts |

The Fandom JoJo wiki could not be reached during research (HTTP 402), so it is not cited.

## Geographic sources

Coordinates are those of the real places, taken from English Wikipedia (`wp-*` ids in
`sources.json`). The base map uses [Natural Earth](https://www.naturalearthdata.com/) (public domain).

## Recorded conflicts and limits

- **3rd stage distance:** 510 km (JoJo's Bizarre Encyclopedia) against 710 km (Japanese Wikipedia). Both are shown.
- **9th stage distance:** 13 km against 15 km, same two sources. Both are shown.
- **Valentine's age:** 43; chapter 64 originally printed 48. Flagged on the dossier.
- **Johnny's first appearance:** chapter 2 (his entry) or chapter 3 (Gyro's entry dates their meeting to it). Flagged on the dossier.
- **Kansas City:** the manga gives no state; Kansas City, Missouri is plotted for reference and marked approximate.
- **Santa Maria Novella Church, the Green Tomb, Sugar Mountain:** cannot be tied to real sites, so they are not plotted.
- **Benjamin Franklin Parkway:** named as the 7th-stage goal although the real parkway was built after 1890. Kept as the manga names it.
- **Single-source facts:** most chapter numbers for ability debuts and Corpse events rest on JoJo's Bizarre Encyclopedia alone. They should be checked against the printed volumes before the archive is treated as authoritative.
- **Spoiler gates:** where the sources give no reveal chapter for a detail (for example Lucy's maiden name), the gate is the dossier's opening chapter. This is a reading-experience setting, not a canon claim.

## Where moments sit on the 1890 map

Each event in `events.json` is a "moment". Its star is placed only from verified data:

- **At a place** when the event has a `locationId` (a real place with real coordinates).
- **On its stage** when the sources put it on the race course during that stage but name no spot (the
  Arizona desert, the Rocky Mountains, near Kansas City). `routePlacement` gives an illustrative position
  along the reconstructed route, and the card says so.
- **Off the map** otherwise, for example the President's first appearance or Lucy inside his compound. These
  stars sit in a separate rail under the map, never on the route.

## Mathematics and physics

| Id | Source |
|---|---|
| `sci-golden-ratio` | [Wolfram MathWorld: Golden Ratio](https://mathworld.wolfram.com/GoldenRatio.html) |
| `sci-golden-spiral` | [Wolfram MathWorld: Golden Spiral](https://mathworld.wolfram.com/GoldenSpiral.html) |
| `sci-log-spiral` | [Wolfram MathWorld: Logarithmic Spiral](https://mathworld.wolfram.com/LogarithmicSpiral.html) |
| `sci-arch-spiral` | [Wolfram MathWorld: Archimedes' Spiral](https://mathworld.wolfram.com/ArchimedesSpiral.html) |
| `sci-fibonacci` | [Wolfram MathWorld: Fibonacci Number](https://mathworld.wolfram.com/FibonacciNumber.html) |
| `sci-angular-velocity` | [Wikipedia: Angular velocity](https://en.wikipedia.org/wiki/Angular_velocity) |

The experiments' mathematics is covered by unit tests: the golden spiral passing through every square
corner, the pole's analytic position, convergence of Fibonacci ratios, and the spiral growth laws.
