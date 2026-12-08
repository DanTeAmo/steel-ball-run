import type { ReactNode } from 'react'
import { SpoilerProvider } from '../features/spoilers/SpoilerContext'

export function Providers({ children }: { children: ReactNode }) {
  return <SpoilerProvider>{children}</SpoilerProvider>
}
