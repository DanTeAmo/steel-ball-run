# Security, configuration and licensing

Full working notes: `agent-notes/security-release.md`. Secret-like values are masked there; none were found.

## Tools and checks run
- `npm audit`: **0 vulnerabilities** (`logs/npm-audit.txt`). No `audit fix` run.
- Secret scan of every tracked file and of `git log --all -p` (key, token, secret, password, AKIA, ghp_, sk-, VITE_ …): **no secrets**. `.vercel/` is gitignored and was never tracked; it holds only project and org ids (masked).
- `dist/`: no source maps and no env values (the code reads only `BASE_URL` and `DEV`).
- XSS sinks: no `dangerouslySetInnerHTML`, `setHTML`, `eval` or `document.write`. One `innerHTML` with static first-party data (SR-8). URL params are lookup keys only. Probed in the browser with `/race/?map=modern&foo=<script>`: no reflection, no error.
- All `target="_blank"` links carry `rel="noreferrer"`. No mixed content. No CDN or analytics. Fonts are self-hosted.
- License scan of 42 runtime packages: permissive (MIT, ISC, BSD, Apache) plus OFL fonts and GSAP's no-charge Standard licence. No copyleft.

## Findings
| ID | Finding | Sev | Status |
|---|---|---|---|
| BUG-006 / SR-2 | Catch-all rewrite returns `200 text/html` for missing files (assets, `robots.txt`, stale chunks) | S3 | Confirmed (curl + e2e) |
| SR-1 | No `Cache-Control` for hashed assets; Vercel default `max-age=0, must-revalidate`. **Trap:** Vite's `assets/` dir is shared with unhashed `public/assets/*` (GLB, art), so a blanket `immutable` rule would freeze those. | S3 (perf) | Confirmed by config reading; not measured on Vercel |
| SR-3 | No security headers (CSP, nosniff, Referrer-Policy, frame-ancestors). Notes include a CSP that fits the code; its only external entry is `connect-src https://tiles.openfreemap.org`. Roll it out in report-only mode first. | S3 | Confirmed by config reading |
| SR-4 | `assets.json` is never validated. `img-coronado` points at a file that is not deployed but is listed on About; two entries use glob patterns. Nothing enforces the CLAUDE.md "every file recorded" rule. | S3 | Confirmed |
| BUG-016 / SR-5 | Credit link `href` is prose → 404 | S4 | Confirmed |
| SR-6 | Unused files deployed: `characters/johnny-and-gyro.webp` (unlicensed art, not referenced in code) and `illustrations/horse-in-motion-1878.webp` (stale `use` field) | S3 legal / S4 | Confirmed by reference scan |
| SR-7 | `assets.json` `source` URLs not validated (React 19 would block `javascript:`) | S4 | Gap |
| SR-8 | `RaceMap.tsx:340` marker `innerHTML` escapes only `<` | S4 | Not exploitable (static data) |
| SR-9 | No OG, Twitter or canonical tags, no `robots.txt`, no sitemap | S4 | Confirmed |
| SR-10 | `@types/cytoscape` redundant | S4 | Tech debt |
| P-1 | `?map=modern` contacts `tiles.openfreemap.org` by default (visitor IP and Referer to a third party) with no privacy note | — | Privacy note suggested |

## Licensing and legal risks (owner decisions, not code bugs)
- **L-1, high risk:** 7 official Araki images are deployed and in the public GitHub repo without a licence. This is the owner's deliberate choice under CLAUDE.md, but it exposes the repo and the deployment to takedowns.
- **L-2:** `hero-pointing.webp` (current home cover) has no identified publication, which conflicts with the "verified per file" rule. The character-art manifest also notes it may show a "DIODIO" tail, a possible hint at Diego's Stand on the spoiler-free home page (P-7). Needs an owner and canon check.
- **L-3:** the fan poster by an unknown artist (`40c70c3`, removed in `765e9ad`) remains retrievable from public history. Removing it needs a history rewrite and force-push, which is the owner's call.
- **L-4:** GLB provenance is recorded (owner's procedural model, CC BY-NC 4.0), but `assets-src/` is gitignored, so it can't be rebuilt from a clone.
- **L-6:** OSM/OpenFreeMap, Natural Earth and OFL fonts are credited.

## Not done
- No live Vercel deployment was probed, as the brief forbids deploying. Header and rewrite behaviour on Vercel is inferred from config and documented platform behaviour; `vite preview` reproduces the rewrite.
- No DAST or fuzzing beyond the URL probes above. No third-party service was contacted.
