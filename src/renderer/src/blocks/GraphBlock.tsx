import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { GraphBlockData } from '../types'
import { useStore } from '../store'
import { drawGraph, graphXAt } from '../lib/graph'

const THEMES = {
  dark: {
    fg: '#e8eaed',
    muted: '#8b949e',
    grid: 'rgba(255,255,255,0.07)',
    panel: '#1a2030',
    bg: '#11141a'
  },
  light: {
    fg: '#24211c',
    muted: '#6f6862',
    grid: 'rgba(60,44,26,0.11)',
    panel: '#fffdf8',
    bg: '#f6f1e7'
  }
}

export function GraphBlock({ block }: { block: GraphBlockData }): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const zoom = useStore((s) => s.view.zoom)
  const themeName = useStore((s) => s.theme)
  const [hoverX, setHoverX] = useState<number | null>(null)
  const blockRef = useRef(block)
  blockRef.current = block
  const scaleRef = useRef(1)
  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const scale = Math.max(1, Math.min(3, dpr * Math.min(zoom, 2)))

  const draw = useCallback((): void => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const b = blockRef.current
    ctx.setTransform(scaleRef.current, 0, 0, scaleRef.current, 0, 0)
    drawGraph(ctx, b.w, b.h, b, THEMES[themeName], hoverX)
  }, [themeName, hoverX])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    scaleRef.current = scale
    canvas.width = Math.max(1, Math.round(block.w * scale))
    canvas.height = Math.max(1, Math.round(block.h * scale))
    draw()
  }, [block.w, block.h, scale, draw])

  useEffect(() => {
    draw()
  }, [block, draw])

  const onMove = (event: React.PointerEvent<HTMLCanvasElement>): void => {
    if (blockRef.current.mode !== 'function') return
    const rect = event.currentTarget.getBoundingClientRect()
    const localX = ((event.clientX - rect.left) / rect.width) * blockRef.current.w
    setHoverX(graphXAt(blockRef.current, blockRef.current.w, localX))
  }

  return (
    <canvas
      ref={canvasRef}
      className="graph-canvas"
      onPointerMove={onMove}
      onPointerLeave={() => setHoverX(null)}
    />
  )
}
