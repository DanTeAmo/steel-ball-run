import { useEffect, useRef, useState, type RefObject } from 'react'

export function usePrefersReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)'
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false,
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(query)
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

/** True while the element is (at least partly) in the viewport. Defaults to true without IO. */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  rootMargin = '0px',
): boolean {
  const [inView, setInView] = useState(true)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(e?.isIntersecting ?? true), {
      rootMargin,
    })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, rootMargin])
  return inView
}

/**
 * A 0…`max` progress value advanced by requestAnimationFrame at `rate` units per second.
 * Stops at `max`; pauses while `active` is false. Reduced motion jumps straight to the end.
 */
export function useProgress(max: number, rate: number, active: boolean) {
  const reduced = usePrefersReducedMotion()
  const [raw, setRaw] = useState(max)
  const [playing, setPlaying] = useState(false)
  const valueRef = useRef(max)
  // A finished construction follows `max` (e.g. more iterations draw at once); a paused one is
  // clamped when `max` shrinks.
  const [atEnd, setAtEnd] = useState(true)
  const value = atEnd ? max : Math.min(raw, max)

  useEffect(() => {
    if (!playing || !active) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const next = Math.min(max, valueRef.current + dt * rate)
      valueRef.current = next
      setRaw(next)
      if (next >= max) {
        setPlaying(false)
        setAtEnd(true)
      } else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, active, max, rate])

  const jump = (v: number) => {
    valueRef.current = v
    setRaw(v)
  }

  return {
    value,
    playing,
    /** Start from the beginning, or resume if paused mid-way. */
    play: () => {
      if (reduced) {
        jump(max)
        setAtEnd(true)
        return
      }
      if (value >= max) jump(0)
      else valueRef.current = value
      setAtEnd(false)
      setPlaying(true)
    },
    pause: () => setPlaying(false),
    reset: () => {
      setPlaying(false)
      jump(max)
      setAtEnd(true)
    },
    complete: value >= max,
  }
}
