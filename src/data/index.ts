/**
 * Single entry point to the archive data. Components never import JSON directly: they use
 * these typed collections and lookups, so every cross-reference resolves in one place.
 */
import type {
  Ability,
  ArchiveEvent,
  Character,
  Experiment,
  Location,
  RaceStage,
  Relationship,
  Source,
} from '../types'
import type { LocationFeature } from './validate'
import sourcesJson from './sources.json'
import charactersJson from './characters.json'
import abilitiesJson from './abilities.json'
import stagesJson from './race-stages.json'
import eventsJson from './events.json'
import relationshipsJson from './relationships.json'
import experimentsJson from './experiments.json'
import locationsRaw from './geo/locations.geojson?raw'

export const sources = sourcesJson as Source[]
export const characters = charactersJson as Character[]
export const abilities = abilitiesJson as Ability[]
export const stages = (stagesJson as RaceStage[]).slice().sort((a, b) => a.number - b.number)
export const events = (eventsJson as ArchiveEvent[]).slice().sort((a, b) => a.chapter - b.chapter)
export const relationships = relationshipsJson as Relationship[]
export const experiments = experimentsJson as Experiment[]

export const locationsGeo = JSON.parse(locationsRaw) as {
  type: 'FeatureCollection'
  features: LocationFeature[]
}
export const locations: Location[] = locationsGeo.features.map((f) => ({
  ...f.properties,
  coordinates: f.geometry.coordinates,
}))

const index = <T extends { id: string }>(list: T[]) => new Map(list.map((x) => [x.id, x]))
const sourceById = index(sources)
const characterById = index(characters)
const abilityById = index(abilities)
const stageById = index(stages)
const locationById = index(locations)
const experimentById = index(experiments)

export const getSource = (id: string) => sourceById.get(id)
export const getCharacter = (id: string) => characterById.get(id)
export const getAbility = (id: string) => abilityById.get(id)
export const getStage = (id: string) => stageById.get(id)
export const getLocation = (id: string) => locationById.get(id)
export const getExperiment = (id: string) => experimentById.get(id)

export const getCharacterBySlug = (slug: string) => characters.find((c) => c.slug === slug)
export const getStageBySlug = (slug: string) => stages.find((s) => s.slug === slug)
export const getExperimentBySlug = (slug: string) => experiments.find((e) => e.slug === slug)

/** Resolve a list of ids, silently dropping unknown ones (data validation guarantees none). */
export function resolve<T>(ids: string[], get: (id: string) => T | undefined): T[] {
  return ids.map(get).filter((x): x is T => x !== undefined)
}

// ---- Derived links (computed, never stored twice) ----

export const eventsForStage = (stageId: string) => events.filter((e) => e.stageId === stageId)
export const eventsForCharacter = (characterId: string) =>
  events.filter((e) => e.characterIds.includes(characterId))
export const abilitiesForCharacter = (characterId: string) =>
  abilities.filter((a) => a.ownerIds.includes(characterId))
export const relationshipsFor = (characterId: string) =>
  relationships.filter((r) => r.source === characterId || r.target === characterId)

/** Characters linked to a stage: its archive winner plus anyone in its events. */
export function charactersForStage(stage: RaceStage): { character: Character; chapter: number }[] {
  const first = new Map<string, number>()
  const note = (id: string, ch: number) => first.set(id, Math.min(first.get(id) ?? Infinity, ch))
  for (const e of eventsForStage(stage.id)) e.characterIds.forEach((id) => note(id, e.chapter))
  if (stage.winnerId && stage.winnerChapter) note(stage.winnerId, stage.winnerChapter)
  return [...first]
    .map(([id, chapter]) => ({ character: characterById.get(id)!, chapter }))
    .filter((x) => x.character)
}

/** Stages a character is linked to through events or stage wins, with the earliest chapter. */
export function stagesForCharacter(characterId: string): { stage: RaceStage; chapter: number }[] {
  const first = new Map<string, number>()
  const note = (id: string, ch: number) => first.set(id, Math.min(first.get(id) ?? Infinity, ch))
  for (const e of eventsForCharacter(characterId)) note(e.stageId, e.chapter)
  for (const s of stages)
    if (s.winnerId === characterId && s.winnerChapter) note(s.id, s.winnerChapter)
  return stages.filter((s) => first.has(s.id)).map((s) => ({ stage: s, chapter: first.get(s.id)! }))
}

/** Locations a character is linked to through events. */
export function locationsForCharacter(
  characterId: string,
): { location: Location; chapter: number }[] {
  const first = new Map<string, number>()
  for (const e of eventsForCharacter(characterId)) {
    if (e.locationId)
      first.set(e.locationId, Math.min(first.get(e.locationId) ?? Infinity, e.chapter))
  }
  return [...first].map(([id, chapter]) => ({ location: locationById.get(id)!, chapter }))
}

export const RELATIONSHIP_TYPES = [
  'alliance',
  'partnership',
  'rivalry',
  'conflict',
  'family',
  'other',
] as const

/** Shared colour coding for relationship types (graph edges, legend, chips). */
export const RELATIONSHIP_STYLE: Record<
  (typeof RELATIONSHIP_TYPES)[number],
  { label: string; color: string; dash: boolean }
> = {
  alliance: { label: 'Alliance', color: '#d5f542', dash: false },
  partnership: { label: 'Partnership', color: '#cba35c', dash: false },
  rivalry: { label: 'Rivalry', color: '#d69ba8', dash: true },
  conflict: { label: 'Conflict', color: '#e8435f', dash: false },
  family: { label: 'Family', color: '#7d95ff', dash: false },
  other: { label: 'Other', color: '#a7a2b0', dash: true },
}

/**
 * The chapter from which a text may be shown, judged by the names it contains: characters,
 * abilities and their stages, and places. 0 when it names nothing gated. Used for credits,
 * whose titles (e.g. a wiki article named after a Stand) carry no chapter of their own.
 */
const gatedNames: [string, number][] = [
  ...characters.map((c): [string, number] => [c.name, c.firstChapter]),
  ...abilities.flatMap((a): [string, number][] => [
    [a.name, a.namedChapter ?? a.chapter],
    ...a.stages.map((s): [string, number] => [s.name, s.chapter]),
  ]),
  ...locations.map((l): [string, number] => [l.name, l.chapter]),
]
export function nameGate(text: string): number {
  let gate = 0
  for (const [name, chapter] of gatedNames) if (text.includes(name)) gate = Math.max(gate, chapter)
  return gate
}

/** Earliest chapter at which any story record cites a source (0 if only science records do). */
const sourceFirstCited = new Map<string, number>()
{
  const cite = (ids: string[], chapter: number) => {
    for (const id of ids)
      sourceFirstCited.set(id, Math.min(sourceFirstCited.get(id) ?? Infinity, chapter))
  }
  for (const c of characters) {
    cite(c.sourceIds, c.firstChapter)
    for (const g of [c.summary, ...c.biography, ...c.motivation, ...c.facts])
      cite(g.sourceIds, g.chapter)
    if (c.horse) cite(c.horse.sourceIds, c.horse.chapter)
  }
  for (const a of abilities) {
    cite(a.sourceIds, a.namedChapter ?? a.chapter)
    for (const g of a.description) cite(g.sourceIds, g.chapter)
  }
  for (const s of stages) {
    cite(s.sourceIds, s.startChapter)
    for (const g of s.summary) cite(g.sourceIds, g.chapter)
  }
  for (const e of events) cite(e.sourceIds, e.chapter)
  for (const r of relationships) cite(r.sourceIds, r.chapter)
  for (const l of locations) cite(l.sourceIds, l.chapter)
}
/** Chapter from which a source's credit line may be shown. */
export function sourceGate(id: string): number {
  const s = getSource(id)
  const cited = sourceFirstCited.get(id)
  return Math.max(cited === undefined || !isFinite(cited) ? 0 : cited, s ? nameGate(s.title) : 0)
}
