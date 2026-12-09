import { describe, expect, it } from 'vitest'
import { validateArchive, type ArchiveData } from '../../src/data/validate'
import {
  abilities,
  characters,
  events,
  experiments,
  locationsGeo,
  relationships,
  sources,
  stages,
  stagesForCharacter,
  charactersForStage,
} from '../../src/data'

const data = (): ArchiveData =>
  structuredClone({
    sources,
    characters,
    abilities,
    stages,
    events,
    relationships,
    experiments,
    locations: locationsGeo,
  })

describe('archive data integrity', () => {
  it('passes every structural and referential check', () => {
    expect(validateArchive(data())).toEqual([])
  })

  it('contains exactly the five MVP characters', () => {
    expect(characters.map((c) => c.id).sort()).toEqual(
      ['diego-brando', 'funny-valentine', 'gyro-zeppeli', 'johnny-joestar', 'lucy-steel'].sort(),
    )
  })

  it('records nine stages in order', () => {
    expect(stages.map((s) => s.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('records disputed distances as conflicts instead of picking one', () => {
    const third = stages.find((s) => s.number === 3)!
    const ninth = stages.find((s) => s.number === 9)!
    expect(third.distance).toBeNull()
    expect(third.conflict).toMatch(/510 km.*710 km/)
    expect(ninth.distance).toBeNull()
    expect(ninth.conflict).toMatch(/13 km.*15 km/)
  })

  it('maps at least five real places and never plots unidentified sites', () => {
    const names = locationsGeo.features.map((f) => f.properties.name)
    expect(names.length).toBeGreaterThanOrEqual(5)
    for (const fictional of ['Santa Maria Novella Church', 'Green Tomb', 'Sugar Mountain'])
      expect(names).not.toContain(fictional)
  })

  it('detects a broken cross-reference', () => {
    const d = data()
    d.events[0]!.characterIds.push('not-a-character')
    expect(validateArchive(d).join('\n')).toMatch(/unknown character "not-a-character"/)
  })

  it('detects an uncited fact', () => {
    const d = data()
    d.characters[0]!.biography[0]!.sourceIds = []
    expect(validateArchive(d).join('\n')).toMatch(/no sources cited/)
  })

  it('detects a relationship visible before a dossier opens', () => {
    const d = data()
    d.relationships.find((r) => r.target === 'funny-valentine')!.chapter = 2
    expect(validateArchive(d).join('\n')).toMatch(/before funny-valentine's dossier/)
  })

  it('detects a text that cites a chapter after its own gate', () => {
    const d = data()
    const e = d.events.find((x) => x.chapter < 50)!
    e.summary += ` In chapter ${e.chapter + 3} something else happens.`
    expect(validateArchive(d).join('\n')).toMatch(
      new RegExp(`event ${e.id}: text cites ch\\.${e.chapter + 3} past its gate ch\\.${e.chapter}`),
    )
  })

  it('detects a chapter range that ends after the gate', () => {
    const d = data()
    const r = d.relationships.find((x) => x.chapter < 80)!
    r.description += ` (chapters ${r.chapter}–${r.chapter + 5})`
    expect(validateArchive(d).join('\n')).toMatch(/text cites ch\.\d+ past its gate/)
  })

  it('detects a text that names an ability stage before it appears', () => {
    const d = data()
    const r = d.relationships.find((x) => x.chapter < 77)!
    r.description += ' Later this leads to Love Train.'
    expect(validateArchive(d).join('\n')).toMatch(
      new RegExp(`relationship ${r.id}: text names "Love Train" \\(ch\\.77\\) before its gate`),
    )
  })

  it('detects coordinates outside the United States', () => {
    const d = data()
    d.locations.features[0]!.geometry.coordinates = [2.35, 48.85]
    expect(validateArchive(d).join('\n')).toMatch(/outside the US/)
  })

  it('derives links in both directions from events', () => {
    const second = stages.find((s) => s.number === 2)!
    expect(charactersForStage(second).map((x) => x.character.id)).toContain('diego-brando')
    expect(stagesForCharacter('diego-brando').map((x) => x.stage.id)).toContain('stage-2')
  })
})
