/**
 * Data model for the archive.
 *
 * Every story fact carries `chapter`: the original Ultra Jump chapter (1–95) in which the fact
 * is first revealed. The spoiler system hides anything whose chapter is beyond the reader's
 * progress. `sourceIds` point at entries in sources.json.
 */

export type ChapterNumber = number

/** A paragraph of story text revealed at a given chapter. */
export interface GatedText {
  text: string
  chapter: ChapterNumber
  sourceIds: string[]
}

export type SourceKind = 'official' | 'manga' | 'wiki' | 'science' | 'data'

export interface Source {
  id: string
  title: string
  publisher: string
  url: string
  kind: SourceKind
  accessed: string
  note?: string
}

/** Neutral grouping that never encodes plot role (e.g. who turns out to be an enemy). */
export type CharacterGroup = 'rider' | 'non-rider'

export interface Character {
  id: string
  slug: string
  archiveNo: string
  name: string
  /** Japanese name as printed (verified against ja.wikipedia and jojowiki). */
  nameJa: string
  group: CharacterGroup
  roleLabel: string
  origin: string
  /** The dossier (incl. name and portrait) stays sealed until this chapter: first appearance under this name. */
  firstChapter: ChapterNumber
  /** Relative path under public/, or null when the portrait has not been supplied yet. */
  portrait: string | null
  horse: GatedText | null
  summary: GatedText
  biography: GatedText[]
  motivation: GatedText[]
  facts: CharacterFact[]
  /** Stage, event and location links are derived from events.json — see src/data/index.ts. */
  sourceIds: string[]
}

/** A labelled field on the dossier, e.g. age or nationality. */
export interface CharacterFact {
  label: string
  value: string
  chapter: ChapterNumber
  sourceIds: string[]
  uncertain?: string
}

export type AbilityKind = 'stand' | 'technique' | 'other'

export interface AbilityStage {
  name: string
  chapter: ChapterNumber
  text: string
}

export interface Ability {
  id: string
  slug: string
  name: string
  kind: AbilityKind
  ownerIds: string[]
  chapter: ChapterNumber
  description: GatedText[]
  stages: AbilityStage[]
  /** Chapter in which the name is given, if later than `chapter`. */
  namedChapter?: ChapterNumber
  relatedExperimentIds: string[]
  sourceIds: string[]
}

export interface RaceStage {
  id: string
  slug: string
  number: number
  title: string
  from: string
  to: string
  distance: string | null
  /** Set when sources disagree on a figure for this stage. */
  conflict?: string
  startChapter: ChapterNumber
  endChapter: ChapterNumber
  /** Character id when the winner is in the archive, otherwise null with winnerName. */
  winnerId: string | null
  winnerName: string | null
  winnerChapter: ChapterNumber | null
  /** Ordered real-world points used to draw this stage on the map (approximate reconstruction). */
  routeLocationIds: string[]
  /**
   * Unnamed shaping points ([lng, lat]) inserted after a route location so the line follows the
   * real course (e.g. round Lake Michigan) instead of a straight chord. Not places, not claims.
   */
  routeVia?: { after: string; points: [number, number][] }[]
  summary: GatedText[]
  sourceIds: string[]
}

export type LocationPrecision = 'exact' | 'approximate'

export interface Location {
  id: string
  slug: string
  name: string
  modernName: string
  /** [longitude, latitude] of the real-world place. */
  coordinates: [number, number]
  precision: LocationPrecision
  chapter: ChapterNumber
  note: string
  sourceIds: string[]
}

export interface ArchiveEvent {
  id: string
  slug: string
  title: string
  chapter: ChapterNumber
  stageId: string
  /** Last chapter of a multi-chapter event. */
  endChapter?: ChapterNumber
  locationId: string | null
  /**
   * For events the sources place on the race course during their stage but at no named spot:
   * an illustrative position (0–1) along the stage's reconstructed route. Never set together
   * with locationId. Events with neither are listed off the map.
   */
  routePlacement?: number
  characterIds: string[]
  summary: string
  sourceIds: string[]
}

export type RelationshipType =
  'alliance' | 'partnership' | 'rivalry' | 'conflict' | 'family' | 'other'

export interface Relationship {
  id: string
  source: string
  target: string
  type: RelationshipType
  label: string
  description: string
  chapter: ChapterNumber
  sourceIds: string[]
}

export interface Experiment {
  id: string
  slug: string
  number: string
  title: string
  subtitle: string
  summary: string
  canonNote: GatedText | null
  relatedAbilityIds: string[]
  relatedCharacterIds: string[]
  sourceIds: string[]
}
