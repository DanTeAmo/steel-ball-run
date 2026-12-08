export const TOTAL_CHAPTERS = 95
export const STORAGE_KEY = 'tca.spoilers.v1'

export interface SpoilerSettings {
  enabled: boolean
  /** Highest chapter the reader has finished. */
  maxChapter: number
  /** Keys of individual records the reader chose to unseal. */
  revealed: string[]
  /** False until the reader has set their progress at least once. */
  configured: boolean
}

export const DEFAULT_SETTINGS: SpoilerSettings = {
  enabled: true,
  maxChapter: 0,
  revealed: [],
  configured: false,
}

function clampChapter(n: unknown): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 0
  return Math.min(TOTAL_CHAPTERS, Math.max(0, v))
}

/** Parse stored settings defensively: storage may be empty, blocked, or hold stale shapes. */
export function parseSettings(raw: string | null): SpoilerSettings {
  if (!raw) return DEFAULT_SETTINGS
  try {
    const data = JSON.parse(raw) as Partial<SpoilerSettings>
    return {
      enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_SETTINGS.enabled,
      maxChapter: clampChapter(data.maxChapter),
      revealed: Array.isArray(data.revealed)
        ? data.revealed.filter((k): k is string => typeof k === 'string').slice(0, 500)
        : [],
      configured: data.configured === true,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function loadSettings(): SpoilerSettings {
  try {
    return parseSettings(window.localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(s: SpoilerSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    /* storage unavailable (private mode): settings live for this session only */
  }
}

/** True when content revealed at `chapter` may be shown. */
export function isChapterVisible(s: SpoilerSettings, chapter: number, key?: string): boolean {
  if (!s.enabled) return true
  if (chapter <= s.maxChapter) return true
  return key !== undefined && s.revealed.includes(key)
}
