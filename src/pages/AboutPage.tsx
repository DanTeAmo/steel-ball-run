import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { nameGate, sourceGate, sources } from '../data'
import assetsJson from '../data/assets.json'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useSpoilers } from '../features/spoilers/useSpoilers'

// Files kept in assets-src/ but not deployed are not credited as in use.
const assets = assetsJson.filter((a) => !('published' in a) || a.published !== false)

const img = (p: string) => `${import.meta.env.BASE_URL}${p}`

const GROUPS: { kind: string; title: string }[] = [
  { kind: 'wiki', title: 'Story sources' },
  { kind: 'data', title: 'Geographic sources' },
  { kind: 'science', title: 'Mathematics and physics' },
]

export default function AboutPage() {
  useDocumentTitle('About')
  const { hash } = useLocation()
  const { canSee } = useSpoilers()
  // Credits are gated like everything else (a wiki article is titled with the Stand's name), but
  // attribution stays one click away.
  const [allCredits, setAllCredits] = useState(false)
  const shown = (gate: number) => allCredits || canSee(gate)
  const sealedCount =
    sources.filter((x) => !shown(sourceGate(x.id))).length +
    assets.filter((a) => !shown(nameGate(a.title))).length
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [hash])

  return (
    <div className="mx-auto max-w-[1600px] px-4 pt-10 pb-24 sm:px-8">
      <header className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="catalog text-dust">Colophon</p>
          <h1 className="mt-2 text-6xl leading-[0.9] tracking-tight sm:text-8xl">
            About the archive
          </h1>
        </div>
        <figure className="lg:col-span-5">
          <img
            src={img('assets/maps/us-railroad-systems-1890.webp')}
            width={1600}
            height={1029}
            alt="Railroad systems of the United States in 1890, from the Statistical Atlas of the Eleventh Census"
            loading="lazy"
            className="h-auto w-full border border-coal mix-blend-multiply"
          />
          <figcaption className="catalog mt-2 text-dust">
            Railroad systems of the United States, 1890. H. Gannett, Census Office, 1898. Public
            domain.
          </figcaption>
        </figure>
      </header>

      <div className="mt-16 grid gap-12 lg:grid-cols-12">
        <div className="prose-archive space-y-4 lg:col-span-7">
          <p>
            <em>The Transcontinental Archive</em> is an unofficial, non-commercial fan project about{' '}
            <em>Steel Ball Run</em>, the seventh part of <em>JoJo&rsquo;s Bizarre Adventure</em> by
            Hirohiko Araki, serialised in Weekly Shōnen Jump (2004) and Ultra Jump (2005–2011) and
            collected in 24 volumes by Shueisha. It is not affiliated with or endorsed by the author
            or the publisher.
          </p>
          <h2 className="!mt-10 text-4xl">How records are kept</h2>
          <p>
            Every story fact in the archive is tied to a source and to the chapter in which it is
            revealed. Chapters use the collected-volume numbering, 1 to 95. The text is written for
            this archive in short form; nothing is copied from the encyclopedias it cites.
          </p>
          <p>
            Where sources disagree, both figures are shown: the distance of the 3rd stage (510 or
            710 km), the distance of the final stage (13 or 15 km), one character&rsquo;s printed
            age. Places the manga names but that cannot be tied to a real site are described but not
            plotted. One city is plotted in its most likely state for reference only, because the
            manga gives no state.
          </p>
          <p>
            The route on the map is a reconstruction: great-circle lines between real places. The
            manga does not give the trail itself.
          </p>
          <h2 className="!mt-10 text-4xl">Spoiler protection</h2>
          <p>
            Set your last-read chapter and the archive hides everything revealed later: dossiers,
            abilities, results, events, relationships and route. You can unseal a single record on
            purpose. This is a courtesy for readers, not access control: the site is static, and its
            data files are public.
          </p>
          <h2 className="!mt-10 text-4xl">Artwork</h2>
          <p>
            Character images are Hirohiko Araki&rsquo;s own artwork from <em>Steel Ball Run</em>,
            reproduced here as fan material without a licence; all rights remain with their owners.
            Printed chapter titles that would spoil a file have been cropped out. The archive never
            invents likenesses. The photographs and maps are public domain or openly licensed and
            are credited below; every other graphic on the site is original.
          </p>
          <p className="catalog" id="copyright">
            <em>Steel Ball Run</em> artwork © Hirohiko Araki / LUCKY LAND COMMUNICATIONS / Shueisha.
            All rights reserved. No licence has been granted for its use here; it will be removed at
            the request of the rights holders.
          </p>
        </div>
        <aside className="space-y-4 lg:col-span-4 lg:col-start-9">
          <img
            src={img('assets/landscapes/new-york-state-street-1891.webp')}
            width={1600}
            height={1088}
            alt="State Street, Lower Manhattan, photographed by Robert L. Bracklow in 1891"
            loading="lazy"
            className="h-auto w-full grayscale-[30%] sepia-[20%]"
          />
          <p className="catalog text-dust">
            State Street, Lower Manhattan — R. L. Bracklow, 1891. Public domain.
          </p>
          <p className="text-sm">
            Go to{' '}
            <Link to="/race" className="link-archive">
              the race
            </Link>
            ,{' '}
            <Link to="/dossiers" className="link-archive">
              the dossiers
            </Link>{' '}
            or{' '}
            <Link to="/spin" className="link-archive">
              the laboratory
            </Link>
            .
          </p>
        </aside>
      </div>

      <section
        id="sources"
        className="mt-24 scroll-mt-8 border-t-2 border-coal pt-8"
        aria-labelledby="sources-title"
      >
        <h2 id="sources-title" className="text-5xl">
          Sources
        </h2>
        {sealedCount > 0 && (
          <p className="mt-4 text-sm">
            <span className="catalog text-dust">
              {sealedCount} {sealedCount === 1 ? 'credit is' : 'credits are'} sealed beyond your
              reading progress.
            </span>{' '}
            <button type="button" className="link-archive" onClick={() => setAllCredits(true)}>
              Show all credits (spoilers)
            </button>
          </p>
        )}
        <div className="mt-8 grid gap-10 md:grid-cols-3">
          {GROUPS.map((g) => (
            <div key={g.kind}>
              <h3 className="label">{g.title}</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {sources
                  .filter((s) => s.kind === g.kind && shown(sourceGate(s.id)))
                  .map((s) => (
                    <li key={s.id}>
                      <a href={s.url} target="_blank" rel="noreferrer" className="link-archive">
                        {s.title}
                      </a>
                      <span className="block text-xs text-dust">
                        {s.publisher}, accessed {s.accessed}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section
        id="assets"
        className="mt-20 scroll-mt-8 border-t-2 border-coal pt-8"
        aria-labelledby="assets-title"
      >
        <h2 id="assets-title" className="text-5xl">
          Images and map data
        </h2>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead>
              <tr className="border-b border-coal">
                <th className="label py-2 pr-4 font-normal">Item</th>
                <th className="label py-2 pr-4 font-normal">Author</th>
                <th className="label py-2 pr-4 font-normal">Date</th>
                <th className="label py-2 pr-4 font-normal">License</th>
                <th className="label py-2 font-normal">Used for</th>
              </tr>
            </thead>
            <tbody>
              {assets
                .filter((a) => shown(nameGate(a.title)))
                .map((a) => (
                  <tr key={a.id} className="border-b border-coal/15 align-top">
                    <td className="py-2 pr-4">
                      {/^https?:\/\//.test(a.source) ? (
                        <a
                          href={a.source}
                          target="_blank"
                          rel="noreferrer"
                          className="link-archive"
                        >
                          {a.title}
                        </a>
                      ) : (
                        // Not a link (e.g. "supplied by the site owner"): print the note instead.
                        <>
                          {a.title}
                          <span className="block text-xs text-dust">{a.source}</span>
                        </>
                      )}
                    </td>
                    <td className="py-2 pr-4">{a.author}</td>
                    <td className="py-2 pr-4">{a.date}</td>
                    <td className="py-2 pr-4">{a.license}</td>
                    <td className="py-2">{a.use}</td>
                  </tr>
                ))}
              <tr className="align-top">
                <td className="py-2 pr-4">
                  Big Shoulders Display, Archivo, Bodoni Moda, Dela Gothic One, IBM Plex Mono
                </td>
                <td className="py-2 pr-4">
                  Patric King, Omnibus-Type, indestructible type*, artakana, IBM
                </td>
                <td className="py-2 pr-4">—</td>
                <td className="py-2 pr-4">SIL Open Font License 1.1</td>
                <td className="py-2">Typography (self-hosted)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
