import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { characters, experiments, locations, stages } from '../data'
import { useSpoilers } from '../features/spoilers/useSpoilers'
import { ArchiveMapSvg } from '../features/race/ArchiveMapSvg'
import type { MapPalette } from '../features/race/mapPalette'
import { Portrait } from '../features/dossiers/Portrait'
import { themeFor } from '../features/dossiers/themes'
import { Marquee, SpeedLines, SpinMark, Star } from '../components/graphics/Graphics'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { usePrefersReducedMotion } from '../hooks/motion'
import { PHI } from '../utils/golden'

const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
/**
 * Cover artwork: official Araki illustration, cut out of its white ground so the figures stand on the
 * cover itself (see ASSETS.md). Falls back to type-only if absent.
 */
const HERO_ART = 'assets/characters/hero-pointing.webp'
const HERO_ALT =
  'Gyro Zeppeli pointing at the viewer, Johnny Joestar and other riders around a ring of flame, illustration by Hirohiko Araki'
const HERO_RATIO = 714 / 941

const COBALT_MAP: MapPalette = {
  line: '#f2ece0',
  state: '#f2ece0',
  lake: '#2a44b8',
  route: '#d5f542',
  highlight: '#d5f542',
  point: '#f2ece0',
  pointFill: '#3455db',
  ends: '#c92c48',
}

export default function HomePage() {
  useDocumentTitle()
  const { canSee } = useSpoilers()
  const reduced = usePrefersReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const [heroArt, setHeroArt] = useState(true)

  const visibleStages = useMemo(
    () => stages.filter((s) => canSee(s.startChapter, `stage:${s.id}`)),
    [canSee],
  )
  const visibleLocationIds = useMemo(
    () =>
      new Set(
        locations
          .filter(
            (l) =>
              canSee(l.chapter) || visibleStages.some((s) => s.routeLocationIds.includes(l.id)),
          )
          .map((l) => l.id),
      ),
    [canSee, visibleStages],
  )

  // Entrance: title lines rise, art wipes in. Scroll: hero layers drift at different depths,
  // scenes wipe in diagonally. All of it is skipped under reduced motion.
  useEffect(() => {
    if (reduced || !root.current) return
    let ctx: { revert: () => void } | undefined
    let cancelled = false
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled || !root.current) return
        gsap.registerPlugin(ScrollTrigger)
        ctx = gsap.context(() => {
          const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
          tl.from('[data-hero-line]', { yPercent: 110, duration: 1.1, stagger: 0.08 })
            .from(
              '[data-hero-art]',
              { clipPath: 'polygon(100% 0,100% 0,100% 100%,100% 100%)', duration: 1.2 },
              0.15,
            )
            .from('[data-hero-fade]', { opacity: 0, y: 14, duration: 0.7, stagger: 0.06 }, 0.5)

          gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((el) => {
            gsap.to(el, {
              yPercent: Number(el.dataset.depth) * 30,
              ease: 'none',
              scrollTrigger: {
                trigger: '[data-hero]',
                start: 'top top',
                end: 'bottom top',
                scrub: true,
              },
            })
          })
          gsap.utils.toArray<HTMLElement>('[data-scene]').forEach((el) => {
            gsap.from(el.querySelectorAll('[data-reveal]'), {
              y: 60,
              opacity: 0,
              duration: 0.9,
              stagger: 0.08,
              ease: 'expo.out',
              scrollTrigger: { trigger: el, start: 'top 75%' },
            })
          })
        }, root)
      },
    )
    return () => {
      cancelled = true
      ctx?.revert()
    }
  }, [reduced])

  return (
    <div ref={root} className="overflow-x-clip">
      {/* ── COVER ─────────────────────────────────────────────── */}
      <section
        data-hero
        aria-labelledby="hero-title"
        className="relative isolate min-h-[calc(100svh-4rem)] overflow-hidden bg-lime text-ink"
      >
        <div data-depth="0.4" className="absolute inset-0 -z-10">
          <SpeedLines
            className="h-full w-full text-ink/[0.13]"
            cx={68}
            cy={46}
            count={120}
            inner={14}
          />
        </div>
        {/* Route motif crossing the cover */}
        <svg
          data-depth="0.2"
          className="absolute inset-0 -z-10 h-full w-full"
          viewBox="0 0 100 60"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M-2 52 C 18 44, 22 30, 40 32 S 70 20, 102 8"
            fill="none"
            stroke="#c92c48"
            strokeWidth="0.35"
            strokeDasharray="1.2 0.8"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* Vertical Japanese title (the series' official Japanese title) */}
        <p
          lang="ja"
          data-hero-fade
          className="jp vertical absolute top-6 right-3 z-20 text-[clamp(1.1rem,2.2vw,2.1rem)] text-ink lg:right-[1.2%]"
        >
          スティール・ボール・ラン
        </p>

        <div className="relative z-10 mx-auto flex min-h-[calc(100svh-4rem)] max-w-[1800px] flex-col px-4 pt-6 pb-8 sm:px-8">
          <div className="flex items-start justify-between gap-6" data-hero-fade>
            {/* Right padding keeps the line clear of the vertical Japanese title on phones. */}
            <p className="catalog max-w-[22rem] pr-10 leading-relaxed sm:pr-14 lg:pr-0">
              JoJo&rsquo;s Bizarre Adventure, Part 7 — an unofficial archive
              <br />
              San Diego Beach, 25 September 1890, 10:00 a.m.
            </p>
          </div>

          <div className="relative mt-4">
            <h1
              id="hero-title"
              data-depth="-0.25"
              className="poster text-[clamp(6rem,34vw,24rem)] leading-[0.76] lg:text-[clamp(5.5rem,21vw,24rem)]"
              aria-label="Steel Ball Run"
            >
              <span className="block overflow-hidden" aria-hidden="true">
                <span data-hero-line className="block">
                  Steel
                </span>
              </span>
              <span className="block overflow-hidden pl-[6vw]" aria-hidden="true">
                <span
                  data-hero-line
                  className="outline-text relative z-20 block [-webkit-text-stroke-width:3px]"
                >
                  Ball
                </span>
              </span>
              <span className="relative z-20 block overflow-hidden" aria-hidden="true">
                <span data-hero-line className="block text-crimson [text-shadow:6px_6px_0_#121116]">
                  Run
                </span>
              </span>
            </h1>

            {/* Desktop: the figures stand beside the title block, spilling a little past it. */}
            {heroArt && (
              <div
                data-hero-art
                data-depth="-0.15"
                className="absolute top-[-6%] right-6 bottom-[-8%] max-lg:hidden"
                style={{
                  aspectRatio: HERO_RATIO,
                  clipPath: 'polygon(-6% -6%, 106% -6%, 106% 106%, -6% 106%)',
                }}
              >
                <HeroCutout onError={() => setHeroArt(false)} />
              </div>
            )}
          </div>

          {/* Phone: the artwork sits between title and cover lines instead of under them. */}
          {heroArt && (
            <div
              className="relative order-last mt-12 w-[calc(100%-12px)] self-end sm:mx-auto sm:w-[70%] sm:self-auto lg:hidden"
              style={{ aspectRatio: HERO_RATIO }}
            >
              <HeroCutout />
            </div>
          )}
          {/* Phones: cover lines and the main link come right after the title, the artwork after
              them, so the way in is on the first screen. */}
          <div className="grid gap-6 pt-8 lg:mt-auto lg:w-[44%]" data-hero-fade>
            <p className="editorial text-[clamp(1.6rem,2.6vw,2.6rem)] leading-[1.05]">
              The Transcontinental Archive
            </p>
            <ul className="poster grid gap-1 text-[clamp(1.2rem,1.7vw,1.6rem)] leading-tight">
              <li className="flex items-center gap-3">
                <Star size={14} className="text-crimson" /> Nine stages, about 6,000 km
              </li>
              <li className="flex items-center gap-3">
                <Star size={14} className="text-crimson" /> Five dossiers, one network
              </li>
              <li className="flex items-center gap-3">
                <Star size={14} className="text-crimson" /> Three experiments in rotation
              </li>
            </ul>
            <div className="flex flex-wrap items-center gap-4">
              <Link to="/race" className="btn btn-primary !px-7 !py-3 !text-xl">
                Explore the Archive
              </Link>
              <a href="#scenes" className="link-archive poster inline-block py-2.5 text-lg">
                Or scroll
              </a>
            </div>
          </div>
        </div>
      </section>

      <Marquee className="border-y-[3px] border-ink bg-ink py-3 text-ivory">
        {['The Race', 'The Dossiers', 'The Spin'].map((t, i) => (
          <span key={t} className="poster mx-8 flex items-center gap-8 text-4xl">
            <span className={i === 0 ? 'text-lime' : i === 1 ? 'text-pink' : 'text-purple'}>
              0{i + 1}
            </span>
            {t}
            <SpinMark size={26} className="text-ivory" />
          </span>
        ))}
      </Marquee>

      {/* ── SCENE 01 · THE RACE ───────────────────────────────── */}
      <section
        id="scenes"
        data-scene
        aria-labelledby="scene-race"
        className="on-coal relative overflow-hidden bg-cobalt text-ivory"
      >
        <p
          aria-hidden="true"
          className="poster outline-text pointer-events-none absolute -top-[4vw] -left-[2vw] text-[42vw] leading-none opacity-30 [--stroke:#f2ece0] [-webkit-text-stroke-width:2px]"
        >
          01
        </p>
        <div className="relative mx-auto grid max-w-[1800px] gap-10 px-4 py-20 sm:px-8 lg:grid-cols-12 lg:py-28">
          <div className="lg:col-span-5">
            <p className="label !text-lime" data-reveal>
              Scene 01 — Manga cartography
            </p>
            <h2 id="scene-race" className="poster mt-3 text-[clamp(4.5rem,10vw,10rem)]" data-reveal>
              The
              <br />
              Race
            </h2>
            <p className="editorial mt-6 max-w-[30ch] text-2xl leading-snug" data-reveal>
              Nine stages from the Pacific to Manhattan, mapped place by place.
            </p>
            <dl
              className="mt-10 grid grid-cols-3 gap-4 border-t-[3px] border-ivory pt-5"
              data-reveal
            >
              {[
                ['Stages', '9'],
                ['Kilometres', '6,000'],
                ['Places', String(locations.length)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="label !text-ivory">{k}</dt>
                  <dd className="poster text-[clamp(2.4rem,4vw,4rem)] text-lime">{v}</dd>
                </div>
              ))}
            </dl>
            <Link to="/race" className="btn btn-primary mt-10" data-reveal>
              Open the race map
            </Link>
          </div>
          <div className="relative lg:col-span-7" data-reveal>
            <div className="-rotate-2 border-[3px] border-ivory bg-cobalt p-2 shadow-[12px_12px_0_#121116]">
              <ArchiveMapSvg
                className="w-full"
                palette={COBALT_MAP}
                visibleStages={visibleStages}
                visibleLocationIds={visibleLocationIds}
                animate
                showCourseAhead
                title="Map of the United States with the race route from San Diego toward New York"
              />
            </div>
            <p className="catalog mt-4 text-right text-ivory/80">
              {visibleStages.length === stages.length
                ? 'Full route — approximate reconstruction'
                : visibleStages.length === 0
                  ? 'Route sealed at your reading progress'
                  : `Route through stage ${visibleStages.length} — the rest sealed`}
            </p>
          </div>
        </div>
      </section>

      {/* ── SCENE 02 · THE DOSSIERS ───────────────────────────── */}
      <section
        data-scene
        aria-labelledby="scene-dossiers"
        className="relative overflow-hidden bg-ivory py-20 lg:py-28"
      >
        <div className="mx-auto max-w-[1800px] px-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="scene-dossiers" className="poster text-[clamp(4.5rem,11vw,11rem)]" data-reveal>
              The <span className="editorial normal-case text-crimson">Dossiers</span>
            </h2>
            <p className="max-w-[34ch] text-lg" data-reveal>
              Five people at the centre of the race. Each file is its own chapter, with its own
              colours.
            </p>
          </div>

          <ul
            className="mt-12 flex h-[clamp(26rem,62vh,40rem)] gap-2 max-md:h-auto max-md:flex-col"
            data-reveal
          >
            {characters.map((c, i) => {
              const open = canSee(c.firstChapter, `dossier:${c.id}`)
              const t = themeFor(c.id)
              return (
                <li
                  key={c.id}
                  className="group relative min-w-0 flex-1 transition-[flex-grow] duration-500 ease-out hover:flex-[2.6] max-md:h-48 max-md:flex-none"
                  style={{
                    clipPath: 'polygon(9% 0, 100% 0, 91% 100%, 0 100%)',
                    marginLeft: i ? '-2.2%' : 0,
                  }}
                >
                  {open ? (
                    <Link
                      to={`/dossiers/${c.slug}`}
                      className="absolute inset-0 block overflow-hidden"
                      style={{ background: t.bg, color: t.fg }}
                    >
                      <Portrait
                        character={c}
                        className="absolute inset-0 h-full transition-transform duration-700 group-hover:scale-105"
                        style={{ background: t.plate }}
                        eager
                        sizes="(min-width: 768px) 20vw, 50vw"
                      />
                      <span className="poster vertical absolute top-4 left-[12%] z-10 text-[clamp(2rem,3.4vw,3.6rem)] [text-shadow:3px_3px_0_rgba(0,0,0,.35)] max-md:[writing-mode:horizontal-tb] max-md:top-auto max-md:bottom-3">
                        {c.name}
                      </span>
                      <span className="catalog absolute right-[12%] bottom-4 z-10 bg-ink px-2 py-0.5 text-ivory">
                        {c.archiveNo}
                      </span>
                    </Link>
                  ) : (
                    <div className="sealed absolute inset-0 flex flex-col items-center justify-center !border-0 text-center">
                      <span className="poster text-5xl text-crimson">Sealed</span>
                      <span className="catalog mt-2">
                        {c.archiveNo} — until ch. {c.firstChapter}
                      </span>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <Link to="/dossiers" className="btn btn-primary mt-12" data-reveal>
            Open the dossiers
          </Link>
        </div>
      </section>

      {/* ── SCENE 03 · THE SPIN ───────────────────────────────── */}
      <section
        data-scene
        aria-labelledby="scene-spin"
        className="on-coal relative overflow-hidden bg-ink text-ivory"
      >
        <GoldenRings className="spin-slow absolute top-1/2 -right-[20vw] h-[120vw] w-[120vw] -translate-y-1/2 text-purple lg:-right-[10vw] lg:h-[70vw] lg:w-[70vw]" />
        <div className="relative mx-auto grid max-w-[1800px] gap-10 px-4 py-20 sm:px-8 lg:grid-cols-12 lg:py-32">
          <div className="lg:col-span-6">
            <p className="label !text-lime" data-reveal>
              Scene 03 — Laboratory
            </p>
            <h2 id="scene-spin" className="poster mt-3 text-[clamp(4.5rem,11vw,11rem)]" data-reveal>
              The <span className="text-lime">Spin</span>
            </h2>
            <p className="editorial mt-6 max-w-[34ch] text-2xl leading-snug" data-reveal>
              Golden rectangles, a spinning sphere and three families of spirals — real mathematics,
              kept apart from the fiction.
            </p>
            <Link to="/spin" className="btn btn-primary mt-10" data-reveal>
              Enter the laboratory
            </Link>
          </div>
          <div className="lg:col-span-6 lg:pt-10">
            <p
              className="poster text-[clamp(6rem,14vw,14rem)] text-lime normal-case"
              data-reveal
              aria-label={`phi equals ${PHI.toFixed(5)}`}
            >
              φ
            </p>
            <p className="font-mono text-xl text-ivory/80" data-reveal>
              = {PHI.toFixed(12)}…
            </p>
            <ol className="mt-10 border-t-[3px] border-ivory" data-reveal>
              {experiments.map((x) => (
                <li key={x.id} className="border-b border-ivory/25">
                  <Link to={`/spin/${x.slug}`} className="group flex items-baseline gap-6 py-4">
                    <span className="font-mono text-sm text-lime">No.{x.number}</span>
                    <span className="poster text-4xl transition-transform group-hover:translate-x-3 group-hover:text-lime">
                      {x.title}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  )
}

/** Nested golden-ratio circles: radii shrink by φ. Original procedural ornament. */
function GoldenRings({ className }: { className?: string }) {
  const rings = Array.from({ length: 9 }, (_, i) => 48 / PHI ** (i * 0.5))
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {rings.map((r, i) => (
        <circle
          key={i}
          cx={50 + (i % 2 ? 1 : -1) * (48 - r) * 0.5}
          cy={50}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={i % 3 === 0 ? 0.6 : 0.25}
        />
      ))}
    </svg>
  )
}

/** The cover figures, with a hard ink shadow traced around their outline. */
function HeroCutout({ onError }: { onError?: () => void }) {
  return (
    <img
      src={asset(HERO_ART)}
      alt={HERO_ALT}
      className="absolute inset-0 h-full w-full object-contain [filter:drop-shadow(-10px_10px_0_#121116)]"
      onError={onError}
    />
  )
}
