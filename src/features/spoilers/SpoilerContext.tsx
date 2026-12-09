import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  isChapterVisible,
  loadSettings,
  saveSettings,
  STORAGE_KEY,
  type SpoilerSettings,
} from './spoilerStore'

export interface SpoilerApi {
  settings: SpoilerSettings
  setEnabled: (enabled: boolean) => void
  setMaxChapter: (chapter: number) => void
  reveal: (key: string) => void
  resealAll: () => void
  /** Is content first revealed in `chapter` visible? `key` lets a single record be unsealed. */
  canSee: (chapter: number, key?: string) => boolean
  panelOpen: boolean
  setPanelOpen: (open: boolean) => void
}

// eslint-disable-next-line react-refresh/only-export-components
export const SpoilerContext = createContext<SpoilerApi | null>(null)

export function SpoilerProvider({
  children,
  initial,
}: {
  children: ReactNode
  initial?: SpoilerSettings
}) {
  const [settings, setSettings] = useState<SpoilerSettings>(() => initial ?? loadSettings())
  const [panelOpen, setPanelOpen] = useState(false)

  useEffect(() => saveSettings(settings), [settings])
  // Another tab changed the settings: adopt them, so this tab never writes a stale copy back.
  // An unchanged value keeps the same object, which stops the two tabs echoing each other.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return
      const next = loadSettings()
      setSettings((s) => (JSON.stringify(s) === JSON.stringify(next) ? s : next))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const setEnabled = useCallback(
    (enabled: boolean) => setSettings((s) => ({ ...s, enabled, configured: true })),
    [],
  )
  const setMaxChapter = useCallback(
    (maxChapter: number) => setSettings((s) => ({ ...s, maxChapter, configured: true })),
    [],
  )
  const reveal = useCallback(
    (key: string) =>
      setSettings((s) => (s.revealed.includes(key) ? s : { ...s, revealed: [...s.revealed, key] })),
    [],
  )
  const resealAll = useCallback(() => setSettings((s) => ({ ...s, revealed: [] })), [])
  const canSee = useCallback(
    (chapter: number, key?: string) => isChapterVisible(settings, chapter, key),
    [settings],
  )

  const api = useMemo<SpoilerApi>(
    () => ({
      settings,
      setEnabled,
      setMaxChapter,
      reveal,
      resealAll,
      canSee,
      panelOpen,
      setPanelOpen,
    }),
    [settings, setEnabled, setMaxChapter, reveal, resealAll, canSee, panelOpen],
  )
  return <SpoilerContext.Provider value={api}>{children}</SpoilerContext.Provider>
}
