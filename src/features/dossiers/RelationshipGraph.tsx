import { useEffect, useRef } from 'react'
import cytoscape, { type Core } from 'cytoscape'
import type { Character, Relationship } from '../../types'
import { RELATIONSHIP_STYLE } from '../../data'
import { usePrefersReducedMotion } from '../../hooks/motion'
import { themeFor } from './themes'

interface Props {
  nodes: Character[]
  edges: Relationship[]
  selectedNodeId: string | null
  selectedEdgeId: string | null
  onSelectNode: (id: string | null) => void
  onSelectEdge: (id: string | null) => void
  resetToken: number
}

/** Fixed pentagon positions keep the network stable as edges appear with reading progress. */
const POSITIONS: Record<string, { x: number; y: number }> = {
  'johnny-joestar': { x: 0, y: -170 },
  'gyro-zeppeli': { x: 190, y: -40 },
  'funny-valentine': { x: 115, y: 175 },
  'lucy-steel': { x: -115, y: 175 },
  'diego-brando': { x: -190, y: -40 },
}

export default function RelationshipGraph({
  nodes,
  edges,
  selectedNodeId,
  selectedEdgeId,
  onSelectNode,
  onSelectEdge,
  resetToken,
}: Props) {
  const container = useRef<HTMLDivElement>(null)
  const cyRef = useRef<Core | null>(null)
  const reduced = usePrefersReducedMotion()
  const cb = useRef({ onSelectNode, onSelectEdge })
  useEffect(() => {
    cb.current = { onSelectNode, onSelectEdge }
  })

  useEffect(() => {
    if (!container.current) return
    // Touch screens: the five names fit the frame, so the graph only takes taps and a swipe on it
    // scrolls the page (no pan, zoom or dragging names to fight with).
    const coarse =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
    const cy = cytoscape({
      container: container.current,
      minZoom: 0.4,
      maxZoom: 2.5,
      wheelSensitivity: 0.3,
      boxSelectionEnabled: false,
      autoungrabify: coarse,
      userPanningEnabled: !coarse,
      userZoomingEnabled: !coarse,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': 'data(bg)',
            'border-width': 3,
            'border-color': '#f2ece0',
            width: 44,
            height: 44,
            label: 'data(label)',
            'font-family': 'Big Shoulders Display, Arial Narrow, sans-serif',
            'font-weight': 800,
            'text-transform': 'uppercase',
            'font-size': 22,
            color: '#121116',
            'text-valign': 'bottom',
            'text-margin-y': 8,
            'text-background-color': '#f2ece0',
            'text-background-opacity': 1,
            'text-background-padding': '3px',
          },
        },
        {
          selector: 'edge',
          style: {
            width: 3.5,
            'line-color': 'data(color)',
            'line-style': 'data(lineStyle)' as never,
            'curve-style': 'bezier',
            label: '',
            'font-family': 'Bodoni Moda, Georgia, serif',
            'font-size': 11,
            'font-style': 'italic',
            color: '#121116',
            'text-rotation': 'autorotate',
            'text-background-color': '#d5f542',
            'text-background-opacity': 1,
            'text-background-padding': '2px',
          },
        },
        { selector: '.faded', style: { opacity: 0.15 } },
        {
          selector: 'node.focus',
          style: {
            'border-color': '#d5f542',
            'border-width': 6,
            width: 58,
            height: 58,
          },
        },
        { selector: 'node.neighbour', style: { 'border-color': '#d5f542', 'border-width': 4 } },
        { selector: 'edge.focus', style: { width: 5, label: 'data(label)' } },
      ],
      layout: { name: 'preset' },
    })
    // A finger that scrolled the page past the graph is not a tap (see the touch listeners below).
    let swiping = false
    cy.on('tap', 'node', (e) => !swiping && cb.current.onSelectNode(e.target.id()))
    cy.on('tap', 'edge', (e) => !swiping && cb.current.onSelectEdge(e.target.id()))
    cy.on('tap', (e) => {
      if (e.target === cy && !swiping) {
        cb.current.onSelectNode(null)
        cb.current.onSelectEdge(null)
      }
    })
    cy.on('mouseover', 'node, edge', () => {
      if (container.current) container.current.style.cursor = 'pointer'
    })
    cy.on('mouseout', 'node, edge', () => {
      if (container.current) container.current.style.cursor = ''
    })
    cyRef.current = cy
    const ro = new ResizeObserver(() => {
      cy.resize()
      cy.fit(undefined, 48)
    })
    ro.observe(container.current)
    // A plain mouse wheel scrolls the page past the graph; Ctrl/⌘ + wheel zooms it. Stopped in
    // the capture phase, before Cytoscape's own listeners inside the container.
    const host = container.current
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) e.stopPropagation()
    }
    host.addEventListener('wheel', onWheel, { capture: true })
    // Touch: a one-finger swipe that starts on a name or line would be held by Cytoscape (it
    // cancels the touch move). Once the finger travels, keep the moves from it so the page
    // scrolls. The real lift is kept from it too: Cytoscape cancels it, and a cancelled lift
    // after a scroll makes the browser swallow the next tap anywhere on the page. A synthetic
    // lift ends Cytoscape's gesture instead (and is not taken as a tap).
    let startY = 0
    let startX = 0
    const onStart = (e: TouchEvent) => {
      swiping = false
      startX = e.touches[0]?.clientX ?? 0
      startY = e.touches[0]?.clientY ?? 0
    }
    const onMove = (e: TouchEvent) => {
      if (!coarse || e.touches.length !== 1) return
      const t = e.touches[0]!
      if (!swiping && Math.hypot(t.clientX - startX, t.clientY - startY) > 10) swiping = true
      if (swiping) e.stopPropagation()
    }
    const onEnd = (e: TouchEvent) => {
      if (!coarse || !swiping || e.touches.length) return
      e.stopPropagation()
      if (typeof TouchEvent === 'function')
        window.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true }))
    }
    host.addEventListener('touchstart', onStart, { capture: true, passive: true })
    host.addEventListener('touchmove', onMove, { capture: true, passive: true })
    host.addEventListener('touchend', onEnd, { capture: true, passive: true })
    return () => {
      host.removeEventListener('touchstart', onStart, { capture: true })
      host.removeEventListener('touchmove', onMove, { capture: true })
      host.removeEventListener('touchend', onEnd, { capture: true })
      host.removeEventListener('wheel', onWheel, { capture: true })
      ro.disconnect()
      cy.destroy()
      cyRef.current = null
    }
  }, [])

  // Sync elements with spoiler-filtered data.
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.batch(() => {
      cy.elements().remove()
      cy.add(
        nodes.map((n) => ({
          group: 'nodes' as const,
          data: { id: n.id, label: n.name, bg: themeFor(n.id).bg },
          position: { ...(POSITIONS[n.id] ?? { x: 0, y: 0 }) },
        })),
      )
      cy.add(
        edges.map((r) => ({
          group: 'edges' as const,
          data: {
            id: r.id,
            source: r.source,
            target: r.target,
            label: r.label,
            color: RELATIONSHIP_STYLE[r.type].color,
            lineStyle: RELATIONSHIP_STYLE[r.type].dash ? 'dashed' : 'solid',
          },
        })),
      )
    })
    cy.fit(undefined, 48)
  }, [nodes, edges])

  // Highlight selection and neighbours.
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return
    cy.elements().removeClass('faded focus neighbour')
    if (selectedNodeId) {
      const n = cy.getElementById(selectedNodeId)
      if (n.nonempty()) {
        const hood = n.closedNeighborhood()
        cy.elements().not(hood).addClass('faded')
        n.addClass('focus')
        n.neighborhood('node').addClass('neighbour')
        n.connectedEdges().addClass('focus')
      }
    } else if (selectedEdgeId) {
      const e = cy.getElementById(selectedEdgeId)
      if (e.nonempty()) {
        cy.elements().not(e.union(e.connectedNodes())).addClass('faded')
        e.addClass('focus')
        e.connectedNodes().addClass('neighbour')
      }
    }
  }, [selectedNodeId, selectedEdgeId, nodes, edges])

  useEffect(() => {
    const cy = cyRef.current
    if (!cy || resetToken === 0) return
    if (reduced) cy.fit(undefined, 48)
    else cy.animate({ fit: { eles: cy.elements(), padding: 48 } }, { duration: 500 })
  }, [resetToken, reduced])

  return (
    <div
      ref={container}
      className="h-full w-full"
      role="img"
      aria-label="Relationship network. The same relationships are listed as text below the graph."
    />
  )
}
