import { Link } from 'react-router'
import { NAV_ITEMS } from '../navigation/navItems'
import { Marquee, SpinMark, Star } from '../graphics/Graphics'

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden bg-lime text-ink">
      <Marquee className="border-y-[3px] border-ink bg-ink py-2 text-lime">
        {['From San Diego', 'To New York', '6,000 km', 'Nine stages', 'September 25, 1890'].map(
          (t) => (
            <span key={t} className="poster mx-6 flex items-center gap-6 text-3xl">
              {t} <Star size={16} />
            </span>
          ),
        )}
      </Marquee>

      <div className="relative mx-auto grid max-w-[1800px] gap-12 px-4 pt-14 pb-10 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <p className="poster text-[clamp(4rem,12vw,11rem)] leading-[0.78]">
            Steel
            <br />
            <span className="outline-text">Ball</span> Run
          </p>
          <p className="editorial mt-4 text-2xl">The Transcontinental Archive</p>
        </div>

        <div className="space-y-8 lg:col-span-6 lg:pt-4">
          <p className="max-w-[52ch] text-[0.95rem] leading-relaxed">
            An unofficial, non-commercial fan project. <em>Steel Ball Run</em> is the seventh part
            of <em>JoJo&rsquo;s Bizarre Adventure</em>, written and illustrated by Hirohiko Araki
            and published by Shueisha. All characters, story elements and artwork belong to their
            rights holders. This archive is not affiliated with or endorsed by them.
          </p>
          <p className="catalog max-w-[52ch]">
            <em>Steel Ball Run</em> © Hirohiko Araki / LUCKY LAND COMMUNICATIONS / Shueisha.
          </p>
          <div className="grid gap-8 sm:grid-cols-2">
            <nav aria-label="Footer">
              <p className="label !text-ink/60">Sections</p>
              <ul className="mt-2 space-y-1">
                <li>
                  <Link to="/" className="poster text-2xl hover:text-crimson">
                    The Archive
                  </Link>
                </li>
                {NAV_ITEMS.map((i) => (
                  <li key={i.to}>
                    <Link to={i.to} className="poster text-2xl hover:text-crimson">
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <div>
              <p className="label !text-ink/60">Sources &amp; credits</p>
              <ul className="mt-2 space-y-2 text-sm">
                <li>
                  <Link to="/about#sources" className="link-archive">
                    Canon sources for every record
                  </Link>
                </li>
                <li>
                  <Link to="/about#assets" className="link-archive">
                    Image, map and font attribution
                  </Link>
                </li>
                <li>
                  Map data: Natural Earth (public domain), OpenFreeMap, © OpenStreetMap contributors
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 border-t-[3px] border-ink px-4 py-3 sm:px-8">
        <p className="catalog">Archive build 0.2 — fan work, no claim to the original property</p>
        <SpinMark size={22} className="text-ink [--mark-ink:#d5f542]" />
      </div>
    </footer>
  )
}
