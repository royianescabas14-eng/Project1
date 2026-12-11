import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { getStroke } from 'perfect-freehand'
import type { DrawBlockData, DrawBg, Stroke } from '../types'
import { INK_COLORS, INK_COLORS_LIGHT } from '../types'
import { useStore } from '../store'

function outlinePath(points: number[][]): string {
  if (points.length < 2) return ''
  const d: Array<string | number> = ['M', points[0][0], points[0][1], 'Q']
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i]
    const [x1, y1] = points[(i + 1) % points.length]
    d.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2)
  }
  d.push('Z')
  return d.join(' ')
}

function themedInk(color: string, theme: 'dark' | 'light'): string {
  const from = theme === 'light' ? INK_COLORS : INK_COLORS_LIGHT
  const to = theme === 'light' ? INK_COLORS_LIGHT : INK_COLORS
  const index = from.indexOf(color)
  return index >= 0 ? to[index] : color
}

function drawStroke(ctx: CanvasRenderingContext2D, stroke: Stroke, theme: 'dark' | 'light'): void {
  const pts = stroke.points.map(([x, y, p]) => ({ x, y, pressure: p ?? 0.5 }))
  if (!pts.length) return
  const highlighter = stroke.tool === 'highlighter'
  const outline = getStroke(pts, {
    size: highlighter ? Math.max(8, stroke.size * 3) : stroke.size,
    thinning: highlighter ? 0.1 : 0.55,
    smoothing: 0.6,
    streamline: 0.5,
    simulatePressure: false,
    last: true
  })
  ctx.save()
  ctx.globalAlpha = highlighter ? 0.3 : 1
  ctx.fillStyle = themedInk(stroke.color, theme)
  if (outline.length < 2) {
    ctx.beginPath()
    ctx.arc(pts[0].x, pts[0].y, Math.max(1, stroke.size / 2), 0, Math.PI * 2)
    ctx.fill()
  } else {
    ctx.fill(new Path2D(outlinePath(outline)))
  }
  ctx.restore()
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bg: DrawBg,
  theme: 'dark' | 'light'
): void {
  if (bg === 'blank') return
  ctx.save()
  const colors =
    theme === 'dark'
      ? { grid: 'rgba(255,255,255,0.055)', dot: 'rgba(255,255,255,0.16)', rule: 'rgba(255,255,255,0.07)' }
      : { grid: 'rgba(60,44,26,0.09)', dot: 'rgba(60,44,26,0.22)', rule: 'rgba(60,44,26,0.11)' }
  const gap = 22
  if (bg === 'dots') {
    ctx.fillStyle = colors.dot
    for (let y = gap; y < h; y += gap) {
      for (let x = gap; x < w; x += gap) {
        ctx.beginPath()
        ctx.arc(x, y, 1.1, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (bg === 'grid') {
    ctx.strokeStyle = colors.grid
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = gap; x < w; x += gap) {
      ctx.moveTo(x + 0.5, 0)
      ctx.lineTo(x + 0.5, h)
    }
    for (let y = gap; y < h; y += gap) {
      ctx.moveTo(0, y + 0.5)
      ctx.lineTo(w, y + 0.5)
    }
    ctx.stroke()
  } else if (bg === 'ruled') {
    ctx.strokeStyle = colors.rule
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let y = 28; y < h; y += 28) {
      ctx.moveTo(0, y + 0.5)
      ctx.lineTo(w, y + 0.5)
    }
    ctx.stroke()
    ctx.strokeStyle = theme === 'dark' ? 'rgba(232,120,120,0.22)' : 'rgba(190,70,70,0.22)'
    ctx.beginPath()
    ctx.moveTo(32.5, 0)
    ctx.lineTo(32.5, h)
    ctx.stroke()
  }
  ctx.restore()
}

interface Active {
  stroke: Stroke | null
  erase: { copy: Stroke[]; last: [number, number] } | null
}

export function DrawBlock({ block: blockProp }: { block: DrawBlockData }): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const zoom = useStore((s) => s.view.zoom)
  const theme = useStore((s) => s.theme)
  const scaleRef = useRef(1)
  const frame = useRef(0)
  const active = useRef<Active | null>(null)
  const blockRef = useRef(blockProp)
  blockRef.current = blockProp

  const draw = useCallback((): void => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const b = blockRef.current
    const scale = scaleRef.current
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, b.w, b.h)
    drawBackground(ctx, b.w, b.h, b.bg, theme)
    const strokes = active.current?.erase ? active.current.erase.copy : b.strokes
    for (const s of strokes) drawStroke(ctx, s, theme)
    if (active.current?.stroke) drawStroke(ctx, active.current.stroke, theme)
  }, [theme])

  const schedule = useCallback((): void => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      draw()
    })
  }, [draw])

  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const scale = Math.max(1, Math.min(4, dpr * Math.min(zoom, 2)))

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    scaleRef.current = scale
    canvas.width = Math.max(1, Math.round(blockProp.w * scale))
    canvas.height = Math.max(1, Math.round(blockProp.h * scale))
    draw()
  }, [blockProp.w, blockProp.h, scale, draw])

  useEffect(() => {
    draw()
  }, [blockProp.strokes, blockProp.bg, draw])

  useEffect(() => {
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current)
    }
  }, [])

  const localPoint = (
    event: React.PointerEvent
  ): { x: number; y: number; pressure: number; inside: boolean } => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * blockRef.current.w
    const y = ((event.clientY - rect.top) / rect.height) * blockRef.current.h
    const pressure = event.pointerType === 'pen' ? Math.max(0.15, event.pressure || 0.4) : 0.5
    return { x, y, pressure, inside: event.pointerType !== 'pen' }
  }

  const eraseAt = (x: number, y: number): void => {
    const a = active.current
    if (!a?.erase) return
    const tool = useStore.getState().tool
    const radius = Math.max(10, tool.size * 2.6)
    const next: Stroke[] = []
    for (const s of a.erase.copy) {
      const reach = radius + s.size / 2
      let segment: number[][] = []
      const flush = (): void => {
        if (segment.length > 1) next.push({ ...s, points: segment })
        segment = []
      }
      for (const point of s.points) {
        if (Math.hypot(point[0] - x, point[1] - y) < reach) flush()
        else segment.push(point)
      }
      flush()
    }
    a.erase.copy = next
  }

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>): void => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const p = localPoint(event)
    const tool = useStore.getState().tool
    if (tool.tool === 'eraser') {
      active.current = { stroke: null, erase: { copy: blockRef.current.strokes.slice(), last: [p.x, p.y] } }
      eraseAt(p.x, p.y)
      schedule()
    } else {
      const stroke: Stroke = {
        tool: tool.tool,
        color: tool.color,
        size: tool.size,
        points: [[p.x, p.y, p.pressure]]
      }
      active.current = { stroke, erase: null }
      schedule()
    }
  }

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>): void => {
    const a = active.current
    if (!a) return
    const p = localPoint(event)
    if (a.erase) {
      const tool = useStore.getState().tool
      const step = Math.max(4, Math.max(10, tool.size * 2.6) / 2)
      const [lx, ly] = a.erase.last
      const dist = Math.hypot(p.x - lx, p.y - ly)
      const n = Math.max(1, Math.ceil(dist / step))
      for (let i = 1; i <= n; i++) {
        eraseAt(lx + ((p.x - lx) * i) / n, ly + ((p.y - ly) * i) / n)
      }
      a.erase.last = [p.x, p.y]
    } else if (a.stroke) {
      a.stroke.points.push([p.x, p.y, p.pressure])
    }
    schedule()
  }

  const finish = (): void => {
    const a = active.current
    active.current = null
    if (!a) return
    const state = useStore.getState()
    const current = state.notebook?.pages
      .find((pg) => pg.id === state.pageId)
      ?.blocks.find((b) => b.id === blockProp.id) as DrawBlockData | undefined
    if (!current) {
      draw()
      return
    }
    if (a.stroke && a.stroke.points.length) {
      state.pushHistory()
      state.updateBlock(blockProp.id, { strokes: [...current.strokes, a.stroke] })
    } else if (a.erase) {
      state.pushHistory()
      state.updateBlock(blockProp.id, { strokes: a.erase.copy })
    }
    draw()
  }

  return (
    <canvas
      ref={canvasRef}
      className="draw-canvas"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
    />
  )
}
