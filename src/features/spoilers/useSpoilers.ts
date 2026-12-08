import { useContext } from 'react'
import { SpoilerContext, type SpoilerApi } from './SpoilerContext'

export function useSpoilers(): SpoilerApi {
  const ctx = useContext(SpoilerContext)
  if (!ctx) throw new Error('useSpoilers must be used inside <SpoilerProvider>')
  return ctx
}
