import { events, getCharacter, getLocation, getStage } from '../../data'
import type { ArchiveEvent, Character, Location, RaceStage } from '../../types'
import { stageLine } from './route'

/**
 * A "moment" is an event shown as a star on the 1890 map, or in the off-map rail.
 * Placement comes only from verified data:
 *  - `place`: the event has a real location
 *  - `stage`: the sources put it on the race course during its stage, at no named spot;
 *             the star sits at an illustrative point along the reconstructed route
 *  - `unmapped`: no place is known, so it is not drawn on the map at all
 */
export type MomentPlacement = 'place' | 'stage' | 'unmapped'

export interface MomentArt {
  src: string
  alt: string
  credit: string
  /** Portrait art must stay hidden while the character's dossier is sealed. */
  characterId?: string
}

export interface Moment {
  id: string
  slug: string
  event: ArchiveEvent
  stage: RaceStage
  location: Location | null
  placement: MomentPlacement
  coordinates: [number, number] | null
  art: MomentArt
}

const PHOTO = (file: string, alt: string, credit: string): MomentArt => ({
  src: `assets/landscapes/${file}`,
  alt,
  credit,
})
const ART = (characterId: string): MomentArt => {
  const c = getCharacter(characterId) as Character
  return {
    src: c.portrait ?? '',
    alt: `${c.name}, artwork by Hirohiko Araki`,
    credit: '© Hirohiko Araki / Shueisha',
    characterId,
  }
}

/**
 * Which picture fronts each moment: a period photograph of the real place when there is one,
 * otherwise the artwork of the person at the centre of the event. A design choice, not a claim.
 */
const ART_FOR: Record<string, () => MomentArt> = {
  'ev-race-start': () =>
    PHOTO(
      'san-diego-view-of-town-c1898.webp',
      'San Diego, around 1898',
      'Detroit Photographic Co., public domain',
    ),
  'ev-disqualified-victory': () => ART('gyro-zeppeli'),
  'ev-nails': () => ART('johnny-joestar'),
  'ev-left-arm': () =>
    PHOTO(
      'arizona-canyon-de-chelly-1873.webp',
      'Canyon de Chelly, Arizona, 1873',
      'T. H. O’Sullivan, public domain',
    ),
  'ev-valentine-appears': () => ART('funny-valentine'),
  'ev-dinosaurs': () =>
    PHOTO(
      'rocky-mountains-tetons-1878.webp',
      'The Tetons, Rocky Mountains, 1878',
      'W. H. Jackson, public domain',
    ),
  'ev-green-tomb': () =>
    PHOTO(
      'great-plains-kansas-1867.webp',
      'The plains of Kansas, 1867',
      'Alexander Gardner, public domain',
    ),
  'ev-diego-deal': () => ART('diego-brando'),
  'ev-right-eye': () => ART('lucy-steel'),
  'ev-golden-rectangle': () => ART('gyro-zeppeli'),
  'ev-scarlet': () => ART('lucy-steel'),
  'ev-ice-crossing': () =>
    PHOTO(
      'straits-of-mackinac-ferry-sainte-marie-1900.webp',
      'The Straits of Mackinac, 1900',
      'Detroit Publishing Co., public domain',
    ),
  'ev-gettysburg': () =>
    PHOTO(
      'gettysburg-from-the-west-1863.webp',
      'Gettysburg from the west, 1863',
      'attributed to T. H. O’Sullivan, public domain',
    ),
  'ev-d4c': () => ART('funny-valentine'),
  'ev-independence-hall': () =>
    PHOTO(
      'philadelphia-independence-hall-1900.webp',
      'Independence Hall, Philadelphia, 1900',
      'Detroit Photographic Co., public domain',
    ),
  'ev-ticket-to-ride': () => ART('lucy-steel'),
  'ev-infinite-rotation': () => ART('gyro-zeppeli'),
  'ev-diego-falls': () => ART('diego-brando'),
  'ev-love-train': () => ART('funny-valentine'),
  'ev-ball-breaker': () => ART('gyro-zeppeli'),
  'ev-act4': () => ART('johnny-joestar'),
  'ev-final-stage': () =>
    PHOTO(
      'brooklyn-bridge-uss-maine-1895.webp',
      'The USS Maine under the Brooklyn Bridge, 1895–98',
      'Detroit Publishing Co., public domain',
    ),
  'ev-race-result': () =>
    PHOTO(
      'trinity-church-wall-street-1910.webp',
      'Trinity Church, Manhattan, 1910',
      'Bain News Service, public domain',
    ),
  'ev-trinity-vault': () => ART('lucy-steel'),
}

/** Point at fraction t (0–1) of a polyline, by cumulative length in degrees (fine at this scale). */
export function pointAlong(line: [number, number][], t: number): [number, number] {
  const seg: number[] = []
  let total = 0
  for (let i = 1; i < line.length; i++) {
    const d = Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])
    seg.push(d)
    total += d
  }
  let target = Math.min(1, Math.max(0, t)) * total
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i]! || i === seg.length - 1) {
      const f = seg[i]! === 0 ? 0 : target / seg[i]!
      const a = line[i]!
      const b = line[i + 1]!
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    }
    target -= seg[i]!
  }
  return line[line.length - 1]!
}

function build(e: ArchiveEvent): Moment {
  const stage = getStage(e.stageId)!
  const location = e.locationId ? (getLocation(e.locationId) ?? null) : null
  let placement: MomentPlacement = 'unmapped'
  let coordinates: [number, number] | null = null
  if (location) {
    placement = 'place'
    coordinates = location.coordinates
  } else if (e.routePlacement !== undefined) {
    const line = stageLine(stage)
    if (line) {
      placement = 'stage'
      coordinates = pointAlong(line, e.routePlacement)
    }
  }
  const art = (ART_FOR[e.id] ?? (() => ART(e.characterIds[0] ?? 'johnny-joestar')))()
  return { id: e.id, slug: e.slug, event: e, stage, location, placement, coordinates, art }
}

export const moments: Moment[] = events.map(build)
export const getMomentBySlug = (slug: string) => moments.find((m) => m.slug === slug)

export function placementNote(m: Moment): string {
  switch (m.placement) {
    case 'place':
      return m.location!.precision === 'exact'
        ? `${m.location!.name}: a confirmed real-world place.`
        : `${m.location!.name}: approximate position for a wider area.`
    case 'stage':
      return `Somewhere along the ${m.stage.title.toLowerCase()} course. The sources name no exact spot, so the star’s position is illustrative.`
    case 'unmapped':
      return 'The sources give no place for this moment, so it is not drawn on the map.'
  }
}

/** A period photograph for each stage, shown on the stage record. Design choice, not a claim. */
export const STAGE_PHOTO: Record<string, MomentArt> = {
  'stage-1': PHOTO(
    'san-diego-view-of-town-c1898.webp',
    'San Diego, around 1898',
    'Detroit Photographic Co., public domain',
  ),
  'stage-2': PHOTO(
    'arizona-petrified-forest-eagle-head-c1900.webp',
    'Petrified Forest, Arizona, around 1900',
    'C. C. Pierce, public domain',
  ),
  'stage-3': PHOTO(
    'royal-gorge-canon-city-c1900.webp',
    'The Royal Gorge near Cañon City, around 1900',
    'W. H. Jackson / Detroit Publishing Co., public domain',
  ),
  'stage-4': PHOTO(
    'kansas-city-city-market-1906.webp',
    'Kansas City, 1906',
    'Detroit Publishing Co., public domain',
  ),
  'stage-5': PHOTO(
    'chicago-wabash-avenue-1907.webp',
    'Chicago, 1907',
    'Detroit Publishing Co., public domain',
  ),
  'stage-6': PHOTO(
    'straits-of-mackinac-ferry-sainte-marie-1900.webp',
    'The Straits of Mackinac, 1900',
    'Detroit Publishing Co., public domain',
  ),
  'stage-7': PHOTO(
    'philadelphia-independence-hall-1900.webp',
    'Independence Hall, Philadelphia, 1900',
    'Detroit Photographic Co., public domain',
  ),
  'stage-9': PHOTO(
    'coney-island-beach-1902.webp',
    'Coney Island, 1902',
    'Detroit Photographic Co., public domain',
  ),
}
