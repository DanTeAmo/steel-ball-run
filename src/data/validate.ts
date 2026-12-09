/**
 * Structural and referential checks for the archive data. Pure function: used by the unit
 * tests and by `npm run validate-data` (which runs before every production build).
 */
import type {
  Ability,
  ArchiveEvent,
  Character,
  Experiment,
  GatedText,
  RaceStage,
  Relationship,
  Source,
} from '../types/index.ts'

export interface LocationFeature {
  type: 'Feature'
  geometry: { type: 'Point'; coordinates: [number, number] }
  properties: {
    id: string
    slug: string
    name: string
    modernName: string
    precision: 'exact' | 'approximate'
    chapter: number
    note: string
    sourceIds: string[]
  }
}

export interface ArchiveData {
  sources: Source[]
  characters: Character[]
  abilities: Ability[]
  stages: RaceStage[]
  events: ArchiveEvent[]
  relationships: Relationship[]
  experiments: Experiment[]
  locations: { type: 'FeatureCollection'; features: LocationFeature[] }
}

const MAX_CHAPTER = 95
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const REL_TYPES = new Set(['alliance', 'partnership', 'rivalry', 'conflict', 'family', 'other'])

export function validateArchive(d: ArchiveData): string[] {
  const errors: string[] = []
  const err = (m: string) => errors.push(m)

  const ids = (label: string, list: { id: string; slug?: string }[]) => {
    const set = new Set<string>()
    const slugs = new Set<string>()
    for (const x of list) {
      if (!x.id) err(`${label}: missing id`)
      if (set.has(x.id)) err(`${label}: duplicate id "${x.id}"`)
      set.add(x.id)
      if (x.slug !== undefined) {
        if (!SLUG.test(x.slug)) err(`${label} ${x.id}: bad slug "${x.slug}"`)
        if (slugs.has(x.slug)) err(`${label}: duplicate slug "${x.slug}"`)
        slugs.add(x.slug)
      }
    }
    return set
  }

  const sourceIds = ids('source', d.sources)
  const characterIds = ids('character', d.characters)
  const abilityIds = ids('ability', d.abilities)
  const stageIds = ids('stage', d.stages)
  ids('event', d.events)
  ids('relationship', d.relationships)
  const experimentIds = ids('experiment', d.experiments)
  const locationIds = ids(
    'location',
    d.locations.features.map((f) => f.properties),
  )

  const chapter = (where: string, c: unknown) => {
    if (typeof c !== 'number' || !Number.isInteger(c) || c < 1 || c > MAX_CHAPTER)
      err(`${where}: chapter ${String(c)} outside 1–${MAX_CHAPTER}`)
  }
  const refs = (where: string, list: string[], set: Set<string>, kind: string) => {
    for (const r of list) if (!set.has(r)) err(`${where}: unknown ${kind} "${r}"`)
  }
  const cites = (where: string, list: string[]) => {
    if (!list || list.length === 0) err(`${where}: no sources cited`)
    else refs(where, list, sourceIds, 'source')
  }
  const gated = (where: string, g: GatedText) => {
    if (!g.text?.trim()) err(`${where}: empty text`)
    chapter(where, g.chapter)
    cites(where, g.sourceIds)
  }

  for (const s of d.sources) {
    if (!/^https?:\/\//.test(s.url)) err(`source ${s.id}: url must be absolute http(s)`)
  }

  for (const c of d.characters) {
    const w = `character ${c.id}`
    chapter(w, c.firstChapter)
    gated(`${w}.summary`, c.summary)
    if (c.horse) gated(`${w}.horse`, c.horse)
    c.biography.forEach((b, i) => gated(`${w}.biography[${i}]`, b))
    c.motivation.forEach((b, i) => gated(`${w}.motivation[${i}]`, b))
    c.facts.forEach((f, i) => {
      chapter(`${w}.facts[${i}]`, f.chapter)
      cites(`${w}.facts[${i}]`, f.sourceIds)
    })
    for (const g of [c.summary, ...c.biography, ...c.motivation, ...c.facts]) {
      if (g.chapter < c.firstChapter)
        err(`${w}: content at ch.${g.chapter} precedes dossier gate ch.${c.firstChapter}`)
    }
    cites(w, c.sourceIds)
    if (c.portrait !== null && !c.portrait.startsWith('assets/'))
      err(`${w}: portrait must live under public/assets/`)
  }

  for (const a of d.abilities) {
    const w = `ability ${a.id}`
    chapter(w, a.chapter)
    if (a.ownerIds.length === 0) err(`${w}: no owner`)
    refs(w, a.ownerIds, characterIds, 'character')
    refs(w, a.relatedExperimentIds, experimentIds, 'experiment')
    a.description.forEach((g, i) => gated(`${w}.description[${i}]`, g))
    a.stages.forEach((s, i) => chapter(`${w}.stages[${i}]`, s.chapter))
    if (a.namedChapter !== undefined) chapter(`${w}.namedChapter`, a.namedChapter)
    cites(w, a.sourceIds)
  }

  const numbers = new Set<number>()
  for (const s of d.stages) {
    const w = `stage ${s.id}`
    if (numbers.has(s.number)) err(`${w}: duplicate stage number`)
    numbers.add(s.number)
    chapter(`${w}.start`, s.startChapter)
    chapter(`${w}.end`, s.endChapter)
    if (s.endChapter < s.startChapter) err(`${w}: ends before it starts`)
    if (s.distance === null && !s.conflict)
      err(`${w}: distance missing without a recorded conflict`)
    if (s.winnerId !== null) refs(w, [s.winnerId], characterIds, 'character')
    if ((s.winnerId === null) === (s.winnerName === null))
      err(`${w}: exactly one of winnerId / winnerName must be set`)
    if (s.winnerChapter !== null) chapter(`${w}.winnerChapter`, s.winnerChapter)
    if (s.routeLocationIds.length === 0) err(`${w}: no route locations`)
    refs(w, s.routeLocationIds, locationIds, 'location')
    s.summary.forEach((g, i) => gated(`${w}.summary[${i}]`, g))
    cites(w, s.sourceIds)
  }
  const sortedNumbers = [...numbers].sort((a, b) => a - b)
  sortedNumbers.forEach((n, i) => {
    if (n !== i + 1) err(`stages: numbering has a gap at ${i + 1}`)
  })

  for (const e of d.events) {
    const w = `event ${e.id}`
    chapter(w, e.chapter)
    if (e.endChapter !== undefined) {
      chapter(`${w}.endChapter`, e.endChapter)
      if (e.endChapter < e.chapter) err(`${w}: endChapter before chapter`)
    }
    refs(w, [e.stageId], stageIds, 'stage')
    if (e.locationId !== null) refs(w, [e.locationId], locationIds, 'location')
    if (e.routePlacement !== undefined) {
      if (e.locationId !== null) err(`${w}: routePlacement and locationId are exclusive`)
      if (!(e.routePlacement >= 0 && e.routePlacement <= 1)) err(`${w}: routePlacement outside 0–1`)
      const st = d.stages.find((s) => s.id === e.stageId)
      if (st && st.routeLocationIds.length < 2)
        err(`${w}: stage ${st.id} has no drawn route to place on`)
    }
    refs(w, e.characterIds, characterIds, 'character')
    const stage = d.stages.find((s) => s.id === e.stageId)
    if (stage && (e.chapter < stage.startChapter || e.chapter > stage.endChapter + 1))
      err(
        `${w}: chapter ${e.chapter} outside its stage (${stage.startChapter}–${stage.endChapter})`,
      )
    if (!e.summary.trim()) err(`${w}: empty summary`)
    cites(w, e.sourceIds)
  }

  for (const r of d.relationships) {
    const w = `relationship ${r.id}`
    refs(w, [r.source, r.target], characterIds, 'character')
    if (r.source === r.target) err(`${w}: self-loop`)
    if (!REL_TYPES.has(r.type)) err(`${w}: unknown type "${r.type}"`)
    chapter(w, r.chapter)
    cites(w, r.sourceIds)
    // An edge must never be visible before both endpoints' dossiers are.
    for (const id of [r.source, r.target]) {
      const c = d.characters.find((x) => x.id === id)
      if (c && r.chapter < c.firstChapter)
        err(`${w}: visible at ch.${r.chapter} before ${id}'s dossier (ch.${c.firstChapter})`)
    }
  }

  for (const x of d.experiments) {
    const w = `experiment ${x.id}`
    refs(w, x.relatedAbilityIds, abilityIds, 'ability')
    refs(w, x.relatedCharacterIds, characterIds, 'character')
    if (x.canonNote) gated(`${w}.canonNote`, x.canonNote)
    cites(w, x.sourceIds)
  }

  for (const f of d.locations.features) {
    const p = f.properties
    const w = `location ${p.id}`
    const [lng, lat] = f.geometry.coordinates
    // Contiguous United States bounding box: every race location must fall inside it.
    if (!(lng > -125 && lng < -66 && lat > 24 && lat < 50)) err(`${w}: coordinates outside the US`)
    if (p.precision !== 'exact' && p.precision !== 'approximate') err(`${w}: bad precision`)
    chapter(w, p.chapter)
    cites(w, p.sourceIds)
  }

  for (const m of textsOutrunningGates(d)) err(m)

  return errors
}

/**
 * A text shown from chapter N must not tell the reader about anything after N: no chapter
 * citations past N, and no ability, ability stage or character name before that name appears.
 * Only names recorded in the data are checked, so the rule has no hand-kept word list.
 */
export function textsOutrunningGates(d: ArchiveData): string[] {
  const out: string[] = []
  const texts: { where: string; gate: number; text: string }[] = []
  const add = (where: string, gate: number, text: string | undefined) => {
    if (text) texts.push({ where, gate, text })
  }

  for (const c of d.characters) {
    const w = `character ${c.id}`
    add(`${w}.summary`, c.summary.chapter, c.summary.text)
    if (c.horse) add(`${w}.horse`, c.horse.chapter, c.horse.text)
    c.biography.forEach((g, i) => add(`${w}.biography[${i}]`, g.chapter, g.text))
    c.motivation.forEach((g, i) => add(`${w}.motivation[${i}]`, g.chapter, g.text))
  }
  for (const a of d.abilities)
    a.description.forEach((g, i) => add(`ability ${a.id}.description[${i}]`, g.chapter, g.text))
  for (const s of d.stages)
    s.summary.forEach((g, i) => add(`stage ${s.id}.summary[${i}]`, g.chapter, g.text))
  for (const e of d.events) add(`event ${e.id}`, e.chapter, `${e.title} ${e.summary}`)
  for (const r of d.relationships)
    add(`relationship ${r.id}`, r.chapter, `${r.label} ${r.description}`)

  // Names and the chapter from which each may be shown.
  const names: [string, number][] = []
  for (const a of d.abilities) {
    names.push([a.name, a.namedChapter ?? a.chapter])
    for (const s of a.stages) names.push([s.name, s.chapter])
  }
  for (const c of d.characters) names.push([c.name, c.firstChapter])

  const CITE = /\b(?:chapters?|ch\.)\s*(\d+)(?:\s*(?:[–-]|to|and)\s*(\d+))?/gi
  for (const t of texts) {
    for (const m of t.text.matchAll(CITE)) {
      const n = Math.max(Number(m[1]), m[2] ? Number(m[2]) : 0)
      if (n > t.gate) out.push(`${t.where}: text cites ch.${n} past its gate ch.${t.gate}`)
    }
    for (const [name, from] of names) {
      if (from > t.gate && t.text.includes(name))
        out.push(`${t.where}: text names "${name}" (ch.${from}) before its gate ch.${t.gate}`)
    }
  }
  return out
}
