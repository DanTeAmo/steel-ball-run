import { useCallback, useState } from 'react'

/** useState mirrored to localStorage. Stored values are merged over `initial` so new keys keep defaults. */
export function usePersistedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key)
      if (raw === null) return initial
      const parsed: unknown = JSON.parse(raw)
      // A null default has no type to check against: take any stored value.
      if (initial === null) return parsed as T
      if (typeof initial === 'object') {
        return typeof parsed === 'object' && parsed !== null ? { ...initial, ...parsed } : initial
      }
      return typeof parsed === typeof initial ? (parsed as T) : initial
    } catch {
      return initial
    }
  })

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        try {
          window.localStorage.setItem(key, JSON.stringify(v))
        } catch {
          /* storage unavailable: keep the in-memory value */
        }
        return v
      })
    },
    [key],
  )

  return [value, set] as const
}
