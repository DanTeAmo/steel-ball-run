/**
 * Art direction for each dossier. Purely design decisions — colours, layout and motif — chosen
 * so that no motif hints at abilities or events the reader may not have reached.
 */
export type DossierLayout = 'cover' | 'split' | 'stack' | 'column' | 'frame'
export type Motif = 'rings' | 'balls' | 'sash' | 'stripes' | 'dots'

export interface DossierTheme {
  bg: string
  fg: string
  accent: string
  /** Field behind the duotone portrait. */
  plate: string
  /** Name colour where `accent` on `bg` is below 3:1 (large-text contrast). Defaults to accent. */
  title?: string
  layout: DossierLayout
  motif: Motif
  /** Short design note shown nowhere; documents the intent for future edits. */
  note: string
}

export const THEMES: Record<string, DossierTheme> = {
  'johnny-joestar': {
    bg: '#3455db',
    fg: '#f2ece0',
    accent: '#d5f542',
    plate: '#d5f542',
    layout: 'cover',
    motif: 'rings',
    note: 'Cobalt and acid lime. Concentric rings: the rotation he sets out to learn.',
  },
  'gyro-zeppeli': {
    bg: '#d5f542',
    fg: '#121116',
    accent: '#7829e8',
    plate: '#cba35c',
    layout: 'split',
    motif: 'balls',
    note: 'Lime, ink and desert gold. A pair of spheres: his two Steel Balls.',
  },
  'diego-brando': {
    bg: '#121116',
    fg: '#f2ece0',
    accent: '#c92c48',
    plate: '#c92c48',
    layout: 'stack',
    motif: 'sash',
    note: 'Ink and crimson. A diagonal racing sash, like jockey silks.',
  },
  'funny-valentine': {
    bg: '#f2ece0',
    fg: '#121116',
    accent: '#3455db',
    plate: '#c92c48',
    layout: 'column',
    motif: 'stripes',
    note: 'Ivory, cobalt and crimson stripes: the office he holds.',
  },
  'lucy-steel': {
    bg: '#d69ba8',
    fg: '#121116',
    accent: '#7829e8',
    // Electric purple on dusty pink is 2.8:1; this deeper purple keeps the look at 3.7:1.
    title: '#5a24c4',
    plate: '#f2ece0',
    layout: 'frame',
    motif: 'dots',
    note: 'Dusty pink and electric purple, halftone dots.',
  },
}

export const themeFor = (id: string): DossierTheme => THEMES[id] ?? THEMES['johnny-joestar']!
