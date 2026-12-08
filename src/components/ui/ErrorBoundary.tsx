import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  fallback: ReactNode
  children: ReactNode
}

/** Contains a failing widget (WebGL scene, graph canvas) so the rest of the page survives. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV)
      console.warn('Widget failed and was replaced by its fallback:', error, info)
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
