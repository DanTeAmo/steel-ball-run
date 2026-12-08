import { useEffect } from 'react'

const SUFFIX = 'Steel Ball Run — The Transcontinental Archive'

export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | ${SUFFIX}` : SUFFIX
  }, [title])
}
